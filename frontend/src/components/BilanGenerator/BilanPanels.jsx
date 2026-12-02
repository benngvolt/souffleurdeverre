import { createPortal } from 'react-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowDown, faArrowUp, faPlus, faTrashCan } from '@fortawesome/free-solid-svg-icons';
import TrixField from '../TrixField/TrixField';
import { CATEGORIES, categoryLabel, formatYears, mediationYears } from '../../utils/mediations';
import { bilanTitle } from '../../utils/bilan/bilanData';

/* Panneaux de réglage du bilan : couverture, période et fiches retenues, textes complémentaires. */

export function PanelShell({ title, label, hint, onClose, children }) {
    return createPortal(
        <aside className='dossierPanel dossierPanel--simple' aria-label={label}>
            <div className='dossierPanel_header'>
                <p className='dossierPanel_title'>{title}</p>
                <button type='button' className='dossierPanel_done' onClick={onClose}>
                    TERMINÉ
                </button>
            </div>
            {hint && <p className='dossierPanel_hint'>{hint}</p>}
            {children}
        </aside>,
        document.body
    );
}

export function Field({ id, label, value, onChange, max = 200, multiline = false, type = 'text', ...props }) {
    return (
        <>
            <label className='dossierPanel_label' htmlFor={id}>{label}</label>
            {multiline ? (
                <textarea id={id} className='dossierPanel_input dossierPanel_textarea' rows={4} value={value} maxLength={max} onChange={(event) => onChange(event.target.value)} />
            ) : (
                <input id={id} className='dossierPanel_input' type={type} value={value} maxLength={type === 'text' ? max : undefined} onChange={(event) => onChange(event.target.value)} {...props} />
            )}
        </>
    );
}

/* ----------------------------------
   Couverture
---------------------------------- */

export function CoverPanel({ cover, years, firstPage, logos, onChange, onFirstPage, onClose }) {
    const set = (patch) => onChange({ ...cover, ...patch });
    const toggleLogo = (id) => set({ logos: cover.logos.includes(id) ? cover.logos.filter((current) => current !== id) : [...cover.logos, id] });

    return (
        <PanelShell title='COUVERTURE' label='Édition de la couverture' hint='Les années cochées (bouton « ANNÉES ET FICHES ») s’ajoutent automatiquement au titre. Les logos s’affichent dans l’ordre où vous les cochez.' onClose={onClose}>
            <Field id='bilan-title' label='Titre (les années s’y ajoutent)' value={cover.title} onChange={(title) => set({ title })} />
            <p className='bilanPanel_preview'>Titre affiché : <strong>{bilanTitle(cover.title, years) || '—'}</strong></p>
            <Field id='bilan-subtitle' label='Sous-titre' value={cover.subtitle} onChange={(subtitle) => set({ subtitle })} />
            <Field id='bilan-note' label='Mention (conventionnement)' value={cover.note} max={2000} multiline onChange={(note) => set({ note })} />
            <Field
                id='bilan-first-page'
                label='Numéro de la première page après la couverture'
                type='number'
                min={1}
                max={999}
                value={firstPage}
                onChange={onFirstPage}
            />

            <p className='dossierPanel_label'>Logos ({cover.logos.length})</p>
            {logos.length === 0 && <p className='dossierPanel_hint'>Aucun logo n’est enregistré sur le site (onglet LOGOS).</p>}
            <ul className='bilanPanel_logos'>
                {logos.map((logo) => (
                    <li key={logo._id}>
                        <label>
                            <input type='checkbox' checked={cover.logos.includes(logo._id)} onChange={() => toggleLogo(logo._id)} />
                            <img src={logo.imageUrl} alt='' />
                            <span>{logo.name}</span>
                            {cover.logos.includes(logo._id) && <strong>{cover.logos.indexOf(logo._id) + 1}</strong>}
                        </label>
                    </li>
                ))}
            </ul>
        </PanelShell>
    );
}

/* ----------------------------------
   Années et fiches retenues
---------------------------------- */

