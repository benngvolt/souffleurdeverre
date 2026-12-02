import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '../../utils/api';
import { formatDateTime } from '../../utils/dossier/dossierExport';
import MultiDossierEditor from './MultiDossierEditor';
import NewFormatButtons from '../DossierGenerator/NewFormatButtons';
import { formatOf } from '../../utils/dossier/pageFormat';
import ConfirmBox from '../ConfirmBox/ConfirmBox';
import '../DossierGenerator/DossierGenerator.scss';
import '../BilanGenerator/BilanGenerator.scss';
import './MultiDossier.scss';

/* Dossiers artistiques MULTI-PROJETS : liste des dossiers enregistrés (nouveau, ouvrir, dupliquer, renommer, supprimer),
   puis éditeur. Le contenu des projets est relu à chaque ouverture. */
function MultiDossierGenerator() {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');
  const [renamingId, setRenamingId] = useState('');
  const [renameValue, setRenameValue] = useState('');
  const [toDelete, setToDelete] = useState(null);
  const [session, setSession] = useState(null); // { multi: dossier ouvert ou null, key }

  const load = useCallback(async () => {
    try {
      setItems(await apiFetch('/api/multidossiers', { auth: true }));
      setError('');
    } catch (requestError) {
      console.error(requestError);
      setItems([]);
      setError(requestError.status === 401 ? 'Votre session a expiré : reconnectez-vous.' : 'Impossible de charger les dossiers. Vérifiez votre connexion et réessayez.');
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

  const openEditor = (item, formatId) =>
    run(item ? item._id : 'new', async () => {
      const full = item ? await apiFetch(`/api/multidossiers/${item._id}`, { auth: true }) : null;
      setSession({ multi: full, formatId, key: `${full ? full._id : 'new'}-${Date.now()}` });
    });

  const duplicate = (item) =>
    run(item._id, async () => {
      await apiFetch(`/api/multidossiers/${item._id}/duplicate`, { method: 'POST', auth: true, json: {} });
      await load();
    });

  const rename = (item) =>
    run(item._id, async () => {
      await apiFetch(`/api/multidossiers/${item._id}`, { method: 'PATCH', auth: true, json: { name: renameValue } });
      setRenamingId('');
      await load();
    });

  const remove = () => {
    const item = toDelete;
    setToDelete(null);
    return run(item._id, async () => {
      await apiFetch(`/api/multidossiers/${item._id}`, { method: 'DELETE', auth: true });
      await load();
    });
  };

  return (
    <div className='multiDossierGenerator'>
      <p className='dossierGenerator_tuto'>
        Assemble plusieurs projets dans un seul dossier artistique : couverture « dossiers artistiques », sommaire, puis le dossier de chaque projet
        (sans biographies), la présentation de la compagnie et le contact une seule fois, à la fin. Chaque projet reprend ses données actuelles ou l’un
        des dossiers enregistrés dans « UN PROJET ».
      </p>

      {busyId === 'new' ? <p className='dossierGenerator_notice'>CHARGEMENT…</p> : <NewFormatButtons label='NOUVEAU DOSSIER MULTI-PROJETS' onNew={(formatId) => openEditor(null, formatId)} />}

      <div className='bilanDrafts'>
        {error && <p className='bilanDrafts_error' role='alert'>{error}</p>}
        {items === null && <p className='bilanDrafts_empty'>Chargement…</p>}
        {items && items.length === 0 && !error && <p className='bilanDrafts_empty'>Aucun dossier multi-projets enregistré pour le moment.</p>}

        <ul className='bilanDrafts_list'>
          {(items || []).map((item) => (
            <li key={item._id} className='bilanDrafts_item'>
              {renamingId === item._id ? (
                <form
                  className='bilanDrafts_rename'
                  onSubmit={(event) => {
                    event.preventDefault();
                    rename(item);
                  }}
                >
                  <input type='text' value={renameValue} maxLength={120} onChange={(event) => setRenameValue(event.target.value)} aria-label='Nouveau nom' autoFocus />
                  <button type='submit' disabled={!renameValue.trim() || busyId === item._id}>OK</button>
                  <button type='button' onClick={() => setRenamingId('')}>ANNULER</button>
                </form>
              ) : (
                <>
                  <div>
                    <p className='bilanDrafts_name'>{item.name}</p>
                    <p className='bilanDrafts_date'>
                      {formatOf(item.format).label} · {item.entries} projet{item.entries > 1 ? 's' : ''} · modifié le {formatDateTime(item.updatedAt)}
                    </p>
                  </div>
                  <div className='bilanDrafts_actions'>
                    <button type='button' onClick={() => openEditor(item)} disabled={busyId === item._id}>OUVRIR</button>
                    <button type='button' onClick={() => duplicate(item)} disabled={busyId === item._id}>DUPLIQUER</button>
                    <button
                      type='button'
                      onClick={() => {
                        setRenamingId(item._id);
                        setRenameValue(item.name);
                      }}
                      disabled={busyId === item._id}
                    >
                      RENOMMER
                    </button>
                    <button type='button' onClick={() => setToDelete(item)} disabled={busyId === item._id}>SUPPRIMER</button>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      </div>

      {session && (
        <MultiDossierEditor
          key={session.key}
          multi={session.multi}
          formatId={session.formatId}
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

export default MultiDossierGenerator;
