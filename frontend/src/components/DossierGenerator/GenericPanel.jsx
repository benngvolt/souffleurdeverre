import { createPortal } from 'react-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowDown, faArrowUp, faPlus, faRotateLeft, faTrashCan } from '@fortawesome/free-solid-svg-icons';
import { newGenericRow } from '../../utils/dossier/dossierState';

/* Panneau d'édition de la page « Infos et distribution » : titre, accroche et lignes
   (intitulé + texte). Les lignes se modifient, se déplacent, se suppriment et s'ajoutent. */
function GenericPanel({ generic, onChange, onReset, onClose }) {
  const { rows } = generic;

  const updateRow = (id, patch) => onChange({ rows: rows.map((row) => (row.id === id ? { ...row, ...patch } : row)) });
  const deleteRow = (id) => onChange({ rows: rows.filter((row) => row.id !== id) });
  const addRow = () => onChange({ rows: [...rows, newGenericRow()] });

  function moveRow(id, delta) {
    const from = rows.findIndex((row) => row.id === id);
    const to = from + delta;
    if (from < 0 || to < 0 || to >= rows.length) return;
    const copy = [...rows];
    const [row] = copy.splice(from, 1);
    copy.splice(to, 0, row);
    onChange({ rows: copy });
  }

  return createPortal(
    <aside className='dossierPanel' aria-label='Édition de la page Infos et distribution'>
      <div className='dossierPanel_header'>
        <p className='dossierPanel_title'>INFOS ET DISTRIBUTION</p>
        <button type='button' className='dossierPanel_done' onClick={onClose}>
          TERMINÉ
        </button>
      </div>

      <p className='dossierPanel_hint'>
        Ces modifications ne concernent que ce dossier : la fiche du projet n’est pas modifiée. Si la page déborde (bandeau rouge),
        supprimez des lignes ou raccourcissez les textes.
      </p>

      <label className='dossierPanel_label' htmlFor='generic-title'>Titre</label>
      <input
        id='generic-title'
        className='dossierPanel_input'
        type='text'
        value={generic.title}
        maxLength={200}
        onChange={(event) => onChange({ title: event.target.value })}
      />

      <label className='dossierPanel_label' htmlFor='generic-tagline'>Accroche (sous le titre)</label>
      <textarea
        id='generic-tagline'
        className='dossierPanel_input dossierPanel_textarea'
        rows={2}
        value={generic.tagline}
        maxLength={1000}
        onChange={(event) => onChange({ tagline: event.target.value })}
      />

      <p className='dossierPanel_label'>Lignes ({rows.length})</p>

      <ol className='genericPanel_rows'>
        {rows.map((row, index) => (
          <li key={row.id} className='genericPanel_row'>
            <input
              className='dossierPanel_input'
              type='text'
              value={row.label}
              maxLength={200}
              placeholder='Intitulé (ex. Texte)'
              aria-label={`Intitulé de la ligne ${index + 1}`}
              onChange={(event) => updateRow(row.id, { label: event.target.value })}
            />
            <textarea
              className='dossierPanel_input dossierPanel_textarea'
              rows={2}
              value={row.value}
              maxLength={2000}
              placeholder='Texte'
              aria-label={`Texte de la ligne ${index + 1}`}
              onChange={(event) => updateRow(row.id, { value: event.target.value })}
            />
            <div className='genericPanel_rowTools'>
              <label className='genericPanel_gap'>
                <input type='checkbox' checked={row.gap} onChange={(event) => updateRow(row.id, { gap: event.target.checked })} />
                Ligne vide avant
              </label>
              <button type='button' onClick={() => moveRow(row.id, -1)} disabled={index === 0} aria-label={`Monter la ligne ${index + 1}`}>
                <FontAwesomeIcon icon={faArrowUp} />
              </button>
              <button type='button' onClick={() => moveRow(row.id, 1)} disabled={index === rows.length - 1} aria-label={`Descendre la ligne ${index + 1}`}>
                <FontAwesomeIcon icon={faArrowDown} />
              </button>
              <button type='button' onClick={() => deleteRow(row.id)} aria-label={`Supprimer la ligne ${index + 1}`}>
                <FontAwesomeIcon icon={faTrashCan} />
              </button>
            </div>
          </li>
        ))}
      </ol>

      <button type='button' className='genericPanel_add' onClick={addRow}>
        <FontAwesomeIcon icon={faPlus} /> AJOUTER UNE LIGNE
      </button>

      <button type='button' className='genericPanel_reset' onClick={onReset}>
        <FontAwesomeIcon icon={faRotateLeft} /> RÉINITIALISER D’APRÈS LE PROJET
      </button>
    </aside>,
    document.body
  );
}

export default GenericPanel;
