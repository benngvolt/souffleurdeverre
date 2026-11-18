import { createPortal } from 'react-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowDown, faArrowUp, faPlus, faRotateLeft, faTrashCan } from '@fortawesome/free-solid-svg-icons';
import TrixField from '../ContactDetailsEditor/TrixField';
import { newPageId } from '../../utils/dossier/dossierState';

/* Panneaux d'édition des textes des pages « automatiques » du dossier : couverture, équipe, la compagnie,
   calendrier de création et contact. Chaque panneau affiche le contenu actuellement utilisé (données du projet
   ou du site tant qu'on n'a rien changé) ; dès qu'on le modifie, ce contenu est enregistré dans ce dossier seulement. */

const SECTION_HINT =
  'Ces modifications ne concernent que ce dossier : le projet, les biographies et les coordonnées de contact du site ne sont pas modifiées. ' +
  'Si une page déborde (bandeau rouge), raccourcissez les textes.';

function PanelShell({ title, label, modified, resetLabel, onReset, onClose, children }) {
  return createPortal(
    <aside className='dossierPanel dossierPanel--simple' aria-label={label}>
      <div className='dossierPanel_header'>
        <p className='dossierPanel_title'>{title}</p>
        <button type='button' className='dossierPanel_done' onClick={onClose}>
          TERMINÉ
        </button>
      </div>

      <p className='dossierPanel_hint'>{SECTION_HINT}</p>
      {modified && <p className='sectionPanel_modified'>Texte modifié pour ce dossier</p>}

      {children}

      {modified && (
        <button type='button' className='genericPanel_reset' onClick={onReset}>
          <FontAwesomeIcon icon={faRotateLeft} /> {resetLabel}
        </button>
      )}
    </aside>,
    document.body
  );
}

