import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { DndContext } from '@dnd-kit/core';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowLeft, faFilePdf, faFloppyDisk, faMinus, faPlus } from '@fortawesome/free-solid-svg-icons';
import { BilanCover, BilanFlowPages, buildBilanBlocks } from './BilanPages';
import { CoverPanel, NotesPanel, PartsPanel, SelectionPanel } from './BilanPanels';
import { usePageNumbers } from '../MultiDossier/MultiPages';
import PageOverview from '../DossierGenerator/PageOverview';
import { NamePrompt } from '../DossierGenerator/DossierEditor';
import ConfirmBox from '../ConfirmBox/ConfirmBox';
import { availableYears, bilanTitle, buildBilanSections, toBilanPayload, toBilanState } from '../../utils/bilan/bilanData';
import { buildEventParts } from '../../utils/bilan/bilanEvents';
import { Context } from '../../utils/Context';
import { buildPdfFileName, formatDateTime } from '../../utils/dossier/dossierExport';
import { apiFetch } from '../../utils/api';
import { PAGE } from '../DossierGenerator/dossierConfig';
import '../DossierGenerator/DossierGenerator.scss';
import './BilanGenerator.scss';

const PAGE_WIDTH_PX = (PAGE.widthMm * 96) / 25.4;
const OVERVIEW_LABELS = { cover: 'COUVERTURE', bilan: 'PAGES DU BILAN' };

function fitZoom() {
    const width = window.innerWidth || document.documentElement.clientWidth || 1200;
    // l'aperçu à gauche occupe 214 px
    return Math.min(1, Math.max(0.3, (width - 214 - 48) / PAGE_WIDTH_PX));
}

const defaultName = (date = new Date()) => {
    const pad = (value) => String(value).padStart(2, '0');
    return `Bilan du ${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} à ${pad(date.getHours())}h${pad(date.getMinutes())}`;
};

/* Éditeur de bilan : aperçu des pages à gauche et au centre, réglages (couverture, période et fiches,
   textes complémentaires) dans un panneau à droite, export en PDF par l'impression du navigateur. */
