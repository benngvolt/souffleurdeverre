import { useCallback, useContext, useEffect, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faPenToSquare, faTrashCan } from '@fortawesome/free-solid-svg-icons';
import MediationForm from './MediationForm';
import ConfirmBox from '../ConfirmBox/ConfirmBox';
import { Context } from '../../utils/Context';
import { apiFetch } from '../../utils/api';

/* Résumé sous le nom : spectacles associés et nombre de destinations */
function details(mediation, projects) {
    const titles = (mediation.relatedProjects || [])
        .map((id) => (projects || []).find((project) => project._id === id)?.title)
        .filter(Boolean);
    const count = (mediation.workshopDestinations || []).length;

    return [mediation.workshopInfo, titles.join(', '), count ? `${count} destination${count > 1 ? 's' : ''}` : '']
        .filter(Boolean)
        .join(' · ');
}

/* Onglet « MÉDIATIONS » du back-office : liste des ateliers, ajout, modification, suppression.
   Les médiations ne sont pas publiques : elles sont chargées ici, avec l'authentification. */
function MediationsEditor() {
    const { projects } = useContext(Context);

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
                    : 'Les médiations n’ont pas pu être chargées.'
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
            <p className='editSection_content_mediations_title'>MÉDIATIONS</p>
            <button type='button' className='editSection_content_mediations_addButton' onClick={() => setEditing({ mediation: null })}>
                + AJOUTER UNE MÉDIATION
            </button>

            {errorMessage && (
                <p className='editSection_content_mediations_error' role='alert'>
                    {errorMessage} <button type='button' onClick={load}>Réessayer</button>
                </p>
            )}
            {mediations === null && !errorMessage && <p className='editSection_content_mediations_empty'>Chargement…</p>}
            {mediations && mediations.length === 0 && (
                <p className='editSection_content_mediations_empty'>Aucune médiation pour le moment.</p>
            )}

            <ul className='editSection_content_mediations_mediationsList'>
                {(mediations || []).map((mediation) => (
                    <li key={mediation._id} className='editSection_content_mediations_mediationsList_item'>
                        <div className='editSection_content_mediations_mediationsList_item_info'>
                            <p className='editSection_content_mediations_mediationsList_item_name'>{mediation.workshopName}</p>
                            <p className='editSection_content_mediations_mediationsList_item_details'>{details(mediation, projects)}</p>
                        </div>
                        <div className='editSection_content_mediations_mediationsList_item_buttons'>
                            <button type='button' aria-label='Modifier cette médiation' onClick={() => setEditing({ mediation })}>
                                <FontAwesomeIcon icon={faPenToSquare} />
                            </button>
                            <button type='button' aria-label='Supprimer cette médiation' onClick={() => setToDelete(mediation)}>
                                <FontAwesomeIcon icon={faTrashCan} />
                            </button>
                        </div>
                    </li>
                ))}
            </ul>

            <ConfirmBox
                confirmBoxState={Boolean(toDelete)}
                question={toDelete ? `Supprimer la médiation « ${toDelete.workshopName} » ?` : ''}
                affirmativeChoice={confirmDelete}
                negativeChoice={() => setToDelete(null)}
            />
        </div>
    );
}

export default MediationsEditor;
