import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { DndContext } from '@dnd-kit/core';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowLeft, faFilePdf, faFloppyDisk, faMinus, faPlus } from '@fortawesome/free-solid-svg-icons';
import { EditableProject, SummaryPages, usePageNumbers } from './MultiPages';
import { MultiCoverPanel, ProjectsPanel } from './MultiPanels';
import { BilanCover } from '../BilanGenerator/BilanPages';
import { CalendarPanel, CompanyPanel, ContactPanel, CoverPanel } from '../DossierGenerator/SectionPanels';
import GenericPanel from '../DossierGenerator/GenericPanel';
import TextPagePanel from '../DossierGenerator/TextPagePanel';
import PhotoLayoutPanel from '../DossierGenerator/PhotoLayoutPanel';
import PhotoKeepModal from '../DossierGenerator/PhotoKeepModal';
import PhotoPicker from '../DossierGenerator/PhotoPicker';
import { CompanyPage, ContactPage } from '../DossierGenerator/DossierPages';
import PageOverview from '../DossierGenerator/PageOverview';
import { NamePrompt } from '../DossierGenerator/DossierEditor';
import ConfirmBox from '../ConfirmBox/ConfirmBox';
import { Context } from '../../utils/Context';
import { apiFetch } from '../../utils/api';
import { defaultCompany, liveContact } from '../../utils/dossier/dossierOverrides';
import { buildPdfFileName, formatDateTime, optimizeImagesForPdf } from '../../utils/dossier/dossierExport';
import { buildGenericDefaults, dossierReducer, newPhotoPage, newTextPage, planLayoutChange } from '../../utils/dossier/dossierState';
import { customFromState, entrySource, loadEntryData, toMultiPayload, toMultiState } from '../../utils/dossier/multiDossier';
import { FormatContext, formatOf, usePrintPageSize } from '../../utils/dossier/pageFormat';
import { fitZoom } from '../DossierGenerator/DossierEditor';
import '../DossierGenerator/DossierGenerator.scss';
import '../BilanGenerator/BilanGenerator.scss';
import './MultiDossier.scss';

const defaultName = (date = new Date()) => {
  const pad = (value) => String(value).padStart(2, '0');
  return `Dossier du ${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} à ${pad(date.getHours())}h${pad(date.getMinutes())}`;
};

const BASE_LABELS = { cover: 'COUVERTURE', summary: 'SOMMAIRE', company: 'LA COMPAGNIE', contact: 'CONTACT' };

/* Éditeur de dossier multi-projets : aperçu des pages à gauche et au centre, réglages (couverture, projets, compagnie,
   contact) dans un panneau à droite, export en PDF par l'impression du navigateur. */