function BilanEditor({ bilan, mediations, logos, onBack }) {
    // dates des projets : les mêmes événements que le calendrier du site (représentations, résidences)
    const { seasonEvents, projects, residencyTypes } = useContext(Context);
    const events = useMemo(() => seasonEvents || [], [seasonEvents]);

    const [state, setState] = useState(() => toBilanState(bilan, availableYears(mediations, events)));
    const [name, setName] = useState(() => (bilan ? bilan.name : defaultName()));
    const [draftId, setDraftId] = useState(bilan ? bilan._id : null);
    const [zoom, setZoom] = useState(fitZoom);
    const [panel, setPanel] = useState(null); // 'cover' | 'selection' | 'notes' | null
    const [saving, setSaving] = useState(false);
    const [saveStatus, setSaveStatus] = useState(null); // { type: 'success' | 'error', text }
    const [askLeave, setAskLeave] = useState(false);
    const [askSaveAs, setAskSaveAs] = useState(false);
    const [exporting, setExporting] = useState(false);
    const pagesRef = useRef(null);
    const scrollRef = useRef(null);

    const baseline = useRef(null);
    if (baseline.current === null) baseline.current = JSON.stringify(toBilanPayload(state, name));
    const dirty = JSON.stringify(toBilanPayload(state, name)) !== baseline.current;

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

    const sections = useMemo(
        () => buildBilanSections(mediations, { years: state.years, excluded: state.excludedMediations }),
        [mediations, state.years, state.excludedMediations]
    );
    const eventParts = useMemo(
        () => buildEventParts(events, { years: state.years, excludedProjects: state.excludedProjects, excludedResidencyTypes: state.excludedResidencyTypes }),
        [events, state.years, state.excludedProjects, state.excludedResidencyTypes]
    );

    // Numéros de page du sommaire : lus dans les pages affichées (le texte se répartit après mesure)
    const pageNumbers = usePageNumbers(pagesRef, null);
    const numbers = useMemo(() => {
        const first = Number(state.firstPage) || 2;
        // la couverture n'est pas numérotée : la page suivante porte le numéro « première page »
        return Object.fromEntries(Object.entries(pageNumbers).map(([key, physical]) => [key, physical + first - 2]));
    }, [pageNumbers, state.firstPage]);

    const blocks = useMemo(
        () => buildBilanBlocks({ sections, notes: state.notes, eventParts, hiddenParts: state.hiddenParts, numbers }),
        [sections, state.notes, eventParts, state.hiddenParts, numbers]
    );
    const yearsInData = useMemo(() => availableYears(mediations, events), [mediations, events]);
    const fullTitle = bilanTitle(state.cover.title, state.years);
    const displayedCover = useMemo(() => ({ ...state.cover, title: fullTitle }), [state.cover, fullTitle]);
    const coverLogos = useMemo(
        () => state.cover.logos.map((id) => logos.find((logo) => logo._id === id)).filter(Boolean),
        [state.cover.logos, logos]
    );

    const showCount = eventParts.shows.length;
    const readingCount = eventParts.readings.length;
    const residencyCount = eventParts.residencies.reduce((total, item) => total + item.rows.length, 0);
    const ficheCount = sections.reduce((total, section) => total + section.groups.reduce((sum, group) => sum + group.fiches.length, 0), 0);
    const destinationCount = sections.reduce(
        (total, section) => total + section.groups.reduce((sum, group) => sum + group.fiches.reduce((inner, fiche) => inner + fiche.destinations.length, 0), 0),
        0
    );
    const withoutCategory = sections.some((section) => !section.category);

    const patch = (changes) => setState((previous) => ({ ...previous, ...changes }));

    async function save(overrides = {}) {
        if (saving) return;
        const chosenName = (overrides.name ?? name).trim() || defaultName();
        const payload = toBilanPayload(state, chosenName);
        const asNew = overrides.asNew || !draftId;

        setSaving(true);
        setSaveStatus(null);
        try {
            const saved = asNew
                ? await apiFetch('/api/bilans', { method: 'POST', auth: true, json: payload })
                : await apiFetch(`/api/bilans/${draftId}`, { method: 'PUT', auth: true, json: payload });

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

    /* Export PDF : le navigateur propose comme nom de fichier le titre de la page au moment de l'impression */
    function exportPdf() {
        if (exporting) return;
        setExporting(true);

        const originalTitle = document.title;
        document.title = buildPdfFileName(fullTitle || name || 'BILAN', new Date(), 'A4-RVB');

        const restore = () => {
            document.title = originalTitle;
            setExporting(false);
            window.removeEventListener('afterprint', restore);
        };
        window.addEventListener('afterprint', restore);

        window.print();
    }

    const changeZoom = (delta) => setZoom((current) => Math.min(1.5, Math.max(0.3, Math.round((current + delta) * 10) / 10)));
    const togglePanel = (value) => setPanel((current) => (current === value ? null : value));

    return createPortal(
        <div className={`dossierEditor ${panel ? 'dossierEditor--withPanel' : ''}`} lang='fr'>
            <header className='dossierEditor_toolbar'>
                <button type='button' className='dossierEditor_toolbar_button' onClick={handleBack}>
                    <FontAwesomeIcon icon={faArrowLeft} /> BILANS
                </button>

                <input
                    className='dossierEditor_toolbar_name'
                    type='text'
                    value={name}
                    maxLength={120}
                    onChange={(event) => setName(event.target.value)}
                    aria-label='Nom du bilan'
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
                              : 'Nouveau bilan'}
                </p>

                <div className='dossierEditor_toolbar_group'>
                    <button type='button' className={`dossierEditor_toolbar_button ${panel === 'cover' ? 'dossierEditor_toolbar_button--active' : ''}`} onClick={() => togglePanel('cover')}>
                        COUVERTURE
                    </button>
                    <button type='button' className={`dossierEditor_toolbar_button ${panel === 'parts' ? 'dossierEditor_toolbar_button--active' : ''}`} onClick={() => togglePanel('parts')}>
                        PARTIES ET PROJETS
                    </button>
                    <button type='button' className={`dossierEditor_toolbar_button ${panel === 'selection' ? 'dossierEditor_toolbar_button--active' : ''}`} onClick={() => togglePanel('selection')}>
                        ANNÉES ET FICHES
                    </button>
                    <button type='button' className={`dossierEditor_toolbar_button ${panel === 'notes' ? 'dossierEditor_toolbar_button--active' : ''}`} onClick={() => togglePanel('notes')}>
                        TEXTES
                    </button>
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
                {showCount} spectacle{showCount > 1 ? 's' : ''} · {readingCount} lecture{readingCount > 1 ? 's' : ''} · {residencyCount} session{residencyCount > 1 ? 's' : ''} de résidence · {ficheCount} fiche{ficheCount > 1 ? 's' : ''} de médiation ({destinationCount} destination{destinationCount > 1 ? 's' : ''}).
                Les dates viennent des projets, les ateliers de l’onglet ATELIERS & MÉDIATIONS.
                Pour l’export : destination « Enregistrer au format PDF », marges « Aucune », option « Graphiques d’arrière-plan » cochée.
            </p>
            {withoutCategory && (
                <p className='dossierEditor_warning' role='alert'>
                    Certaines fiches n’ont pas de rubrique : elles apparaissent en fin de document. Choisissez leur rubrique dans l’onglet ATELIERS & MÉDIATIONS.
                </p>
            )}
            {blocks.length === 0 && (
                <p className='dossierEditor_warning' role='alert'>
                    Rien à afficher : vérifiez les années, les parties et les projets cochés (boutons « ANNÉES ET FICHES » et « PARTIES ET PROJETS »).
                </p>
            )}

            <DndContext>
                <div className='dossierEditor_body'>
                    <PageOverview pagesRef={pagesRef} scrollRef={scrollRef} ready dragging={false} labels={OVERVIEW_LABELS} hint={null} />
                    <div ref={scrollRef} className='dossierEditor_main'>
                        <div ref={pagesRef} className='dossierEditor_pages' style={{ zoom, counterReset: `dossierPage ${Math.max(0, (Number(state.firstPage) || 2) - 1)}` }}>
                            <BilanCover cover={displayedCover} logos={coverLogos} />
                            <BilanFlowPages blocks={blocks} />
                        </div>
                    </div>
                </div>
            </DndContext>

            {panel === 'cover' && (
                <CoverPanel
                    cover={state.cover}
                    years={state.years}
                    firstPage={state.firstPage}
                    logos={logos}
                    onChange={(cover) => patch({ cover })}
                    onFirstPage={(firstPage) => patch({ firstPage })}
                    onClose={() => setPanel(null)}
                />
            )}
            {panel === 'parts' && (
                <PartsPanel
                    projects={projects}
                    hiddenParts={state.hiddenParts}
                    excludedProjects={state.excludedProjects}
                    residencyTypes={residencyTypes}
                    excludedResidencyTypes={state.excludedResidencyTypes}
                    onChange={patch}
                    onClose={() => setPanel(null)}
                />
            )}
            {panel === 'selection' && (
                <SelectionPanel
                    mediations={mediations}
                    availableYears={yearsInData}
                    years={state.years}
                    excluded={state.excludedMediations}
                    onYears={(years) => patch({ years })}
                    onExcluded={(excludedMediations) => patch({ excludedMediations })}
                    onClose={() => setPanel(null)}
                />
            )}
            {panel === 'notes' && <NotesPanel notes={state.notes} onChange={(notes) => patch({ notes })} onClose={() => setPanel(null)} />}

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
                confirmBoxState={askLeave}
                question='Quitter sans enregistrer ? Les modifications seront perdues.'
                affirmativeChoice={onBack}
                negativeChoice={() => setAskLeave(false)}
            />
        </div>,
        document.body
    );
}

export default BilanEditor;