function Field({ id, label, value, onChange, max = 500, multiline = false, rows = 3 }) {
  return (
    <>
      <label className='dossierPanel_label' htmlFor={id}>{label}</label>
      {multiline ? (
        <textarea
          id={id}
          className='dossierPanel_input dossierPanel_textarea'
          rows={rows}
          value={value}
          maxLength={max}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : (
        <input id={id} className='dossierPanel_input' type='text' value={value} maxLength={max} onChange={(event) => onChange(event.target.value)} />
      )}
    </>
  );
}

function RowTools({ index, count, onMove, onDelete, noun }) {
  return (
    <div className='genericPanel_rowTools'>
      {onMove && (
        <>
          <button type='button' onClick={() => onMove(index, -1)} disabled={index === 0} aria-label={`Monter ${noun} ${index + 1}`}>
            <FontAwesomeIcon icon={faArrowUp} />
          </button>
          <button type='button' onClick={() => onMove(index, 1)} disabled={index === count - 1} aria-label={`Descendre ${noun} ${index + 1}`}>
            <FontAwesomeIcon icon={faArrowDown} />
          </button>
        </>
      )}
      <button type='button' onClick={() => onDelete(index)} aria-label={`Supprimer ${noun} ${index + 1}`}>
        <FontAwesomeIcon icon={faTrashCan} />
      </button>
    </div>
  );
}

function AddButton({ onClick, children }) {
  return (
    <button type='button' className='genericPanel_add' onClick={onClick}>
      <FontAwesomeIcon icon={faPlus} /> {children}
    </button>
  );
}

const replaceAt = (list, index, value) => list.map((item, i) => (i === index ? value : item));
const removeAt = (list, index) => list.filter((_, i) => i !== index);
function moveAt(list, index, delta) {
  const target = index + delta;
  if (target < 0 || target >= list.length) return list;
  const copy = [...list];
  [copy[index], copy[target]] = [copy[target], copy[index]];
  return copy;
}

/* ----------------------------------
   Couverture : titre, mentions (Texte, Mise en scène...) et notes
---------------------------------- */

export function CoverPanel({ value, modified, onChange, onReset, onClose }) {
  return (
    <PanelShell
      title='COUVERTURE'
      label='Édition de la couverture'
      modified={modified}
      resetLabel='REVENIR AUX DONNÉES DU PROJET'
      onReset={onReset}
      onClose={onClose}
    >
      <Field id='cover-title' label='Titre' value={value.title} max={200} onChange={(title) => onChange({ ...value, title })} />

      <p className='dossierPanel_label'>Mentions ({value.credits.length})</p>
      <ol className='genericPanel_rows'>
        {value.credits.map((credit, index) => (
          <li key={index} className='genericPanel_row'>
            <input
              className='dossierPanel_input'
              type='text'
              value={credit.label}
              maxLength={200}
              placeholder='Intitulé (ex. Texte)'
              aria-label={`Intitulé de la mention ${index + 1}`}
              onChange={(event) => onChange({ ...value, credits: replaceAt(value.credits, index, { ...credit, label: event.target.value }) })}
            />
            <input
              className='dossierPanel_input'
              type='text'
              value={credit.value}
              maxLength={200}
              placeholder='Nom'
              aria-label={`Nom de la mention ${index + 1}`}
              onChange={(event) => onChange({ ...value, credits: replaceAt(value.credits, index, { ...credit, value: event.target.value }) })}
            />
            <RowTools
              index={index}
              count={value.credits.length}
              noun='la mention'
              onMove={(i, delta) => onChange({ ...value, credits: moveAt(value.credits, i, delta) })}
              onDelete={(i) => onChange({ ...value, credits: removeAt(value.credits, i) })}
            />
          </li>
        ))}
      </ol>
      <AddButton onClick={() => onChange({ ...value, credits: [...value.credits, { label: '', value: '' }] })}>AJOUTER UNE MENTION</AddButton>

      <p className='dossierPanel_label'>Notes ({value.notes.length})</p>
      <ol className='genericPanel_rows'>
        {value.notes.map((note, index) => (
          <li key={index} className='genericPanel_row'>
            <textarea
              className='dossierPanel_input dossierPanel_textarea'
              rows={2}
              value={note}
              maxLength={1000}
              aria-label={`Note ${index + 1}`}
              onChange={(event) => onChange({ ...value, notes: replaceAt(value.notes, index, event.target.value) })}
            />
            <RowTools index={index} count={value.notes.length} noun='la note' onDelete={(i) => onChange({ ...value, notes: removeAt(value.notes, i) })} />
          </li>
        ))}
      </ol>
      <AddButton onClick={() => onChange({ ...value, notes: [...value.notes, ''] })}>AJOUTER UNE NOTE</AddButton>
    </PanelShell>
  );
}

/* ----------------------------------
   L'équipe : nom, fonction et biographie courte de chaque personne
---------------------------------- */

export function TeamPanel({ members, anyModified, onChange, onResetMember, onReset, onClose }) {
  return (
    <PanelShell
      title='L’ÉQUIPE'
      label='Édition de l’équipe'
      modified={anyModified}
      resetLabel='REVENIR AUX BIOGRAPHIES DU SITE (TOUTES)'
      onReset={onReset}
      onClose={onClose}
    >
      {members.length === 0 && <p className='dossierPanel_hint'>Aucune biographie de la distribution n’a été trouvée pour ce projet.</p>}

      <ol className='genericPanel_rows'>
        {members.map((member) => (
          <li key={member._id} className='genericPanel_row'>
            <p className='sectionPanel_memberTitle'>
              {member.defaultName || 'Personne'} {member.modified && <span className='sectionPanel_modified'>modifié</span>}
            </p>
            <input
              className='dossierPanel_input'
              type='text'
              value={member.name}
              maxLength={200}
              placeholder='Nom'
              aria-label={`Nom de ${member.defaultName}`}
              onChange={(event) => onChange(member._id, { name: event.target.value })}
            />
            <input
              className='dossierPanel_input'
              type='text'
              value={member.role}
              maxLength={200}
              placeholder='Fonction'
              aria-label={`Fonction de ${member.defaultName}`}
              onChange={(event) => onChange(member._id, { role: event.target.value })}
            />
            <TrixField
              id={`team-bio-${member._id}`}
              value={member.html}
              className='sectionPanel_editor'
              onChange={(html) => onChange(member._id, { html })}
            />
            {member.modified && (
              <button type='button' className='sectionPanel_resetMember' onClick={() => onResetMember(member._id)}>
                <FontAwesomeIcon icon={faRotateLeft} /> Revenir à la biographie du site
              </button>
            )}
          </li>
        ))}
      </ol>
    </PanelShell>
  );
}

/* ----------------------------------
   La compagnie
---------------------------------- */

export function CompanyPanel({ value, modified, onChange, onReset, onClose }) {
  return (
    <PanelShell
      title='LA COMPAGNIE'
      label='Édition de la page La compagnie'
      modified={modified}
      resetLabel='REVENIR AU TEXTE D’ORIGINE'
      onReset={onReset}
      onClose={onClose}
    >
      <Field id='company-title' label='Titre' value={value.title} max={200} onChange={(title) => onChange({ ...value, title })} />

      <p className='dossierPanel_label'>Paragraphes ({value.paragraphs.length})</p>
      <ol className='genericPanel_rows'>
        {value.paragraphs.map((paragraph, index) => (
          <li key={index} className='genericPanel_row'>
            <textarea
              className='dossierPanel_input dossierPanel_textarea'
              rows={6}
              value={paragraph}
              maxLength={5000}
              aria-label={`Paragraphe ${index + 1}`}
              onChange={(event) => onChange({ ...value, paragraphs: replaceAt(value.paragraphs, index, event.target.value) })}
            />
            <RowTools
              index={index}
              count={value.paragraphs.length}
              noun='le paragraphe'
              onMove={(i, delta) => onChange({ ...value, paragraphs: moveAt(value.paragraphs, i, delta) })}
              onDelete={(i) => onChange({ ...value, paragraphs: removeAt(value.paragraphs, i) })}
            />
          </li>
        ))}
      </ol>
      <AddButton onClick={() => onChange({ ...value, paragraphs: [...value.paragraphs, ''] })}>AJOUTER UN PARAGRAPHE</AddButton>

      <Field id='company-quote' label='Citation (en italique)' value={value.quote} max={5000} multiline rows={6} onChange={(quote) => onChange({ ...value, quote })} />
      <Field id='company-signature' label='Signature' value={value.signature} max={200} onChange={(signature) => onChange({ ...value, signature })} />
      <Field id='company-credit' label='Crédit photo' value={value.photoCredit} max={200} onChange={(photoCredit) => onChange({ ...value, photoCredit })} />
    </PanelShell>
  );
}

/* ----------------------------------
   Calendrier de création : groupes (Résidences d'écriture...) et leurs lignes (dates + lieu)
---------------------------------- */

export function CalendarPanel({ value, modified, onChange, onReset, onClose }) {
  const setGroup = (groupIndex, group) => onChange(replaceAt(value, groupIndex, group));

  return (
    <PanelShell
      title='CALENDRIER DE CRÉATION'
      label='Édition du calendrier de création'
      modified={modified}
      resetLabel='REVENIR AUX DONNÉES DU PROJET'
      onReset={onReset}
      onClose={onClose}
    >
      {value.length === 0 && <p className='dossierPanel_hint'>Aucune résidence d’écriture ou de création dans ce projet : vous pouvez ajouter un groupe.</p>}

      {value.map((group, groupIndex) => (
        <div key={groupIndex} className='sectionPanel_group'>
          <Field
            id={`calendar-type-${groupIndex}`}
            label='Intitulé du groupe'
            value={group.type}
            max={200}
            onChange={(type) => setGroup(groupIndex, { ...group, type })}
          />

          <ol className='genericPanel_rows'>
            {group.items.map((item, index) => (
              <li key={index} className='genericPanel_row'>
                <input
                  className='dossierPanel_input'
                  type='text'
                  value={item.dates}
                  maxLength={200}
                  placeholder='Dates (ex. 3 au 7 mars 2025)'
                  aria-label={`Dates de la ligne ${index + 1} du groupe ${groupIndex + 1}`}
                  onChange={(event) => setGroup(groupIndex, { ...group, items: replaceAt(group.items, index, { ...item, dates: event.target.value }) })}
                />
                <textarea
                  className='dossierPanel_input dossierPanel_textarea'
                  rows={2}
                  value={item.lines.join('\n')}
                  maxLength={3000}
                  placeholder='Lieu, ville… (une ligne par information)'
                  aria-label={`Lieu de la ligne ${index + 1} du groupe ${groupIndex + 1}`}
                  onChange={(event) =>
                    setGroup(groupIndex, { ...group, items: replaceAt(group.items, index, { ...item, lines: event.target.value.split('\n') }) })
                  }
                />
                <RowTools
                  index={index}
                  count={group.items.length}
                  noun='la ligne'
                  onMove={(i, delta) => setGroup(groupIndex, { ...group, items: moveAt(group.items, i, delta) })}
                  onDelete={(i) => setGroup(groupIndex, { ...group, items: removeAt(group.items, i) })}
                />
              </li>
            ))}
          </ol>
          <AddButton onClick={() => setGroup(groupIndex, { ...group, items: [...group.items, { dates: '', lines: [''] }] })}>AJOUTER UNE LIGNE</AddButton>
          <button type='button' className='sectionPanel_resetMember' onClick={() => onChange(removeAt(value, groupIndex))}>
            <FontAwesomeIcon icon={faTrashCan} /> Supprimer ce groupe
          </button>
        </div>
      ))}

      <AddButton onClick={() => onChange([...value, { type: '', items: [{ dates: '', lines: [''] }] }])}>AJOUTER UN GROUPE</AddButton>
    </PanelShell>
  );
}

/* ----------------------------------
   Page contact : blocs (titre + texte enrichi)
---------------------------------- */

export function ContactPanel({ value, modified, onChange, onReset, onClose }) {
  return (
    <PanelShell
      title='CONTACT ET CRÉDITS'
      label='Édition de la page contact'
      modified={modified}
      resetLabel='REVENIR AUX COORDONNÉES DU SITE'
      onReset={onReset}
      onClose={onClose}
    >
      <p className='dossierPanel_hint'>
        Tant que vous ne modifiez rien ici, cette page reprend automatiquement les coordonnées de l’onglet <strong>CONTACT</strong> du
        back-office.
      </p>

      <ol className='genericPanel_rows'>
        {value.map((item, index) => (
          <li key={item.id} className='genericPanel_row'>
            <input
              className='dossierPanel_input'
              type='text'
              value={item.title}
              maxLength={120}
              placeholder='Titre (ex. Responsable artistique)'
              aria-label={`Titre du bloc ${index + 1}`}
              onChange={(event) => onChange(replaceAt(value, index, { ...item, title: event.target.value }))}
            />
            <TrixField
              id={`contact-${item.id}`}
              value={item.html}
              className='sectionPanel_editor'
              onChange={(html) => onChange(value.map((current) => (current.id === item.id ? { ...current, html } : current)))}
            />
            <RowTools
              index={index}
              count={value.length}
              noun='le bloc'
              onMove={(i, delta) => onChange(moveAt(value, i, delta))}
              onDelete={(i) => onChange(removeAt(value, i))}
            />
          </li>
        ))}
      </ol>
      <AddButton onClick={() => onChange([...value, { id: newPageId('contact'), title: '', html: '' }])}>AJOUTER UN BLOC</AddButton>
    </PanelShell>
  );
}
