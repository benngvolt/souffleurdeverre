import { useCallback, useEffect, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faChevronDown, faPenToSquare, faTrashCan } from '@fortawesome/free-solid-svg-icons';
import MediationForm from './MediationForm';
import ConfirmBox from '../ConfirmBox/ConfirmBox';
import { apiFetch } from '../../utils/api';
import { CATEGORIES, categoryLabel, yearsOfDates } from '../../utils/mediations';

/* Résumé sous le nom : information supplémentaire et nombre de destinations (de l'année, quand la liste est classée par année) */
function details(mediation, year) {
    const destinations = mediation.workshopDestinations || [];
    const count = year ? destinations.filter((destination) => yearsOfDates(destination.dates).includes(year)).length : destinations.length;

    return [mediation.workshopInfo, count ? `${count} destination${count > 1 ? 's' : ''}${year ? ` en ${year}` : ''}` : '']
        .filter(Boolean)
        .join(' · ');
}

const compareFiches = (a, b) =>
    a.workshopName.localeCompare(b.workshopName, 'fr') || (a.workshopInfo || '').localeCompare(b.workshopInfo || '', 'fr');

/* Classement : année (la plus récente d'abord), puis rubrique. Une fiche dont les dates s'étendent sur plusieurs années
   figure sous chacune d'elles ; les fiches sans date sont rangées à part, en dernier. */
function classify(mediations) {
    const byYear = new Map();

    mediations.forEach((mediation) => {
        const category = CATEGORIES.includes(mediation.category) ? mediation.category : '';
        const years = [...new Set((mediation.workshopDestinations || []).flatMap((destination) => yearsOfDates(destination.dates)))];

        (years.length ? years : [null]).forEach((year) => {
            if (!byYear.has(year)) byYear.set(year, new Map());
            const categories = byYear.get(year);
            if (!categories.has(category)) categories.set(category, []);
            categories.get(category).push(mediation);
        });
    });

    return [...byYear.keys()]
        .sort((a, b) => (a === null) - (b === null) || b - a)
        .map((year) => {
            const categories = byYear.get(year);
            return {
                year,
                key: year === null ? 'none' : String(year),
                count: [...categories.values()].reduce((total, items) => total + items.length, 0),
                categories: [...CATEGORIES, '']
                    .filter((category) => categories.has(category))
                    .map((category) => ({ category, items: categories.get(category).sort(compareFiches) })),
            };
        });
}

/* Onglet « ATELIERS & MÉDIATIONS » du back-office : liste classée par année puis par rubrique (années repliables), ajout, modification, suppression.
   Les médiations ne sont pas publiques : elles sont chargées ici, avec l'authentification. */