export function SelectionPanel({ mediations, availableYears, years, excluded, onYears, onExcluded, onClose }) {
    const isExcluded = (id) => excluded.includes(id);
    const toggle = (id) => onExcluded(isExcluded(id) ? excluded.filter((current) => current !== id) : [...excluded, id]);
    const toggleYear = (year) => onYears(years.includes(year) ? years.filter((current) => current !== year) : [...years, year].sort((a, b) => a - b));
    const countFor = (year) => mediations.filter((mediation) => mediationYears(mediation).includes(year)).length;

    const byCategory = [...CATEGORIES, ''].map((category) => ({
        category,
        items: mediations
            .filter((mediation) => (CATEGORIES.includes(mediation.category) ? mediation.category : '') === category)
            .sort((a, b) => a.workshopName.localeCompare(b.workshopName, 'fr') || (a.workshopInfo || '').localeCompare(b.workshopInfo || '', 'fr')),
    }));

    return (
        <PanelShell
            title='ANNÉES ET FICHES'
            label='Années et fiches du bilan'
            hint='Seules les destinations ayant au moins une date dans les années cochées sont reprises, et ces années s’inscrivent dans le titre. Les fiches se modifient dans l’onglet ATELIERS & MÉDIATIONS : le bilan est toujours à jour.'
            onClose={onClose}
        >
            <p className='dossierPanel_label'>Années{years.length > 0 ? ` : ${formatYears(years)}` : ''}</p>
            {availableYears.length === 0 && <p className='dossierPanel_hint'>Aucune date n’est encore saisie dans les ateliers et médiations.</p>}
            <ul className='bilanPanel_years'>
                {availableYears.map((year) => (
                    <li key={year}>
                        <label>
                            <input type='checkbox' checked={years.includes(year)} onChange={() => toggleYear(year)} />
                            <span>{year}</span>
                            <em>{countFor(year)} fiche{countFor(year) > 1 ? 's' : ''}</em>
                        </label>
                    </li>
                ))}
            </ul>
            <div className='bilanPanel_bulk'>
                <button type='button' className='bilanPanel_link' onClick={() => onYears([...availableYears])}>Toutes les années</button>
                <button type='button' className='bilanPanel_link' onClick={() => onYears([])}>Aucune</button>
            </div>
            {years.length === 0 && availableYears.length > 0 && (
                <p className='dossierPanel_hint'>Aucune année cochée : toutes les années sont reprises, et le titre n’en mentionne aucune.</p>
            )}

            <p className='dossierPanel_label'>Fiches reprises ({mediations.length - mediations.filter((mediation) => isExcluded(mediation._id)).length}/{mediations.length})</p>
            <div className='bilanPanel_bulk'>
                <button type='button' className='bilanPanel_link' onClick={() => onExcluded([])}>Tout cocher</button>
                <button type='button' className='bilanPanel_link' onClick={() => onExcluded(mediations.map((mediation) => mediation._id))}>Tout décocher</button>
            </div>

            {mediations.length === 0 && <p className='dossierPanel_hint'>Aucun atelier ni médiation : ajoutez-en dans l’onglet ATELIERS & MÉDIATIONS.</p>}
            {byCategory
                .filter(({ items }) => items.length > 0)
                .map(({ category, items }) => (
                    <div key={category || 'none'} className='bilanPanel_category'>
                        <p className='bilanPanel_categoryTitle'>{category ? categoryLabel(category) : 'Sans rubrique'}</p>
                        {!category && <p className='dossierPanel_hint'>Choisissez leur rubrique dans l’onglet ATELIERS & MÉDIATIONS.</p>}
                        <ul className='bilanPanel_fiches'>
                            {items.map((mediation) => (
                                <li key={mediation._id}>
                                    <label>
                                        <input type='checkbox' checked={!isExcluded(mediation._id)} onChange={() => toggle(mediation._id)} />
                                        <span>
                                            {mediation.workshopName}
                                            {mediation.workshopInfo ? <em> — {mediation.workshopInfo}</em> : null}
                                        </span>
                                    </label>
                                </li>
                            ))}
                        </ul>
                    </div>
                ))}
        </PanelShell>
    );
}

/* ----------------------------------
   Parties du bilan, projets et types de résidence
---------------------------------- */

const PART_LABELS = [
    ['summary', 'Sommaire'],
    ['shows', 'Création / diffusion des spectacles'],
    ['readings', 'Lectures théâtralisées'],
    ['residencies', 'Résidences'],
    ['mediation', 'Médiation et transmission'],
];

