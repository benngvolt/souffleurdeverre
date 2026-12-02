import { useCallback, useEffect, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faPenToSquare, faTrashCan } from '@fortawesome/free-solid-svg-icons';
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

/* Classement : rubrique, puis année (la plus récente d'abord). Une fiche dont les dates s'étendent sur plusieurs années
   figure sous chacune d'elles ; les fiches sans date sont rangées à part. */
function classify(mediations) {
    return [...CATEGORIES, ''].map((category) => {
        const items = mediations.filter((mediation) => (CATEGORIES.includes(mediation.category) ? mediation.category : '') === category);
        const byYear = new Map();

        items.forEach((mediation) => {
            const years = [...new Set((mediation.workshopDestinations || []).flatMap((destination) => yearsOfDates(destination.dates)))];
            (years.length ? years : [null]).forEach((year) => {
                if (!byYear.has(year)) byYear.set(year, []);
                byYear.get(year).push(mediation);
            });
        });

        const years = [...byYear.keys()].sort((a, b) => (a === null) - (b === null) || b - a);
        return {
            category,
            count: items.length,
            years: years.map((year) => ({
                year,
                items: byYear.get(year).sort((a, b) => a.workshopName.localeCompare(b.workshopName, 'fr') || (a.workshopInfo || '').localeCompare(b.workshopInfo || '', 'fr')),
            })),
        };
    }).filter((section) => section.count > 0);
}

/* Onglet « ATELIERS & MÉDIATIONS » du back-office : liste classée par rubrique puis par année, ajout, modification, suppression.
   Les médiations ne sont pas publiques : elles sont chargées ici, avec l'authentification. */
function MediationsEditor() {
    const [mediations, setMediations] = useState(null);
    const [errorMessage, setErrorMessage] = useState('');
    const [editing, setEditing] = useState(null); // { mediation: null (ajout) ou médiation } | null
    const [toDelete, setToDelete] = useState(null);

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

            {classify(mediations || []).map((section) => (
                <section key={section.category || 'none'} className='editSection_content_mediations_category'>
                    <h3 className='editSection_content_mediations_categoryTitle'>
                        {section.category ? categoryLabel(section.category) : '⚠ Rubrique à choisir'} <span>({section.count})</span>
                    </h3>
                    {section.years.map(({ year, items }) => (
                        <div key={year === null ? 'none' : year}>
                            <h4 className='editSection_content_mediations_yearTitle'>{year === null ? 'Sans date' : year}</h4>
                            <ul className='editSection_content_mediations_mediationsList'>
                                {items.map((mediation) => (
                                    <li key={mediation._id} className='editSection_content_mediations_mediationsList_item'>
                                        <div className='editSection_content_mediations_mediationsList_item_info'>
                                            <p className='editSection_content_mediations_mediationsList_item_name'>{mediation.workshopName}</p>
                                            <p className='editSection_content_mediations_mediationsList_item_details'>{details(mediation, year)}</p>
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
                </section>
            ))}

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
