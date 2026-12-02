import { useCallback, useContext, useEffect, useState } from 'react';
import { Context } from '../../utils/Context';
import { apiFetch } from '../../utils/api';
import { formatDateTime } from '../../utils/dossier/dossierExport';
import BilanEditor from './BilanEditor';
import NewFormatButtons from '../DossierGenerator/NewFormatButtons';
import { formatOf } from '../../utils/dossier/pageFormat';
import ConfirmBox from '../ConfirmBox/ConfirmBox';
import '../DossierGenerator/DossierGenerator.scss';
import './BilanGenerator.scss';

/* Onglet « GÉNÉRATEUR DE BILAN ARTISTIQUE » du back-office : liste des bilans enregistrés (nouveau, ouvrir,
   dupliquer, renommer, supprimer), puis éditeur. Les médiations sont relues à chaque ouverture. */
function BilanGenerator() {
    const { logos } = useContext(Context);

    const [bilans, setBilans] = useState(null);
    const [error, setError] = useState('');
    const [busyId, setBusyId] = useState('');
    const [renamingId, setRenamingId] = useState('');
    const [renameValue, setRenameValue] = useState('');
    const [toDelete, setToDelete] = useState(null);
    const [session, setSession] = useState(null); // { bilan: bilan ouvert ou null, mediations, key }

    const load = useCallback(async () => {
        try {
            setBilans(await apiFetch('/api/bilans', { auth: true }));
            setError('');
        } catch (requestError) {
            console.error(requestError);
            setBilans([]);
            setError(requestError.status === 401 ? 'Votre session a expiré : reconnectez-vous.' : 'Impossible de charger les bilans. Vérifiez votre connexion et réessayez.');
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    async function run(id, action) {
        setBusyId(id);
        setError('');
        try {
            await action();
        } catch (requestError) {
            console.error(requestError);
            setError(requestError.payload?.error || 'L’opération a échoué. Réessayez.');
        } finally {
            setBusyId('');
        }
    }

    // Ouvre l'éditeur : le bilan (s'il existe) et les médiations les plus récentes
    const openEditor = (bilan, formatId) =>
        run(bilan ? bilan._id : 'new', async () => {
            const [full, mediations] = await Promise.all([
                bilan ? apiFetch(`/api/bilans/${bilan._id}`, { auth: true }) : null,
                apiFetch('/api/mediations', { auth: true }),
            ]);
            setSession({ bilan: full, formatId, mediations: mediations || [], key: `${full ? full._id : 'new'}-${Date.now()}` });
        });

    const duplicate = (bilan) =>
        run(bilan._id, async () => {
            await apiFetch(`/api/bilans/${bilan._id}/duplicate`, { method: 'POST', auth: true, json: {} });
            await load();
        });

    const rename = (bilan) =>
        run(bilan._id, async () => {
            await apiFetch(`/api/bilans/${bilan._id}`, { method: 'PATCH', auth: true, json: { name: renameValue } });
            setRenamingId('');
            await load();
        });

    const remove = () => {
        const bilan = toDelete;
        setToDelete(null);
        return run(bilan._id, async () => {
            await apiFetch(`/api/bilans/${bilan._id}`, { method: 'DELETE', auth: true });
            await load();
        });
    };

    return (
        <div className='dossierGenerator'>
            <p className='dossierGenerator_title'>GÉNÉRATEUR DE BILAN ARTISTIQUE</p>

            <p className='dossierGenerator_tuto'>
                Génère le bilan d’activité de la compagnie (partie « Médiation et transmission ») à partir des fiches de l’onglet ATELIERS & MÉDIATIONS :
                rubriques, ateliers, dates, établissements et descriptions sont repris et mis en page selon la charte de la compagnie.
                Vous choisissez les années du bilan (elles s’inscrivent dans son titre). Plusieurs bilans peuvent être enregistrés (par année, par financeur...), puis exportés en PDF.
            </p>

            {busyId === 'new' ? <p className='dossierGenerator_notice'>CHARGEMENT…</p> : <NewFormatButtons label='NOUVEAU BILAN' onNew={(formatId) => openEditor(null, formatId)} />}

            <div className='bilanDrafts'>
                {error && <p className='bilanDrafts_error' role='alert'>{error}</p>}
                {bilans === null && <p className='bilanDrafts_empty'>Chargement…</p>}
                {bilans && bilans.length === 0 && !error && <p className='bilanDrafts_empty'>Aucun bilan enregistré pour le moment.</p>}

                <ul className='bilanDrafts_list'>
                    {(bilans || []).map((bilan) => (
                        <li key={bilan._id} className='bilanDrafts_item'>
                            {renamingId === bilan._id ? (
                                <form
                                    className='bilanDrafts_rename'
                                    onSubmit={(event) => {
                                        event.preventDefault();
                                        rename(bilan);
                                    }}
                                >
                                    <input type='text' value={renameValue} maxLength={120} onChange={(event) => setRenameValue(event.target.value)} aria-label='Nouveau nom' autoFocus />
                                    <button type='submit' disabled={!renameValue.trim() || busyId === bilan._id}>OK</button>
                                    <button type='button' onClick={() => setRenamingId('')}>ANNULER</button>
                                </form>
                            ) : (
                                <>
                                    <div>
                                        <p className='bilanDrafts_name'>{bilan.name}</p>
                                        <p className='bilanDrafts_date'>{formatOf(bilan.format).label} · modifié le {formatDateTime(bilan.updatedAt)}</p>
                                    </div>
                                    <div className='bilanDrafts_actions'>
                                        <button type='button' onClick={() => openEditor(bilan)} disabled={busyId === bilan._id}>OUVRIR</button>
                                        <button type='button' onClick={() => duplicate(bilan)} disabled={busyId === bilan._id}>DUPLIQUER</button>
                                        <button
                                            type='button'
                                            onClick={() => {
                                                setRenamingId(bilan._id);
                                                setRenameValue(bilan.name);
                                            }}
                                            disabled={busyId === bilan._id}
                                        >
                                            RENOMMER
                                        </button>
                                        <button type='button' onClick={() => setToDelete(bilan)} disabled={busyId === bilan._id}>SUPPRIMER</button>
                                    </div>
                                </>
                            )}
                        </li>
                    ))}
                </ul>
            </div>

            {session && (
                <BilanEditor
                    key={session.key}
                    bilan={session.bilan}
                    formatId={session.formatId}
                    mediations={session.mediations}
                    logos={logos}
                    onBack={() => {
                        setSession(null);
                        load();
                    }}
                />
            )}

            <ConfirmBox
                confirmBoxState={Boolean(toDelete)}
                question={toDelete ? `Supprimer « ${toDelete.name} » ? Cette action est définitive.` : ''}
                affirmativeChoice={remove}
                negativeChoice={() => setToDelete(null)}
            />
        </div>
    );
}

export default BilanGenerator;