function MediationsEditor() {
    const [mediations, setMediations] = useState(null);
    const [errorMessage, setErrorMessage] = useState('');
    const [editing, setEditing] = useState(null); // { mediation: null (ajout) ou médiation } | null
    const [toDelete, setToDelete] = useState(null);
    // années dépliées : tant qu'on n'a rien changé, seule la plus récente l'est
    const [openYears, setOpenYears] = useState(null);

    const load = useCallback(async () => {
        try {
            const data = await apiFetch('/api/mediations', { auth: true });
            setMediations(data || []);
            setErrorMessage('');
        } catch (error) {
            console.error(error);
            setErrorMessage(
                error.status === 401
                    ? 'Votre session a expiré : reconnectez-vous.'
                    : 'Les ateliers et médiations n’ont pas pu être chargés.'
            );
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    async function confirmDelete() {
        const target = toDelete;
        try {
            await apiFetch(`/api/mediations/${target._id}`, { method: 'DELETE', auth: true });
            await load();
        } catch (error) {
            console.error(error);
            setErrorMessage(error.payload?.error || 'La suppression a échoué.');
        }
    }

    const years = classify(mediations || []);
    const isOpen = (key) => (openYears ? openYears.has(key) : key === (years[0] && years[0].key));
    const toggleYear = (key) => {
        const next = new Set(openYears || (years[0] ? [years[0].key] : []));
        if (next.has(key)) next.delete(key);
        else next.add(key);
        setOpenYears(next);
    };

    if (editing) {
        return (
            <div className='editSection_content_mediations'>
                <MediationForm
                    key={editing.mediation?._id || 'add-mediation'}
                    mediation={editing.mediation}
                    onClose={() => setEditing(null)}
                    onSaved={() => {
                        setEditing(null);
                        load();
                    }}
                />
            </div>
        );
    }

    return (
        <div className='editSection_content_mediations'>
            <p className='editSection_content_mediations_title'>ATELIERS & MÉDIATIONS</p>
            <button type='button' className='editSection_content_mediations_addButton' onClick={() => setEditing({ mediation: null })}>
                + AJOUTER UN ATELIER OU UNE MÉDIATION
            </button>

            {errorMessage && (
                <p className='editSection_content_mediations_error' role='alert'>
                    {errorMessage} <button type='button' onClick={load}>Réessayer</button>
                </p>
            )}
            {mediations === null && !errorMessage && <p className='editSection_content_mediations_empty'>Chargement…</p>}
            {mediations && mediations.length === 0 && (
                <p className='editSection_content_mediations_empty'>Aucun atelier ni médiation pour le moment.</p>
            )}

            {years.length > 0 && (
                <div className='editSection_content_mediations_yearTools'>
                    <button type='button' onClick={() => setOpenYears(new Set(years.map((section) => section.key)))}>Tout déplier</button>
                    <button type='button' onClick={() => setOpenYears(new Set())}>Tout replier</button>
                </div>
            )}

            {years.map((section) => {
                const open = isOpen(section.key);
                const bodyId = `mediations-year-${section.key}`;

                return (
                    <section key={section.key} className='editSection_content_mediations_year'>
                        <button
                            type='button'
                            className='editSection_content_mediations_yearButton'
                            aria-expanded={open}
                            aria-controls={bodyId}
                            onClick={() => toggleYear(section.key)}
                        >
                            <span className='editSection_content_mediations_yearTitle'>{section.year === null ? 'Sans date' : section.year}</span>
                            <span className='editSection_content_mediations_yearCount'>
                                {section.count} fiche{section.count > 1 ? 's' : ''}
                            </span>
                            <FontAwesomeIcon icon={faChevronDown} className={`editSection_content_mediations_yearIcon ${open ? 'editSection_content_mediations_yearIcon--open' : ''}`} />
                        </button>

                        {open && (
                            <div id={bodyId} className='editSection_content_mediations_yearBody'>
                                {section.categories.map(({ category, items }) => (
                                    <div key={category || 'none'}>
                                        <h4 className='editSection_content_mediations_categoryTitle'>
                                            {category ? categoryLabel(category) : '⚠ Rubrique à choisir'} <span>({items.length})</span>
                                        </h4>
                                        <ul className='editSection_content_mediations_mediationsList'>
                                            {items.map((mediation) => (
                                                <li key={mediation._id} className='editSection_content_mediations_mediationsList_item'>
                                                    <div className='editSection_content_mediations_mediationsList_item_info'>
                                                        <p className='editSection_content_mediations_mediationsList_item_name'>{mediation.workshopName}</p>
                                                        <p className='editSection_content_mediations_mediationsList_item_details'>{details(mediation, section.year)}</p>
                                                    </div>
                                                    <div className='editSection_content_mediations_mediationsList_item_buttons'>
                                                        <button type='button' aria-label={`Modifier : ${mediation.workshopName}`} onClick={() => setEditing({ mediation })}>
                                                            <FontAwesomeIcon icon={faPenToSquare} />
                                                        </button>
                                                        <button type='button' aria-label={`Supprimer : ${mediation.workshopName}`} onClick={() => setToDelete(mediation)}>
                                                            <FontAwesomeIcon icon={faTrashCan} />
                                                        </button>
                                                    </div>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>
                );
            })}

            <ConfirmBox
                confirmBoxState={Boolean(toDelete)}
                question={toDelete ? `Supprimer « ${toDelete.workshopName} » ? Cette fiche disparaît de toutes les années.` : ''}
                affirmativeChoice={confirmDelete}
                negativeChoice={() => setToDelete(null)}
            />
        </div>
    );
}

export default MediationsEditor;
