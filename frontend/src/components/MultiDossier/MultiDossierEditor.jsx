import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { DndContext } from '@dnd-kit/core';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowLeft, faFilePdf, faFloppyDisk, faMinus, faPlus } from '@fortawesome/free-solid-svg-icons';
import { ProjectPages, SummaryPages, usePageNumbers } from './MultiPages';
import { MultiCoverPanel, ProjectsPanel } from './MultiPanels';
import { BilanCover } from '../BilanGenerator/BilanPages';
import { CompanyPanel, ContactPanel } from '../DossierGenerator/SectionPanels';
import { CompanyPage, ContactPage } from '../DossierGenerator/DossierPages';
import PageOverview from '../DossierGenerator/PageOverview';
import { NamePrompt } from '../DossierGenerator/DossierEditor';
import ConfirmBox from '../ConfirmBox/ConfirmBox';
import { Context } from '../../utils/Context';
import { apiFetch } from '../../utils/api';
import { defaultCompany, liveContact } from '../../utils/dossier/dossierOverrides';
import { buildPdfFileName, formatDateTime, optimizeImagesForPdf } from '../../utils/dossier/dossierExport';
import { entryKey, loadEntryData, toMultiPayload, toMultiState } from '../../utils/dossier/multiDossier';
import { PAGE } from '../DossierGenerator/dossierConfig';
import '../DossierGenerator/DossierGenerator.scss';
import '../BilanGenerator/BilanGenerator.scss';
import './MultiDossier.scss';

const PAGE_WIDTH_PX = (PAGE.widthMm * 96) / 25.4;

function fitZoom() {
  const width = window.innerWidth || document.documentElement.clientWidth || 1200;
  // l'aperçu à gauche occupe 214 px
  return Math.min(1, Math.max(0.3, (width - 214 - 48) / PAGE_WIDTH_PX));
}

const defaultName = (date = new Date()) => {
  const pad = (value) => String(value).padStart(2, '0');
  return `Dossier du ${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} à ${pad(date.getHours())}h${pad(date.getMinutes())}`;
};

const BASE_LABELS = { cover: 'COUVERTURE', summary: 'SOMMAIRE', company: 'LA COMPAGNIE', contact: 'CONTACT' };

/* Éditeur de dossier multi-projets : aperçu des pages à gauche et au centre, réglages (couverture, projets, compagnie,
   contact) dans un panneau à droite, export en PDF par l'impression du navigateur. */
