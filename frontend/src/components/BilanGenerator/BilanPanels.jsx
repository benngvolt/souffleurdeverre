import { createPortal } from 'react-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowDown, faArrowUp, faPlus, faTrashCan } from '@fortawesome/free-solid-svg-icons';
import TrixField from '../TrixField/TrixField';
import { CATEGORIES, categoryLabel } from '../../utils/mediations';

/* Panneaux de réglage du bilan : couverture, période et fiches retenues, textes complémentaires. */

function PanelShell({ title, label, hint, onClose, children }) {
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

function Field({ id, label, value, onChange, max = 200, multiline = false, type = 'text', ...props }) {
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

export function CoverPanel({ cover, firstPage, logos, onChange, onFirstPage, onClose }) {
    const set = (patch) => onChange({ ...cover, ...patch });
    const toggleLogo = (id) => set({ logos: cover.logos.includes(id) ? cover.logos.filter((current) => current !== id) : [...cover.logos, id] });

    return (
        <PanelShell title='COUVERTURE' label='Édition de la couverture' hint='Les logos s’affichent dans l’ordre où vous les cochez.' onClose={onClose}>
            <Field id='bilan-title' label='Titre' value={cover.title} onChange={(title) => set({ title })} />
            <Field id='bilan-subtitle' label='Sous-titre' value={cover.subtitle} onChange={(subtitle) => set({ subtitle })} />
            <Field id='bilan-period' label='Années couvertes' value={cover.period} onChange={(period) => set({ period })} placeholder='Ex. 2022 / 2023 / 2024 / 2025' />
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
   Période et fiches retenues
---------------------------------- */

export function SelectionPanel({ mediations, periodStart, periodEnd, excluded, onPeriod, onExcluded, onClose }) {
    const isExcluded = (id) => excluded.includes(id);
    const toggle = (id) => onExcluded(isExcluded(id) ? excluded.filter((current) => current !== id) : [...excluded, id]);

    const byCategory = [...CATEGORIES, ''].map((category) => ({
        category,
        items: mediations
            .filter((mediation) => (CATEGORIES.includes(mediation.category) ? mediation.category : '') === category)
            .sort((a, b) => a.workshopName.localeCompare(b.workshopName, 'fr') || (a.workshopInfo || '').localeCompare(b.workshopInfo || '', 'fr')),
    }));

    return (
        <PanelShell
            title='PÉRIODE ET FICHES'
            label='Période et fiches du bilan'
            hint='Avec une période, seules les destinations ayant au moins une date dans cette période sont reprises. Les fiches se modifient dans l’onglet MÉDIATIONS : le bilan est toujours à jour.'
            onClose={onClose}
        >
            <Field id='bilan-from' label='Du' type='date' value={periodStart} onChange={(value) => onPeriod({ periodStart: value, periodEnd })} />
            <Field id='bilan-to' label='Au' type='date' value={periodEnd} onChange={(value) => onPeriod({ periodStart, periodEnd: value })} />
            {(periodStart || periodEnd) && (
                <button type='button' className='bilanPanel_link' onClick={() => onPeriod({ periodStart: '', periodEnd: '' })}>
                    Retirer la période
                </button>
            )}

            <p className='dossierPanel_label'>Fiches reprises ({mediations.length - mediations.filter((mediation) => isExcluded(mediation._id)).length}/{mediations.length})</p>
            <div className='bilanPanel_bulk'>
                <button type='button' className='bilanPanel_link' onClick={() => onExcluded([])}>Tout cocher</button>
                <button type='button' className='bilanPanel_link' onClick={() => onExcluded(mediations.map((mediation) => mediation._id))}>Tout décocher</button>
            </div>

            {mediations.length === 0 && <p className='dossierPanel_hint'>Aucune médiation : ajoutez-en dans l’onglet MÉDIATIONS.</p>}
            {byCategory
                .filter(({ items }) => items.length > 0)
                .map(({ category, items }) => (
                    <div key={category || 'none'} className='bilanPanel_category'>
                        <p className='bilanPanel_categoryTitle'>{category ? categoryLabel(category) : 'Sans rubrique'}</p>
                        {!category && <p className='dossierPanel_hint'>Choisissez leur rubrique dans l’onglet MÉDIATIONS.</p>}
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
