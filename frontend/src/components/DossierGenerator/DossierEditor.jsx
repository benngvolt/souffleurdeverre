import React, { useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowLeft,
  faFilePdf,
  faFloppyDisk,
  faFont,
  faImage,
  faMinus,
  faPenToSquare,
  faPlus,
  faTableCells,
  faTrashCan,
} from '@fortawesome/free-solid-svg-icons';
import {
  CoverPage,
  GenericPage,
  FlowPages,
  TextPage,
  PhotosPage,
  TeamPages,
  CompanyPage,
  ContactPage,
  calendarBlocks,
} from './DossierPages';
import PageOverview from './PageOverview';
import GenericPanel from './GenericPanel';
import { CoverPanel, TeamPanel, CompanyPanel, CalendarPanel, ContactPanel } from './SectionPanels';
import PhotoLayoutPanel from './PhotoLayoutPanel';
import PhotoKeepModal from './PhotoKeepModal';
import PhotoPicker from './PhotoPicker';
import TextPagePanel from './TextPagePanel';
import ConfirmBox from '../ConfirmBox/ConfirmBox';
import {
  splitLeadingItalic,
  htmlToBlocks,
  calendarGroups,
  formatCreationDate,
  firstItem,
} from '../../utils/dossier/dossierData';
import {
  buildInitialState,
  buildStateFromDraft,
  dossierReducer,
  newPhotoPage,
  newTextPage,
  buildGenericDefaults,
  planLayoutChange,
  serializeDraft,
} from '../../utils/dossier/dossierState';
import { buildPdfFileName, defaultDraftName, formatDateTime, optimizeImagesForPdf } from '../../utils/dossier/dossierExport';
import { apiFetch } from '../../utils/api';
import { Context } from '../../utils/Context';
import {
  OVERRIDABLE_SECTIONS,
  defaultCompany,
  liveContact,
  cleanCalendar,
  effectiveTeam,
} from '../../utils/dossier/dossierOverrides';
import { FormatContext, formatOf, pageWidthPx, usePrintPageSize } from '../../utils/dossier/pageFormat';

export function fitZoom(format) {
  const width = window.innerWidth || document.documentElement.clientWidth || 1200;
  // l'aperçu à gauche occupe 214 px
  return Math.min(1, Math.max(0.3, (width - 214 - 48) / pageWidthPx(format)));
}

/* Contenu dérivé des données du projet (parties qui ne se modifient pas). */
export function buildContent(project, allLogos) {
  const artists = project.artistsList || [];
  const images = project.images || [];

  const { lead } = splitLeadingItalic(htmlToBlocks(project.description));

  const coverCredits = artists
    .filter((artist) => /^(texte|mise en scène)$/i.test((artist.artistFunction || '').trim()))
    .map((artist) => ({ label: artist.artistFunction, value: firstItem(artist.artistName) }));

  const coverNotes = [project.creationDate ? `création ${formatCreationDate(project.creationDate)}` : '', lead].filter(Boolean);

  return {
    images,
    cover: { title: project.title, credits: coverCredits, notes: coverNotes },
    calendarGroups: calendarGroups(project.residenciesList),
    logos: (project.logos || []).map((name) => allLogos.find((logo) => logo.name === name)).filter(Boolean),
  };
}

/* ----------------------------------
   Éléments d'interface (visibles à l'écran seulement)
---------------------------------- */

export function SectionLabel({ number, title, hint }) {
  return (
    <div className='dossierEditor_section'>
      <p className='dossierEditor_section_title'>
        <span>{number}</span> {title}
      </p>
      {hint && <p className='dossierEditor_section_hint'>{hint}</p>}
    </div>
  );
}

/* Barre au-dessus d'une partie automatique (couverture, équipe, compagnie, calendrier, contact) : modifier ses textes */
export function SectionEditBar({ label, modified, onEdit }) {
  return (
    <div className='dossierFrame'>
      <div className='dossierFrame_bar'>
        <span className='dossierFrame_label'>{label}</span>
        {modified && <span className='dossierFrame_tag'>Modifié pour ce dossier</span>}
        <div className='dossierFrame_actions'>
          <button type='button' className='dossierFrame_edit' onClick={onEdit}>
            <FontAwesomeIcon icon={faPenToSquare} /> MODIFIER LES TEXTES
          </button>
        </div>
      </div>
    </div>
  );
}