function MultiDossierEditor({ multi, onBack }) {
  const { projects, biographies, logos, contactDetails } = useContext(Context);

  const [state, setState] = useState(() => toMultiState(multi));
  const [name, setName] = useState(() => (multi ? multi.name : defaultName()));
  const [draftId, setDraftId] = useState(multi ? multi._id : null);
  const [zoom, setZoom] = useState(fitZoom);
  const [panel, setPanel] = useState(null); // 'cover' | 'projects' | 'company' | 'contact' | null
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState(null);
  const [askLeave, setAskLeave] = useState(false);
  const [askSaveAs, setAskSaveAs] = useState(false);
  const [askReset, setAskReset] = useState(null); // 'company' | 'contact' | null
  const [panelEpoch, setPanelEpoch] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [exportNote, setExportNote] = useState('');
  const [allDrafts, setAllDrafts] = useState([]);
  const [loaded, setLoaded] = useState({}); // dossier de chaque projet, par clé « projet:brouillon »
  const pagesRef = useRef(null);
  const scrollRef = useRef(null);
  const mounted = useRef(true);

  const baseline = useRef(null);
  if (baseline.current === null) baseline.current = JSON.stringify(toMultiPayload(state, name));
  const dirty = JSON.stringify(toMultiPayload(state, name)) !== baseline.current;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // Avertit avant de fermer ou recharger la page avec des modifications non enregistrées
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  // Brouillons de dossier de tous les projets (sans leur contenu), pour choisir celui de chaque projet
  useEffect(() => {
    apiFetch('/api/dossiers', { auth: true })
      .then((list) => mounted.current && setAllDrafts(list || []))
      .catch((error) => console.error(error));
  }, []);

  // Chargement du dossier de chaque projet retenu, l'un après l'autre (la mise en page mesure le texte à l'écran)
  const requested = useRef(new Set());
  const queue = useRef(Promise.resolve());
  useEffect(() => {
    state.entries.forEach((entry) => {
      const key = entryKey(entry);
      if (requested.current.has(key)) return;
      requested.current.add(key);

      queue.current = queue.current.then(async () => {
        let data;
        try {
          data = await loadEntryData(entry, { projects, biographies, logos });
        } catch (error) {
          console.error(error);
          data = { failed: true };
        }
        if (mounted.current) setLoaded((previous) => ({ ...previous, [key]: data }));
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.entries]);

  const projectById = useMemo(() => new Map(projects.map((project) => [project._id, project])), [projects]);

  const entries = useMemo(
    () =>
      state.entries.map((entry) => {
        const key = entryKey(entry);
        const data = loaded[key];
        const project = (data && data.project) || projectById.get(entry.project);
        return { entry, key, pageKey: `project:${entry.project}`, data, project };
      }),
    [state.entries, loaded, projectById]
  );
  const ready = entries.filter((item) => item.data && item.data.state);
  const loading = entries.filter((item) => !item.data).length;

  const warnings = entries.flatMap((item) => {
    const title = item.project ? item.project.title : 'Projet';
    if (item.data && item.data.missing) return [`${title} : ce projet n’existe plus, il est ignoré.`];
    if (item.data && item.data.failed) return [`${title} : le dossier n’a pas pu être chargé.`];
    return ((item.data && item.data.warnings) || []).map((warning) => `${title} : ${warning}`);
  });

  /* ----- sommaire : un projet par ligne, puis la compagnie et le contact ----- */
  const summaryRows = useMemo(
    () => [
      ...entries
        .filter((item) => item.project && !(item.data && (item.data.missing || item.data.failed)))
        .map((item) => ({ key: item.pageKey, title: item.project.title, subtitle: item.project.subtitle || '' })),
      { key: 'company', title: 'La compagnie', subtitle: '' },
      { key: 'contact', title: 'Contact', subtitle: '' },
    ],
    [entries]
  );
  const numbers = usePageNumbers(pagesRef, null);

  /* ----- textes de la compagnie et du contact : modifiés pour ce dossier, sinon d'origine ----- */
  const companyText = state.overrides.company || defaultCompany();
  const contactItems = state.overrides.contact || liveContact(contactDetails);
  const contactLogos = useMemo(() => {
    const seen = new Map();
    ready.forEach((item) => (item.data.content.logos || []).forEach((logo) => seen.set(logo._id, logo)));
    return [...seen.values()];
  }, [ready]);
  const coverLogos = useMemo(() => state.cover.logos.map((id) => logos.find((logo) => logo._id === id)).filter(Boolean), [state.cover.logos, logos]);

  const overviewLabels = useMemo(() => {
    const labels = { ...BASE_LABELS };
    entries.forEach((item) => {
      if (item.project) labels[item.pageKey] = item.project.title.toUpperCase();
    });
    return labels;
  }, [entries]);

  const patch = (changes) => setState((previous) => ({ ...previous, ...changes }));
  const setOverride = (section, value) => setState((previous) => ({ ...previous, overrides: { ...previous.overrides, [section]: value } }));

  async function save(overrides = {}) {
    if (saving) return;
    const chosenName = (overrides.name ?? name).trim() || defaultName();
    const payload = toMultiPayload(state, chosenName);
    const asNew = overrides.asNew || !draftId;

    setSaving(true);
    setSaveStatus(null);
    try {
      const saved = asNew
        ? await apiFetch('/api/multidossiers', { method: 'POST', auth: true, json: payload })
        : await apiFetch(`/api/multidossiers/${draftId}`, { method: 'PUT', auth: true, json: payload });

      setDraftId(saved._id);
      setName(chosenName);
      baseline.current = JSON.stringify(payload);
      setSaveStatus({ type: 'success', text: `✓ Enregistré le ${formatDateTime(saved.updatedAt)}` });
    } catch (error) {
      console.error(error);
      setSaveStatus({ type: 'error', text: error.payload?.error || 'L’enregistrement a échoué : vos modifications restent dans l’éditeur, réessayez.' });
    } finally {
      setSaving(false);
    }
  }

  function handleBack() {
    if (dirty) setAskLeave(true);
    else onBack();
  }

  /* Export PDF : les photos sont d'abord allégées (JPEG à la largeur utile), puis le navigateur propose comme nom de
     fichier le titre de la page au moment de l'impression. */
  async function exportPdf() {
    if (exporting || !pagesRef.current) return;
    setExporting(true);
    setExportNote('');

    let restoreImages = () => {};
    try {
      const result = await optimizeImagesForPdf(pagesRef.current, { zoom });
      restoreImages = result.restore;
      const megabytes = (result.bytes / (1024 * 1024)).toFixed(1).replace('.', ',');
      setExportNote(
        result.failures
          ? `PDF préparé, mais ${result.failures} photo${result.failures > 1 ? 's n’ont' : ' n’a'} pas pu être allégée${result.failures > 1 ? 's' : ''} : le fichier peut être plus lourd.`
          : result.overBudget
            ? `PDF préparé : photos très lourdes (${megabytes} Mo), le fichier peut dépasser 10 Mo.`
            : `PDF préparé : photos allégées (${megabytes} Mo, ${result.step.dpi} dpi maximum).`
      );
    } catch (error) {
      console.error(error);
      setExportNote('Les photos n’ont pas pu être allégées : le PDF sera plus lourd.');
    }

    const originalTitle = document.title;
    document.title = buildPdfFileName(state.cover.title || name || 'DOSSIERS', new Date(), 'A4-RVB');

    const restore = () => {
      document.title = originalTitle;
      restoreImages();
      setExporting(false);
      window.removeEventListener('afterprint', restore);
    };
    window.addEventListener('afterprint', restore);

    window.print();
  }

  const changeZoom = (delta) => setZoom((current) => Math.min(1.5, Math.max(0.3, Math.round((current + delta) * 10) / 10)));
  const togglePanel = (value) => setPanel((current) => (current === value ? null : value));
  const toolbarButton = (value, label) => (
    <button type='button' className={`dossierEditor_toolbar_button ${panel === value ? 'dossierEditor_toolbar_button--active' : ''}`} onClick={() => togglePanel(value)}>
      {label}
    </button>
  );

  function confirmReset() {
    if (askReset) {
      setOverride(askReset, null);
      setPanelEpoch((epoch) => epoch + 1);
    }
    setAskReset(null);
  }

  return createPortal(
    <div className={`dossierEditor ${panel ? 'dossierEditor--withPanel' : ''}`} lang='fr'>
      <header className='dossierEditor_toolbar'>
        <button type='button' className='dossierEditor_toolbar_button' onClick={handleBack}>
          <FontAwesomeIcon icon={faArrowLeft} /> DOSSIERS
        </button>

        <input className='dossierEditor_toolbar_name' type='text' value={name} maxLength={120} onChange={(event) => setName(event.target.value)} aria-label='Nom du dossier' />

        <p
          className={`dossierEditor_toolbar_status ${dirty ? 'dossierEditor_toolbar_status--dirty' : ''} ${saveStatus && saveStatus.type === 'error' ? 'dossierEditor_toolbar_status--error' : ''}`}
          role='status'
        >
          {saveStatus && saveStatus.type === 'error'
            ? saveStatus.text
            : dirty
              ? '● Modifications non enregistrées'
              : saveStatus
                ? saveStatus.text
                : draftId
                  ? '✓ Enregistré'
                  : 'Nouveau dossier'}
        </p>

        <div className='dossierEditor_toolbar_group'>
          {toolbarButton('cover', 'COUVERTURE')}
          {toolbarButton('projects', 'PROJETS')}
          {toolbarButton('company', 'LA COMPAGNIE')}
          {toolbarButton('contact', 'CONTACT')}
          <button type='button' className='dossierEditor_toolbar_button dossierEditor_toolbar_button--icon' onClick={() => changeZoom(-0.1)} aria-label='Réduire'>
            <FontAwesomeIcon icon={faMinus} />
          </button>
          <span className='dossierEditor_toolbar_zoom'>{Math.round(zoom * 100)} %</span>
          <button type='button' className='dossierEditor_toolbar_button dossierEditor_toolbar_button--icon' onClick={() => changeZoom(0.1)} aria-label='Agrandir'>
            <FontAwesomeIcon icon={faPlus} />
          </button>
          <button type='button' className='dossierEditor_toolbar_button' onClick={() => save()} disabled={saving}>
            <FontAwesomeIcon icon={faFloppyDisk} /> {saving ? 'ENREGISTREMENT…' : 'ENREGISTRER'}
          </button>
          <button type='button' className='dossierEditor_toolbar_button' onClick={() => setAskSaveAs(true)} disabled={saving}>
            ENREGISTRER SOUS…
          </button>
          <button type='button' className='dossierEditor_toolbar_button dossierEditor_toolbar_button--primary' onClick={exportPdf} disabled={exporting}>
            <FontAwesomeIcon icon={faFilePdf} /> {exporting ? 'PRÉPARATION DU PDF…' : 'EXPORTER EN PDF'}
          </button>
        </div>
      </header>

      <p className='dossierEditor_hint'>
        {state.entries.length} projet{state.entries.length > 1 ? 's' : ''}
        {loading > 0 ? ` · chargement de ${loading} dossier${loading > 1 ? 's' : ''}…` : ''}. Chaque projet est repris comme dans « UN PROJET », sans biographies ; la présentation de la compagnie
        et le contact figurent une seule fois, à la fin. Pour l’export : destination « Enregistrer au format PDF », marges « Aucune », option « Graphiques d’arrière-plan » cochée.
      </p>
      {exportNote && <p className='dossierEditor_exportNote' role='status'>{exportNote}</p>}
      {warnings.map((warning) => (
        <p key={warning} className='dossierEditor_warning' role='alert'>{warning}</p>
      ))}
      {state.entries.length === 0 && (
        <p className='dossierEditor_warning' role='alert'>
          Aucun projet dans ce dossier : ouvrez « PROJETS » pour en ajouter.
        </p>
      )}

      <DndContext>
        <div className='dossierEditor_body'>
          <PageOverview pagesRef={pagesRef} scrollRef={scrollRef} ready dragging={false} labels={overviewLabels} hint={null} />
          <div ref={scrollRef} className='dossierEditor_main'>
            <div ref={pagesRef} className='dossierEditor_pages multiPages' style={{ zoom }}>
              <BilanCover cover={state.cover} logos={coverLogos} />
              <SummaryPages rows={summaryRows} numbers={numbers} />
              {ready.map((item) => (
                <ProjectPages key={item.key} pageKey={item.pageKey} data={item.data} />
              ))}
              <div className='multiEnd'>
                <div data-multi-start='company' data-multi-section='company'>
                  <CompanyPage page={companyText} />
                </div>
                <div className='multiLast' data-multi-start='contact' data-multi-section='contact'>
                  <ContactPage items={contactItems} logos={contactLogos} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </DndContext>

      {panel === 'cover' && <MultiCoverPanel cover={state.cover} logos={logos} onChange={(cover) => patch({ cover })} onClose={() => setPanel(null)} />}
      {panel === 'projects' && <ProjectsPanel projects={projects} entries={state.entries} drafts={allDrafts} onChange={(next) => patch({ entries: next })} onClose={() => setPanel(null)} />}
      {panel === 'company' && (
        <CompanyPanel
          key={`company-${panelEpoch}`}
          value={companyText}
          modified={Boolean(state.overrides.company)}
          onChange={(value) => setOverride('company', value)}
          onReset={() => setAskReset('company')}
          onClose={() => setPanel(null)}
        />
      )}
      {panel === 'contact' && (
        <ContactPanel
          key={`contact-${panelEpoch}`}
          value={contactItems}
          modified={Boolean(state.overrides.contact)}
          onChange={(value) => setOverride('contact', value)}
          onReset={() => setAskReset('contact')}
          onClose={() => setPanel(null)}
        />
      )}

      {askSaveAs && (
        <NamePrompt
          initialName={defaultName()}
          onCancel={() => setAskSaveAs(false)}
          onConfirm={(chosenName) => {
            setAskSaveAs(false);
            save({ name: chosenName, asNew: true });
          }}
        />
      )}

      <ConfirmBox
        confirmBoxState={Boolean(askReset)}
        question='Revenir aux textes d’origine (site) ? Les textes modifiés pour ce dossier seront perdus.'
        affirmativeChoice={confirmReset}
        negativeChoice={() => setAskReset(null)}
      />
      <ConfirmBox
        confirmBoxState={askLeave}
        question='Quitter sans enregistrer ? Les modifications seront perdues.'
        affirmativeChoice={onBack}
        negativeChoice={() => setAskLeave(false)}
      />
    </div>,
    document.body
  );
}

export default MultiDossierEditor;