function MultiDossierEditor({ multi, formatId, onBack }) {
  // format de page : celui du dossier ouvert, ou celui choisi pour un nouveau dossier
  const format = formatOf(multi ? multi.format : formatId);
  usePrintPageSize(format);
  const { projects, biographies, logos, contactDetails } = useContext(Context);

  const [state, setState] = useState(() => toMultiState(multi));
  const [name, setName] = useState(() => (multi ? multi.name : defaultName()));
  const [draftId, setDraftId] = useState(multi ? multi._id : null);
  const [zoom, setZoom] = useState(() => fitZoom(format));
  const [panel, setPanel] = useState(null); // 'cover' | 'projects' | 'company' | 'contact' | null
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState(null);
  const [askLeave, setAskLeave] = useState(false);
  const [askSaveAs, setAskSaveAs] = useState(false);
  const [askReset, setAskReset] = useState(null); // 'company' | 'contact' | { pid, section } | null
  const [panelEpoch, setPanelEpoch] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [exportNote, setExportNote] = useState('');
  const [allDrafts, setAllDrafts] = useState([]);
  // dossier de chaque projet retenu : { project, content, warnings, source, state } ; `state` se modifie dans l'éditeur
  const [data, setData] = useState({});
  const [edited, setEdited] = useState(() => new Set()); // projets modifiés pendant cette session
  const [editing, setEditing] = useState(null); // { pid, kind: 'cover' | 'generic' | 'calendar' | 'page', id? }
  const [picker, setPicker] = useState(null); // { pid, kind: 'cover' | 'slot', pageId?, slotIndex? }
  const [keepRequest, setKeepRequest] = useState(null); // choix des photos à garder au changement de disposition
  const [pageToDelete, setPageToDelete] = useState(null); // { pid, id }
  const [draftChange, setDraftChange] = useState(null); // { entry, draft } : remplacement d'un dossier modifié, à confirmer
  const [resetEdits, setResetEdits] = useState(null); // entrée dont on abandonne les modifications
  const pagesRef = useRef(null);
  const scrollRef = useRef(null);
  const mounted = useRef(true);

  // Dossiers modifiés pendant cette session, au format enregistré (les autres gardent leur dossier modifié enregistré)
  const customs = {};
  edited.forEach((pid) => {
    if (data[pid] && data[pid].state) customs[pid] = customFromState(data[pid].state);
  });

  const baseline = useRef(null);
  if (baseline.current === null) baseline.current = JSON.stringify(toMultiPayload(state, name));
  const dirty = JSON.stringify(toMultiPayload(state, name, customs)) !== baseline.current;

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

  // Chargement du dossier de chaque projet retenu, l'un après l'autre (la mise en page mesure le texte à l'écran).
  // Il est rechargé si son origine change (autre brouillon choisi, modifications abandonnées).
  const requested = useRef(new Set());
  const queue = useRef(Promise.resolve());
  useEffect(() => {
    state.entries.forEach((entry) => {
      const source = entrySource(entry);
      const token = `${entry.project}|${source}`;
      if (requested.current.has(token)) return;
      requested.current.add(token);

      queue.current = queue.current.then(async () => {
        let loadedEntry;
        try {
          loadedEntry = await loadEntryData(entry, { projects, biographies, logos, formatId: format.id });
        } catch (error) {
          console.error(error);
          loadedEntry = { failed: true };
        }
        if (mounted.current) setData((previous) => ({ ...previous, [entry.project]: { ...loadedEntry, source } }));
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.entries]);

  const projectById = useMemo(() => new Map(projects.map((project) => [project._id, project])), [projects]);

  const entries = useMemo(
    () =>
      state.entries.map((entry) => {
        // les données d'un projet dont l'origine vient de changer ne sont plus valables : en attente du rechargement
        const entryData = data[entry.project] && data[entry.project].source === entrySource(entry) ? data[entry.project] : undefined;
        const project = (entryData && entryData.project) || projectById.get(entry.project);
        return { entry, key: entry.project, pageKey: `project:${entry.project}`, data: entryData, project };
      }),
    [state.entries, data, projectById]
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

  /* ----- panneau ouvert pour un projet ----- */
  const editingData = editing && data[editing.pid] && data[editing.pid].state ? data[editing.pid] : null;
  const editingPage = editingData && editing.kind === 'page' ? editingData.state.middle.find((page) => page.id === editing.id) : null;
  const editingIndex = editingPage ? editingData.state.middle.indexOf(editingPage) + 1 : null;
  const pickerCurrentUrl = (() => {
    if (!picker || !data[picker.pid] || !data[picker.pid].state) return '';
    const projectState = data[picker.pid].state;
    if (picker.kind === 'cover') return projectState.cover.imageUrl;
    const page = projectState.middle.find((item) => item.id === picker.pageId);
    return page && page.slots[picker.slotIndex] ? page.slots[picker.slotIndex].imageUrl : '';
  })();
  const setOverride = (section, value) => setState((previous) => ({ ...previous, overrides: { ...previous.overrides, [section]: value } }));

  async function save(overrides = {}) {
    if (saving) return;
    const chosenName = (overrides.name ?? name).trim() || defaultName();
    const payload = toMultiPayload(state, chosenName, customs);
    const asNew = overrides.asNew || !draftId;

    setSaving(true);
    setSaveStatus(null);
    try {
      const saved = asNew
        ? await apiFetch('/api/multidossiers', { method: 'POST', auth: true, json: { ...payload, format: format.id } })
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

  /* ----- modifications d'un projet : mêmes actions que dans le dossier d'un seul projet ----- */
  function update(pid, action) {
    setData((previous) =>
      previous[pid] && previous[pid].state ? { ...previous, [pid]: { ...previous[pid], state: dossierReducer(previous[pid].state, action) } } : previous
    );
    setEdited((previous) => (previous.has(pid) ? previous : new Set(previous).add(pid)));
  }

  const actions = {
    update,
    edit: (pid, kind, id) => {
      setPanel(null);
      setEditing({ pid, kind, id });
    },
    pick: (pid, target) => setPicker({ pid, ...target }),
    addPage: (pid, index, type) => {
      const page = type === 'text' ? newTextPage() : newPhotoPage();
      update(pid, { type: 'addPage', index, page });
      if (type === 'text') {
        setPanel(null);
        setEditing({ pid, kind: 'page', id: page.id });
      }
    },
    movePage: (pid, id, delta) => {
      const middle = data[pid].state.middle;
      const neighbour = middle[middle.findIndex((page) => page.id === id) + delta];
      if (neighbour) update(pid, { type: 'movePage', id, overId: neighbour.id });
    },
    askDelete: (pid, id) => setPageToDelete({ pid, id }),
  };

  function confirmDeletePage() {
    if (!pageToDelete) return;
    update(pageToDelete.pid, { type: 'deletePage', id: pageToDelete.id });
    if (editing && editing.id === pageToDelete.id) setEditing(null);
    setPageToDelete(null);
  }

  // Disposition d'une page photo : si des photos sont en trop, on demande lesquelles garder
  function chooseLayout(pageId, layout) {
    const pid = editing.pid;
    const page = data[pid].state.middle.find((item) => item.id === pageId);
    if (!page || page.layout === layout) return;

    const plan = planLayoutChange(page, layout);
    if (plan.needsChoice) setKeepRequest({ pid, pageId, layout, count: plan.count, photos: plan.filled });
    else update(pid, { type: 'setLayout', id: pageId, layout, slots: plan.slots });
  }

  function confirmKeep(keptIndexes) {
    const { pid, pageId, layout } = keepRequest;
    const page = data[pid].state.middle.find((item) => item.id === pageId);
    if (page) update(pid, { type: 'setLayout', id: pageId, layout, slots: keptIndexes.map((index) => page.slots[index]) });
    setKeepRequest(null);
  }

  function selectPhoto(imageUrl) {
    if (!picker) return;
    if (picker.kind === 'cover') update(picker.pid, { type: 'setCover', patch: { imageUrl, x: 50, y: 50 } });
    else update(picker.pid, { type: 'updateSlot', pageId: picker.pageId, slotIndex: picker.slotIndex, patch: { imageUrl, x: 50, y: 50 } });
    setPicker(null);
  }

  function clearPhoto() {
    if (picker && picker.kind === 'slot') update(picker.pid, { type: 'updateSlot', pageId: picker.pageId, slotIndex: picker.slotIndex, patch: { imageUrl: '', x: 50, y: 50 } });
    setPicker(null);
  }

  /* Un autre brouillon, ou l'abandon des modifications : le dossier du projet est rechargé depuis son origine */
  function replaceEntry(entry, changes) {
    requested.current.forEach((token) => {
      if (token.startsWith(`${entry.project}|`)) requested.current.delete(token);
    });
    setData((previous) => {
      const next = { ...previous };
      delete next[entry.project];
      return next;
    });
    setEdited((previous) => {
      const next = new Set(previous);
      next.delete(entry.project);
      return next;
    });
    if (editing && editing.pid === entry.project) setEditing(null);
    if (picker && picker.pid === entry.project) setPicker(null);
    patch({ entries: state.entries.map((current) => (current.project === entry.project ? { ...current, custom: null, ...changes } : current)) });
  }

  const isModified = (entry) => edited.has(entry.project) || Boolean(entry.custom);
  const modifiedIds = new Set(state.entries.filter(isModified).map((entry) => entry.project));

  function chooseDraft(entry, draft) {
    if (isModified(entry)) setDraftChange({ entry, draft });
    else replaceEntry(entry, { draft });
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
    document.title = buildPdfFileName(state.cover.title || name || 'DOSSIERS', new Date(), format.id);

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
  const togglePanel = (value) => {
    setEditing(null);
    setPanel((current) => (current === value ? null : value));
  };
  const toolbarButton = (value, label) => (
    <button type='button' className={`dossierEditor_toolbar_button ${panel === value ? 'dossierEditor_toolbar_button--active' : ''}`} onClick={() => togglePanel(value)}>
      {label}
    </button>
  );

  function confirmReset() {
    if (askReset && askReset.pid) {
      // page d'un projet : texte d'origine du projet
      const { pid, section } = askReset;
      if (section === 'generic') update(pid, { type: 'setGeneric', patch: buildGenericDefaults(data[pid].project) });
      else update(pid, { type: 'setOverride', section, value: null });
    } else if (askReset) {
      setOverride(askReset, null);
    }
    setPanelEpoch((epoch) => epoch + 1);
    setAskReset(null);
  }

  return createPortal(
    <FormatContext.Provider value={format}>
    <div className={`dossierEditor ${format.className} ${panel || editing ? 'dossierEditor--withPanel' : ''}`} lang='fr'>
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
        {loading > 0 ? ` · chargement de ${loading} dossier${loading > 1 ? 's' : ''}…` : ''}. Chaque projet est repris comme dans « UN PROJET » (sans biographies) et se modifie ici sans toucher au dossier d’origine ;
        la présentation de la compagnie et le contact figurent une seule fois, à la fin. Pour l’export : destination « Enregistrer au format PDF », marges « Aucune », option « Graphiques d’arrière-plan » cochée.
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
              <BilanCover cover={state.cover} logos={coverLogos} compact />
              <SummaryPages rows={summaryRows} numbers={numbers} />
              {ready.map((item, index) => (
                <EditableProject
                  key={item.key}
                  pid={item.entry.project}
                  pageKey={item.pageKey}
                  index={index}
                  data={item.data}
                  modified={isModified(item.entry)}
                  actions={actions}
                />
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
      {panel === 'projects' && (
        <ProjectsPanel
          projects={projects}
          entries={state.entries}
          // seuls les dossiers du même format se combinent dans ce dossier
          drafts={allDrafts.filter((draft) => formatOf(draft.format).id === format.id)}
          modifiedIds={modifiedIds}
          onChange={(next) => patch({ entries: next })}
          onDraft={chooseDraft}
          onResetEdits={(entry) => setResetEdits(entry)}
          onClose={() => setPanel(null)}
        />
      )}
      {editingData && editing.kind === 'generic' && (
        <GenericPanel
          generic={editingData.state.generic}
          onChange={(changes) => update(editing.pid, { type: 'setGeneric', patch: changes })}
          onReset={() => setAskReset({ pid: editing.pid, section: 'generic' })}
          onClose={() => setEditing(null)}
        />
      )}
      {editingData && editing.kind === 'cover' && (
        <CoverPanel
          key={`pcover-${editing.pid}-${panelEpoch}`}
          value={(editingData.state.overrides || {}).cover || editingData.content.cover}
          modified={Boolean((editingData.state.overrides || {}).cover)}
          onChange={(value) => update(editing.pid, { type: 'setOverride', section: 'cover', value })}
          onReset={() => setAskReset({ pid: editing.pid, section: 'cover' })}
          onClose={() => setEditing(null)}
        />
      )}
      {editingData && editing.kind === 'calendar' && (
        <CalendarPanel
          key={`pcalendar-${editing.pid}-${panelEpoch}`}
          value={(editingData.state.overrides || {}).calendar || editingData.content.calendarGroups}
          modified={Boolean((editingData.state.overrides || {}).calendar)}
          onChange={(value) => update(editing.pid, { type: 'setOverride', section: 'calendar', value })}
          onReset={() => setAskReset({ pid: editing.pid, section: 'calendar' })}
          onClose={() => setEditing(null)}
        />
      )}
      {editingPage && editingPage.type === 'text' && (
        <TextPagePanel
          key={editingPage.id}
          page={editingPage}
          pageNumber={editingIndex}
          onChange={(changes) => update(editing.pid, { type: 'updatePage', id: editingPage.id, patch: changes })}
          onClose={() => setEditing(null)}
        />
      )}
      {editingPage && editingPage.type === 'photos' && (
        <PhotoLayoutPanel key={editingPage.id} page={editingPage} pageNumber={editingIndex} onChoose={chooseLayout} onClose={() => setEditing(null)} />
      )}
      {keepRequest && <PhotoKeepModal photos={keepRequest.photos} count={keepRequest.count} onConfirm={confirmKeep} onCancel={() => setKeepRequest(null)} />}
      {picker && data[picker.pid] && data[picker.pid].state && (
        <PhotoPicker
          images={data[picker.pid].content.images}
          currentUrl={pickerCurrentUrl}
          onSelect={selectPhoto}
          onClear={picker.kind === 'slot' ? clearPhoto : null}
          onClose={() => setPicker(null)}
        />
      )}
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
        question='Revenir aux données d’origine (projet ou site) ? Les textes modifiés pour ce dossier seront perdus.'
        affirmativeChoice={confirmReset}
        negativeChoice={() => setAskReset(null)}
      />
      <ConfirmBox
        confirmBoxState={Boolean(pageToDelete)}
        question='Supprimer cette page ?'
        affirmativeChoice={confirmDeletePage}
        negativeChoice={() => setPageToDelete(null)}
      />
      <ConfirmBox
        confirmBoxState={Boolean(draftChange)}
        question='Ce projet a été modifié dans ce dossier : choisir un autre dossier remplace ces modifications. Continuer ?'
        affirmativeChoice={() => replaceEntry(draftChange.entry, { draft: draftChange.draft })}
        negativeChoice={() => setDraftChange(null)}
      />
      <ConfirmBox
        confirmBoxState={Boolean(resetEdits)}
        question='Abandonner les modifications de ce projet et revenir au dossier d’origine ?'
        affirmativeChoice={() => replaceEntry(resetEdits, {})}
        negativeChoice={() => setResetEdits(null)}
      />
      <ConfirmBox
        confirmBoxState={askLeave}
        question='Quitter sans enregistrer ? Les modifications seront perdues.'
        affirmativeChoice={onBack}
        negativeChoice={() => setAskLeave(false)}
      />
    </div>
    </FormatContext.Provider>,
    document.body
  );
}

export default MultiDossierEditor;