export function AddPageBar({ index, onAdd }) {
  return (
    <div className='dossierEditor_addBar'>
      <span className='dossierEditor_addBar_label'>
        <FontAwesomeIcon icon={faPlus} /> AJOUTER UNE PAGE
      </span>
      <button type='button' onClick={() => onAdd(index, 'text')}>
        <FontAwesomeIcon icon={faFont} /> Page texte
      </button>
      <button type='button' onClick={() => onAdd(index, 'photos')}>
        <FontAwesomeIcon icon={faImage} /> Page photo
      </button>
    </div>
  );
}

/* Page de la partie 3 avec sa barre d'outils : modifiable, supprimable.
   L'ordre des pages se change dans l'aperçu, à gauche. */
function MiddlePageFrame({ page, index, count, onEdit, onDelete, children }) {
  const label = page.type === 'text' ? 'Page texte' : 'Page photo';

  return (
    <div className='dossierFrame'>
      <div className='dossierFrame_bar'>
        <span className='dossierFrame_label'>
          {label} · {index + 1}/{count}
        </span>
        <div className='dossierFrame_actions'>
          <button type='button' className='dossierFrame_edit' onClick={() => onEdit(page.id)}>
            {page.type === 'text' ? (
              <>
                <FontAwesomeIcon icon={faPenToSquare} /> MODIFIER
              </>
            ) : (
              <>
                <FontAwesomeIcon icon={faTableCells} /> DISPOSITION
              </>
            )}
          </button>
          <button type='button' onClick={() => onDelete(page.id)} aria-label='Supprimer la page'>
            <FontAwesomeIcon icon={faTrashCan} />
          </button>
        </div>
      </div>
      {children}
    </div>
  );
}

/* Invite « Enregistrer sous… » : demande le nom du nouveau brouillon */
export function NamePrompt({ initialName, onConfirm, onCancel }) {
  const [value, setValue] = useState(initialName);

  return createPortal(
    <div className='dossierPicker' role='dialog' aria-modal='true' aria-label='Enregistrer sous' onClick={onCancel}>
      <form
        className='dossierPicker_box dossierPicker_box--prompt'
        onClick={(event) => event.stopPropagation()}
        onSubmit={(event) => {
          event.preventDefault();
          if (value.trim()) onConfirm(value.trim());
        }}
      >
        <p className='dossierPicker_title'>ENREGISTRER SOUS…</p>
        <p className='dossierDrafts_date'>Le brouillon actuel reste tel qu’il est enregistré ; une copie portant ce nom est créée.</p>
        <input
          className='dossierPicker_search'
          type='text'
          value={value}
          maxLength={120}
          onChange={(event) => setValue(event.target.value)}
          aria-label='Nom du nouveau brouillon'
          autoFocus
        />
        <div className='dossierDrafts_promptButtons'>
          <button type='submit' disabled={!value.trim()}>ENREGISTRER</button>
          <button type='button' onClick={onCancel}>ANNULER</button>
        </div>
      </form>
    </div>,
    document.body
  );
}

/* ----------------------------------
   Éditeur
---------------------------------- */

