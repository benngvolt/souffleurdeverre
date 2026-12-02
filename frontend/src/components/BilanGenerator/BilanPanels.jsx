import { createPortal } from 'react-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowDown, faArrowUp, faPlus, faTrashCan } from '@fortawesome/free-solid-svg-icons';
import TrixField from '../TrixField/TrixField';
import { formatYears } from '../../utils/mediations';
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
        <PanelShell title='COUVERTURE' label='Édition de la couverture' hint='Les années cochées (bouton « ANNÉES ») s’ajoutent automatiquement au titre. Les logos s’affichent dans l’ordre où vous les cochez.' onClose={onClose}>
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
   Années du bilan
---------------------------------- */

export function YearsPanel({ availableYears, years, onYears, onClose }) {
    const toggleYear = (year) => onYears(years.includes(year) ? years.filter((current) => current !== year) : [...years, year].sort((a, b) => a - b));

    return (
        <PanelShell
            title='ANNÉES'
            label='Années du bilan'
            hint='Cochez la ou les années du bilan : tout ce qui a une date dans ces années s’affiche automatiquement (spectacles, lectures, résidences et ateliers ou médiations), et les années s’inscrivent dans le titre.'
            onClose={onClose}
        >
            <p className='dossierPanel_label'>Années{years.length > 0 ? ` : ${formatYears(years)}` : ''}</p>
            {availableYears.length === 0 && <p className='dossierPanel_hint'>Aucune date n’est encore saisie dans les projets ni dans les ateliers et médiations.</p>}
            <ul className='bilanPanel_years'>
                {availableYears.map((year) => (
                    <li key={year}>
                        <label>
                            <input type='checkbox' checked={years.includes(year)} onChange={() => toggleYear(year)} />
                            <span>{year}</span>
                        </label>
                    </li>
                ))}
            </ul>
            <div className='bilanPanel_bulk'>
                <button type='button' className='bilanPanel_link' onClick={() => onYears([...availableYears])}>Toutes les années</button>
                <button type='button' className='bilanPanel_link' onClick={() => onYears([])}>Aucune</button>
            </div>
            {years.length === 0 && availableYears.length > 0 && <p className='dossierPanel_hint'>Aucune année cochée : rien n’est repris.</p>}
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