export function PartsPanel({ projects, hiddenParts, excludedProjects, residencyTypes, excludedResidencyTypes, onChange, onClose }) {
    const flip = (list, value) => (list.includes(value) ? list.filter((current) => current !== value) : [...list, value]);
    const sortedProjects = [...projects].sort((a, b) => a.title.localeCompare(b.title, 'fr'));

    return (
        <PanelShell
            title='PARTIES ET PROJETS'
            label='Parties du bilan, projets et résidences'
            hint='Les spectacles, lectures et résidences sont pris dans les dates des projets (comme le calendrier du site), pour les années cochées dans « ANNÉES ET FICHES ». Les projets à l’état « lecture » forment les lectures théâtralisées.'
            onClose={onClose}
        >
            <p className='dossierPanel_label'>Parties du bilan</p>
            <ul className='bilanPanel_fiches'>
                {PART_LABELS.map(([part, label]) => (
                    <li key={part}>
                        <label>
                            <input type='checkbox' checked={!hiddenParts.includes(part)} onChange={() => onChange({ hiddenParts: flip(hiddenParts, part) })} />
                            <span>{label}</span>
                        </label>
                    </li>
                ))}
            </ul>

            <p className='dossierPanel_label'>Types de résidence repris</p>
            <ul className='bilanPanel_fiches'>
                {residencyTypes.map((type) => (
                    <li key={type}>
                        <label>
                            <input type='checkbox' checked={!excludedResidencyTypes.includes(type)} onChange={() => onChange({ excludedResidencyTypes: flip(excludedResidencyTypes, type) })} />
                            <span>{type}</span>
                        </label>
                    </li>
                ))}
            </ul>

            <p className='dossierPanel_label'>Projets repris ({projects.length - projects.filter((project) => excludedProjects.includes(project._id)).length}/{projects.length})</p>
            <div className='bilanPanel_bulk'>
                <button type='button' className='bilanPanel_link' onClick={() => onChange({ excludedProjects: [] })}>Tout cocher</button>
                <button type='button' className='bilanPanel_link' onClick={() => onChange({ excludedProjects: projects.map((project) => project._id) })}>Tout décocher</button>
            </div>
            <ul className='bilanPanel_fiches'>
                {sortedProjects.map((project) => (
                    <li key={project._id}>
                        <label>
                            <input type='checkbox' checked={!excludedProjects.includes(project._id)} onChange={() => onChange({ excludedProjects: flip(excludedProjects, project._id) })} />
                            <span>
                                {project.title}
                                <em> — {project.projectState === '*non visible*' ? 'non publié' : project.projectState}</em>
                            </span>
                        </label>
                    </li>
                ))}
            </ul>
        </PanelShell>
    );
}

/* ----------------------------------
   Textes complémentaires (en fin de document)
---------------------------------- */

export function NotesPanel({ notes, onChange, onClose }) {
    const replace = (index, patch) => onChange(notes.map((note, i) => (i === index ? { ...note, ...patch } : note)));
    const move = (index, delta) => {
        const target = index + delta;
        if (target < 0 || target >= notes.length) return;
        const copy = [...notes];
        [copy[index], copy[target]] = [copy[target], copy[index]];
        onChange(copy);
    };

    return (
        <PanelShell
            title='TEXTES COMPLÉMENTAIRES'
            label='Textes complémentaires du bilan'
            hint='Titre et texte affichés à la suite des rubriques (par exemple la présentation d’un partenariat).'
            onClose={onClose}
        >
            {notes.map((note, index) => (
                <div key={note.id} className='bilanPanel_note'>
                    <div className='bilanPanel_noteTools'>
                        <span>Texte {index + 1}</span>
                        <button type='button' onClick={() => move(index, -1)} disabled={index === 0} aria-label={`Monter le texte ${index + 1}`}>
                            <FontAwesomeIcon icon={faArrowUp} />
                        </button>
                        <button type='button' onClick={() => move(index, 1)} disabled={index === notes.length - 1} aria-label={`Descendre le texte ${index + 1}`}>
                            <FontAwesomeIcon icon={faArrowDown} />
                        </button>
                        <button type='button' onClick={() => onChange(notes.filter((_, i) => i !== index))} aria-label={`Supprimer le texte ${index + 1}`}>
                            <FontAwesomeIcon icon={faTrashCan} />
                        </button>
                    </div>
                    <Field id={`bilan-note-title-${note.id}`} label='Titre' value={note.title} onChange={(title) => replace(index, { title })} />
                    <label className='dossierPanel_label' htmlFor={`bilan-note-text-${note.id}`}>Texte</label>
                    <TrixField id={`bilan-note-text-${note.id}`} value={note.html} className='dossierPanel_editor bilanPanel_editor' onChange={(html) => replace(index, { html })} />
                </div>
            ))}
            <button
                type='button'
                className='bilanPanel_add'
                onClick={() => onChange([...notes, { id: `note-${Date.now().toString(36)}-${notes.length}`, title: '', html: '' }])}
            >
                <FontAwesomeIcon icon={faPlus} /> AJOUTER UN TEXTE
            </button>
        </PanelShell>
    );
}