function DossierEditor({ project, biographies, logos, draft, formatId, onBack }) {
  // format de page : celui du brouillon ouvert, ou celui choisi pour un nouveau dossier
  const format = formatOf(draft ? draft.format : formatId);
  usePrintPageSize(format);
  const [zoom, setZoom] = useState(() => fitZoom(format));
  const [state, dispatch] = useReducer(dossierReducer, null);
  const [editingId, setEditingId] = useState(null);
  const [picker, setPicker] = useState(null); // { kind: 'cover' } | { kind: 'slot', pageId, slotIndex }
  const [pageToDelete, setPageToDelete] = useState(null);
  const [activeDrag, setActiveDrag] = useState(null);
  const pagesRef = useRef(null);
  const scrollRef = useRef(null);

  /* ----- brouillon : enregistrement ----- */
  const [draftId, setDraftId] = useState(draft ? draft._id : null);
  const [name, setName] = useState(() => (draft ? draft.name : defaultDraftName()));
  const [baseline, setBaseline] = useState(null); // contenu tel qu'il est enregistré (ou tel qu'il était à l'ouverture)
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState(null); // { type: 'success' | 'error', text }
  const [warnings, setWarnings] = useState([]);
  const [keepRequest, setKeepRequest] = useState(null); // { pageId, layout, count, photos } : choix des photos à garder
  const [askResetGeneric, setAskResetGeneric] = useState(false);
  const [askResetSection, setAskResetSection] = useState(null); // 'cover' | 'team' | 'company' | 'calendar' | 'contact'
  const [panelEpoch, setPanelEpoch] = useState(0); // fait recharger les éditeurs de texte d'un panneau après un « revenir à l'origine »
  const { contactDetails } = useContext(Context);
  const [askLeave, setAskLeave] = useState(false);
  const [askSaveAs, setAskSaveAs] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportNote, setExportNote] = useState('');

  const content = useMemo(() => buildContent(project, logos), [project, logos]);

  // Le contenu par défaut est construit une seule fois par projet (il demande de mesurer le texte)
  useEffect(() => {
    let cancelled = false;

    const start = (initialState, initialWarnings = []) => {
      if (cancelled) return;
      dispatch({ type: 'init', state: initialState });
      setWarnings(initialWarnings);
      setBaseline(JSON.stringify(serializeDraft(initialState, name)));
    };

    if (draft) {
      const restored = buildStateFromDraft(draft, project, biographies);
      start(restored.state, restored.warnings);
    } else {
      buildInitialState(project, biographies, format.id).then((initialState) => start(initialState));
    }

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project._id]);

  // Modifications non enregistrées : le contenu actuel diffère de celui enregistré
  const currentJson = state ? JSON.stringify(serializeDraft(state, name)) : null;
  const dirty = Boolean(state) && baseline !== null && currentJson !== baseline;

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

  async function saveDraft(overrides = {}) {
    if (!state || saving) return;

    const content = serializeDraft(state, (overrides.name ?? name).trim() || defaultDraftName());
    const asNew = overrides.asNew || !draftId;

    setSaving(true);
    setSaveStatus(null);
    try {
      const saved = asNew
        ? await apiFetch('/api/dossiers', { method: 'POST', auth: true, json: { ...content, project: project._id, format: format.id } })
        : await apiFetch(`/api/dossiers/${draftId}`, { method: 'PUT', auth: true, json: content });

      setDraftId(saved._id);
      setName(content.name);
      setBaseline(JSON.stringify(content));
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

  /* Export PDF : les photos sont d'abord allégées (JPEG à la largeur utile, PDF visé sous 10 Mo), puis le navigateur
     propose comme nom de fichier le titre de la page au moment de l'impression. */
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
            : `PDF préparé : photos allégées (${megabytes} Mo, ${result.step.dpi} dpi maximum), fichier visé sous 10 Mo.`
      );
    } catch (error) {
      console.error(error);
      setExportNote('Les photos n’ont pas pu être allégées : le PDF sera plus lourd (jusqu’à 25 Mo).');
    }

    const originalTitle = document.title;
    document.title = buildPdfFileName(project.title, new Date(), format.id);

    const restore = () => {
      document.title = originalTitle;
      restoreImages();
      setExporting(false);
      window.removeEventListener('afterprint', restore);
    };
    window.addEventListener('afterprint', restore);

    window.print();
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor)
  );

  /* ----- textes des parties automatiques : modifiés pour ce dossier, sinon d'origine ----- */
  const overrides = state ? state.overrides || {} : {};
  const coverText = overrides.cover || content.cover;
  const companyText = overrides.company || defaultCompany();
  const calendarText = overrides.calendar || content.calendarGroups;
  const contactItems = overrides.contact || liveContact(contactDetails);

  const biographyById = useMemo(() => new Map(biographies.map((biography) => [biography._id, biography])), [biographies]);
  const teamBiographies = state ? state.teamOrder.map((id) => biographyById.get(id)).filter(Boolean) : [];
  const teamMembers = useMemo(() => effectiveTeam(teamBiographies, overrides), [state && state.teamOrder, biographyById, state && state.overrides]); // eslint-disable-line react-hooks/exhaustive-deps
  const calendarBlockList = useMemo(
    () => cleanCalendar(calendarText).flatMap((group) => calendarBlocks(group, 'calendar')),
    [calendarText]
  );

  function changeZoom(delta) {
    setZoom((current) => Math.min(1.5, Math.max(0.3, Math.round((current + delta) * 10) / 10)));
  }

  /* ----- textes des parties automatiques ----- */
  function setSection(section, value) {
    dispatch({ type: 'setOverride', section, value });
  }

  function changeTeamMember(id, patch) {
    const biography = biographyById.get(id);
    const current = (overrides.team && overrides.team[id]) || (teamMembers.find((member) => member._id === id) || {});
    const base = { name: current.name || '', role: current.role || '', html: current.html || '' };
    if (!biography) return;
    setSection('team', { ...(overrides.team || {}), [id]: { ...base, ...patch } });
  }

  function resetTeamMember(id) {
    const next = { ...(overrides.team || {}) };
    delete next[id];
    setPanelEpoch((epoch) => epoch + 1);
    setSection('team', Object.keys(next).length ? next : null);
  }

  function confirmResetSection() {
    if (askResetSection) {
      setSection(askResetSection, null);
      setPanelEpoch((epoch) => epoch + 1);
    }
    setAskResetSection(null);
  }

  /* ----- partie 3 : pages ----- */
  function addPage(index, type) {
    const page = type === 'text' ? newTextPage() : newPhotoPage();
    dispatch({ type: 'addPage', index, page });
    if (type === 'text') setEditingId(page.id);
  }

  function confirmDelete() {
    if (!pageToDelete) return;
    dispatch({ type: 'deletePage', id: pageToDelete });
    if (editingId === pageToDelete) setEditingId(null);
    setPageToDelete(null);
  }

  /* ----- disposition d'une page photo ----- */
  function chooseLayout(pageId, layout) {
    const page = state.middle.find((item) => item.id === pageId);
    if (!page || page.layout === layout) return;

    const plan = planLayoutChange(page, layout);
    if (plan.needsChoice) {
      setKeepRequest({ pageId, layout, count: plan.count, photos: plan.filled });
    } else {
      dispatch({ type: 'setLayout', id: pageId, layout, slots: plan.slots });
    }
  }

  function confirmKeep(keptIndexes) {
    const page = state.middle.find((item) => item.id === keepRequest.pageId);
    if (page) {
      dispatch({ type: 'setLayout', id: page.id, layout: keepRequest.layout, slots: keptIndexes.map((index) => page.slots[index]) });
    }
    setKeepRequest(null);
  }

  /* ----- photos ----- */
  function selectPhoto(imageUrl) {
    if (!picker) return;
    if (picker.kind === 'cover') {
      dispatch({ type: 'setCover', patch: { imageUrl, x: 50, y: 50 } });
    } else {
      dispatch({ type: 'updateSlot', pageId: picker.pageId, slotIndex: picker.slotIndex, patch: { imageUrl, x: 50, y: 50 } });
    }
    setPicker(null);
  }

  function clearPhoto() {
    if (picker && picker.kind === 'slot') {
      dispatch({ type: 'updateSlot', pageId: picker.pageId, slotIndex: picker.slotIndex, patch: { imageUrl: '', x: 50, y: 50 } });
    }
    setPicker(null);
  }

  const pickerCurrentUrl = (() => {
    if (!picker || !state) return '';
    if (picker.kind === 'cover') return state.cover.imageUrl;
    const page = state.middle.find((item) => item.id === picker.pageId);
    return page && page.slots[picker.slotIndex] ? page.slots[picker.slotIndex].imageUrl : '';
  })();

  /* ----- glisser-déposer (pages de la partie 3 et biographies) ----- */
  function handleDragStart({ active }) {
    const [kind, id] = String(active.id).split(/:(.+)/);
    if (kind === 'page') {
      const page = state.middle.find((item) => item.id === id);
      setActiveDrag(page ? (page.type === 'text' ? 'Page texte' : 'Page photo') : 'Page');
    } else {
      const biography = biographyById.get(id);
      setActiveDrag(biography ? `${biography.name} ${biography.surname}` : 'Biographie');
    }
  }

  function handleDragEnd({ active, over }) {
    setActiveDrag(null);
    if (!over || active.id === over.id) return;

    const [kind, id] = String(active.id).split(/:(.+)/);
    const [overKind, overId] = String(over.id).split(/:(.+)/);
    if (kind !== overKind) return;

    if (kind === 'page') dispatch({ type: 'movePage', id, overId });
    if (kind === 'bio') dispatch({ type: 'moveBio', id, overId });
  }

  const editingGeneric = Boolean(state) && editingId === 'generic';
  const editingSection = Boolean(state) && OVERRIDABLE_SECTIONS.includes(editingId) ? editingId : null;
  const editingPage = state && editingId ? state.middle.find((page) => page.id === editingId) : null;
  const editingIndex = editingPage ? state.middle.indexOf(editingPage) + 1 : null;

  return createPortal(
    <FormatContext.Provider value={format}>
    <div className={`dossierEditor ${format.className} ${editingPage || editingGeneric || editingSection ? 'dossierEditor--withPanel' : ''}`} lang='fr'>
      <header className='dossierEditor_toolbar'>
        <button type='button' className='dossierEditor_toolbar_button' onClick={handleBack}>
          <FontAwesomeIcon icon={faArrowLeft} /> DOSSIERS
        </button>

        <input
          className='dossierEditor_toolbar_name'
          type='text'
          value={name}
          maxLength={120}
          onChange={(event) => setName(event.target.value)}
          aria-label='Nom du brouillon'
          title={`Brouillon de ${project.title}`}
        />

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
          <button type='button' className='dossierEditor_toolbar_button dossierEditor_toolbar_button--icon' onClick={() => changeZoom(-0.1)} aria-label='Réduire'>
            <FontAwesomeIcon icon={faMinus} />
          </button>
          <span className='dossierEditor_toolbar_zoom'>{Math.round(zoom * 100)} %</span>
          <button type='button' className='dossierEditor_toolbar_button dossierEditor_toolbar_button--icon' onClick={() => changeZoom(0.1)} aria-label='Agrandir'>
            <FontAwesomeIcon icon={faPlus} />
          </button>
          <button type='button' className='dossierEditor_toolbar_button' onClick={() => saveDraft()} disabled={!state || saving}>
            <FontAwesomeIcon icon={faFloppyDisk} /> {saving ? 'ENREGISTREMENT…' : 'ENREGISTRER'}
          </button>
          <button type='button' className='dossierEditor_toolbar_button' onClick={() => setAskSaveAs(true)} disabled={!state || saving}>
            ENREGISTRER SOUS…
          </button>
          <button type='button' className='dossierEditor_toolbar_button dossierEditor_toolbar_button--primary' onClick={exportPdf} disabled={!state || exporting}>
            <FontAwesomeIcon icon={faFilePdf} /> {exporting ? 'PRÉPARATION DU PDF…' : 'EXPORTER EN PDF'}
          </button>
        </div>
      </header>

      <p className='dossierEditor_hint'>
        Pour l’export : destination « Enregistrer au format PDF », marges « Aucune », option « Graphiques d’arrière-plan » cochée.
        Le fichier est nommé automatiquement (AAMMJJHHMM_PROJET_A4RVB).
      </p>

      {exportNote && <p className='dossierEditor_exportNote' role='status'>{exportNote}</p>}

      {warnings.map((warning) => (
        <p key={warning} className='dossierEditor_warning' role='alert'>{warning}</p>
      ))}

      {!state && <p className='dossierEditor_loading'>Préparation du dossier…</p>}

      {state && (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragStart={handleDragStart} onDragEnd={handleDragEnd} onDragCancel={() => setActiveDrag(null)}>
          <div className='dossierEditor_body'>
          <PageOverview pagesRef={pagesRef} scrollRef={scrollRef} ready={Boolean(state)} dragging={Boolean(activeDrag)} />
          <div ref={scrollRef} className='dossierEditor_main'>
          <div ref={pagesRef} className='dossierEditor_pages' style={{ zoom }}>
            <SectionLabel number='1' title='COUVERTURE' hint='Photo : changez-la, ou faites-la glisser pour la recadrer. Titre et mentions : « Modifier les textes ».' />
            <SectionEditBar label='Couverture' modified={Boolean(overrides.cover)} onEdit={() => setEditingId('cover')} />
            <CoverPage
              {...coverText}
              photo={state.cover}
              onPan={(position) => dispatch({ type: 'setCover', patch: position })}
              onChoose={() => setPicker({ kind: 'cover' })}
            />

            <SectionLabel number='2' title='INFOS ET DISTRIBUTION' hint='Reprises des données du projet : titre, accroche, distribution, durée et production, modifiables.' />
            <div className='dossierFrame'>
              <div className='dossierFrame_bar'>
                <span className='dossierFrame_label'>Infos et distribution</span>
                <div className='dossierFrame_actions'>
                  <button type='button' className='dossierFrame_edit' onClick={() => setEditingId('generic')}>
                    <FontAwesomeIcon icon={faPenToSquare} /> MODIFIER
                  </button>
                </div>
              </div>
              <GenericPage {...state.generic} />
            </div>

            <SectionLabel number='3' title='DESCRIPTIONS ET PHOTOS' hint='Ajoutez et supprimez des pages texte et photo ; l’ordre se change dans l’aperçu, à gauche.' />
            <AddPageBar index={0} onAdd={addPage} />
            {state.middle.map((page, index) => (
              <React.Fragment key={page.id}>
                <MiddlePageFrame
                  page={page}
                  index={index}
                  count={state.middle.length}
                  onEdit={setEditingId}
                  onDelete={setPageToDelete}
                >
                  {page.type === 'text' ? (
                    <TextPage page={page} />
                  ) : (
                    <PhotosPage
                      page={page}
                      images={content.images}
                      onPanSlot={(pageId, slotIndex, position) => dispatch({ type: 'updateSlot', pageId, slotIndex, patch: position })}
                      onChooseSlot={(pageId, slotIndex) => setPicker({ kind: 'slot', pageId, slotIndex })}
                    />
                  )}
                </MiddlePageFrame>
                <AddPageBar index={index + 1} onAdd={addPage} />
              </React.Fragment>
            ))}

            <SectionLabel number='4' title='L’ÉQUIPE' hint='Biographies courtes. Faites glisser une biographie pour changer l’ordre, y compris d’une page à l’autre.' />
            <SectionEditBar label='L’équipe' modified={Boolean(overrides.team)} onEdit={() => setEditingId('team')} />
            <TeamPages title='L’équipe' members={teamMembers} />

            <SectionLabel number='5' title='LA COMPAGNIE' hint='Texte de présentation de la compagnie, modifiable pour ce dossier.' />
            <SectionEditBar label='La compagnie' modified={Boolean(overrides.company)} onEdit={() => setEditingId('company')} />
            <CompanyPage page={companyText} />

            <SectionLabel number='·' title='CALENDRIER DE CRÉATION' hint='Résidences d’écriture et de création, reprises des données du projet.' />
            <SectionEditBar label='Calendrier de création' modified={Boolean(overrides.calendar)} onEdit={() => setEditingId('calendar')} />
            <FlowPages title='Calendrier de création' blocks={calendarBlockList} variant='calendar' />

            <SectionLabel number='6' title='INFOS DE LA COMPAGNIE ET LOGOS' hint='Crédits et contact du site (toujours à jour, modifiables pour ce dossier), logos choisis dans le projet.' />
            <SectionEditBar label='Contact et crédits' modified={Boolean(overrides.contact)} onEdit={() => setEditingId('contact')} />
            <ContactPage items={contactItems} logos={content.logos} />
          </div>
          </div>
          </div>

          <DragOverlay dropAnimation={null}>
            {activeDrag ? <div className='dossierEditor_dragLabel'>{activeDrag}</div> : null}
          </DragOverlay>
        </DndContext>
      )}

      {editingGeneric && (
        <GenericPanel
          generic={state.generic}
          onChange={(patch) => dispatch({ type: 'setGeneric', patch })}
          onReset={() => setAskResetGeneric(true)}
          onClose={() => setEditingId(null)}
        />
      )}

      {editingSection === 'cover' && (
        <CoverPanel
          key={`cover-${panelEpoch}`}
          value={coverText}
          modified={Boolean(overrides.cover)}
          onChange={(value) => setSection('cover', value)}
          onReset={() => setAskResetSection('cover')}
          onClose={() => setEditingId(null)}
        />
      )}

      {editingSection === 'team' && (
        <TeamPanel
          key={`team-${panelEpoch}`}
          members={teamMembers}
          anyModified={Boolean(overrides.team)}
          onChange={changeTeamMember}
          onResetMember={resetTeamMember}
          onReset={() => setAskResetSection('team')}
          onClose={() => setEditingId(null)}
        />
      )}

      {editingSection === 'company' && (
        <CompanyPanel
          key={`company-${panelEpoch}`}
          value={companyText}
          modified={Boolean(overrides.company)}
          onChange={(value) => setSection('company', value)}
          onReset={() => setAskResetSection('company')}
          onClose={() => setEditingId(null)}
        />
      )}

      {editingSection === 'calendar' && (
        <CalendarPanel
          key={`calendar-${panelEpoch}`}
          value={calendarText}
          modified={Boolean(overrides.calendar)}
          onChange={(value) => setSection('calendar', value)}
          onReset={() => setAskResetSection('calendar')}
          onClose={() => setEditingId(null)}
        />
      )}

      {editingSection === 'contact' && (
        <ContactPanel
          key={`contact-${panelEpoch}`}
          value={contactItems}
          modified={Boolean(overrides.contact)}
          onChange={(value) => setSection('contact', value)}
          onReset={() => setAskResetSection('contact')}
          onClose={() => setEditingId(null)}
        />
      )}

      {editingPage && editingPage.type === 'text' && (
        <TextPagePanel
          key={editingPage.id}
          page={editingPage}
          pageNumber={editingIndex}
          onChange={(patch) => dispatch({ type: 'updatePage', id: editingPage.id, patch })}
          onClose={() => setEditingId(null)}
        />
      )}

      {editingPage && editingPage.type === 'photos' && (
        <PhotoLayoutPanel
          key={editingPage.id}
          page={editingPage}
          pageNumber={editingIndex}
          onChoose={chooseLayout}
          onClose={() => setEditingId(null)}
        />
      )}

      {keepRequest && (
        <PhotoKeepModal
          photos={keepRequest.photos}
          count={keepRequest.count}
          onConfirm={confirmKeep}
          onCancel={() => setKeepRequest(null)}
        />
      )}

      {picker && (
        <PhotoPicker
          images={content.images}
          currentUrl={pickerCurrentUrl}
          onSelect={selectPhoto}
          onClear={picker.kind === 'slot' ? clearPhoto : null}
          onClose={() => setPicker(null)}
        />
      )}

      {askSaveAs && (
        <NamePrompt
          initialName={defaultDraftName()}
          onCancel={() => setAskSaveAs(false)}
          onConfirm={(chosenName) => {
            setAskSaveAs(false);
            saveDraft({ name: chosenName, asNew: true });
          }}
        />
      )}

      <ConfirmBox
        confirmBoxState={askResetGeneric}
        question='Remplacer cette page par les données actuelles du projet ? Vos modifications de cette page seront perdues.'
        affirmativeChoice={() => dispatch({ type: 'setGeneric', patch: buildGenericDefaults(project) })}
        negativeChoice={() => setAskResetGeneric(false)}
      />

      <ConfirmBox
        confirmBoxState={Boolean(askResetSection)}
        question='Revenir aux données d’origine (projet ou site) ? Les textes modifiés pour ce dossier seront perdus.'
        affirmativeChoice={confirmResetSection}
        negativeChoice={() => setAskResetSection(null)}
      />

      <ConfirmBox
        confirmBoxState={askLeave}
        question='Quitter sans enregistrer ? Les modifications seront perdues.'
        affirmativeChoice={onBack}
        negativeChoice={() => setAskLeave(false)}
      />

      <ConfirmBox
        confirmBoxState={Boolean(pageToDelete)}
        question='Supprimer cette page ?'
        affirmativeChoice={confirmDelete}
        negativeChoice={() => setPageToDelete(null)}
      />
    </div>
    </FormatContext.Provider>,
    document.body
  );
}

export default DossierEditor;
