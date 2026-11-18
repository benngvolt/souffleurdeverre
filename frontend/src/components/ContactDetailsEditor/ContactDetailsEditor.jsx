import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Context } from '../../utils/Context';
import { apiFetch } from '../../utils/api';
import TrixField from './TrixField';
import './CreditsEditor.scss';

const MAX_ITEMS = 30;
const TITLE_MAX = 120;

let uidCounter = 0;
const nextUid = () => `credit-${Date.now()}-${uidCounter++}`;

function toEditorItems(items) {
  return (items || []).map((item) => ({
    uid: nextUid(),
    title: item.title || '',
    html: item.html || '',
    showOnSite: item.showOnSite !== false,
    showInDossier: item.showInDossier !== false,
  }));
}

// Version enregistrée : sans l'identifiant interne
function serialize(items) {
  return items.map(({ title, html, showOnSite, showInDossier }) => ({ title, html, showOnSite, showInDossier }));
}

/* Onglet « CRÉDITS ET CONTACT » du back-office : liste des blocs (titre + texte enrichi) affichés
   dans la modale Contact du site et sur la page Contact des dossiers artistiques. */
function CreditsEditor() {
  const { credits, setCredits, handleLoadCredits } = useContext(Context);

  const [items, setItems] = useState(null);
  const [savedJson, setSavedJson] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null); // { type: 'success' | 'error', text }
  const initialized = useRef(false);

  // Remplit le formulaire une seule fois, avec les données chargées depuis l'API
  useEffect(() => {
    if (initialized.current || !credits) return;
    initialized.current = true;
    const loaded = toEditorItems(credits.items);
    setItems(loaded);
    setSavedJson(JSON.stringify(serialize(loaded)));
  }, [credits]);

  const dirty = useMemo(() => items !== null && JSON.stringify(serialize(items)) !== savedJson, [items, savedJson]);

  // Avertit si l'on quitte la page avec des modifications non enregistrées
  useEffect(() => {
    if (!dirty) return undefined;
    const handler = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  if (items === null) {
    return <p className='creditsEditor_status'>Chargement des crédits…</p>;
  }

  const update = (uid, patch) => {
    setMessage(null);
    setItems((list) => list.map((item) => (item.uid === uid ? { ...item, ...patch } : item)));
  };

  const move = (index, direction) => {
    setMessage(null);
    setItems((list) => {
      const target = index + direction;
      if (target < 0 || target >= list.length) return list;
      const copy = [...list];
      [copy[index], copy[target]] = [copy[target], copy[index]];
      return copy;
    });
  };

  const remove = (uid) => {
    setMessage(null);
    setItems((list) => list.filter((item) => item.uid !== uid));
  };

  const add = () => {
    setMessage(null);
    setItems((list) => [...list, { uid: nextUid(), title: '', html: '', showOnSite: true, showInDossier: true }]);
  };

  async function save() {
    // Un bloc entièrement vide est ignoré
    const cleaned = items.filter((item) => item.title.trim() || item.html.replace(/<[^>]*>/g, '').trim());

    setSaving(true);
    setMessage(null);
    try {
      const data = await apiFetch('/api/credits', { method: 'PUT', auth: true, json: { items: serialize(cleaned) } });
      const saved = toEditorItems(data.items);
      initialized.current = true;
      setCredits(data);
      setItems(saved);
      setSavedJson(JSON.stringify(serialize(saved)));
      handleLoadCredits();
      setMessage({ type: 'success', text: 'Crédits enregistrés. La modale Contact du site et les dossiers sont à jour.' });
    } catch (error) {
      setMessage({ type: 'error', text: error.message || "L'enregistrement a échoué." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className='creditsEditor'>
      <p className='creditsEditor_title'>CRÉDITS ET CONTACT</p>
      <p className='creditsEditor_intro'>
        Ces blocs s'affichent dans la <strong>modale Contact</strong> du site et sur la <strong>page Contact</strong> de chaque
        dossier artistique (toujours à jour). Chaque bloc a un titre et un texte libre.
      </p>

      <ul className='creditsEditor_list'>
        {items.map((item, index) => (
          <li key={item.uid} className='creditsEditor_item'>
            <div className='creditsEditor_itemHeader'>
              <label className='creditsEditor_label' htmlFor={`${item.uid}-title`}>Titre</label>
              <div className='creditsEditor_itemActions'>
                <button type='button' aria-label='Monter le bloc' disabled={index === 0} onClick={() => move(index, -1)}>↑</button>
                <button type='button' aria-label='Descendre le bloc' disabled={index === items.length - 1} onClick={() => move(index, 1)}>↓</button>
                <button type='button' className='creditsEditor_delete' aria-label='Supprimer le bloc' onClick={() => remove(item.uid)}>Supprimer</button>
              </div>
            </div>
            <input
              id={`${item.uid}-title`}
              className='creditsEditor_input'
              type='text'
              maxLength={TITLE_MAX}
              value={item.title}
              placeholder='Ex. Responsable artistique'
              onChange={(event) => update(item.uid, { title: event.target.value })}
            />

            <p className='creditsEditor_label'>Texte</p>
            <TrixField
              id={`${item.uid}-editor`}
              value={item.html}
              className='creditsEditor_editor'
              onChange={(html) => update(item.uid, { html })}
            />

            <div className='creditsEditor_checks'>
              <label>
                <input type='checkbox' checked={item.showOnSite} onChange={(event) => update(item.uid, { showOnSite: event.target.checked })} />
                Afficher dans la modale Contact du site
              </label>
              <label>
                <input type='checkbox' checked={item.showInDossier} onChange={(event) => update(item.uid, { showInDossier: event.target.checked })} />
                Afficher sur la page Contact des dossiers
              </label>
            </div>
          </li>
        ))}
      </ul>

      <div className='creditsEditor_bar'>
        <button type='button' className='creditsEditor_add' onClick={add} disabled={items.length >= MAX_ITEMS}>
          + AJOUTER UN BLOC
        </button>
        <button type='button' className='creditsEditor_save' onClick={save} disabled={saving || !dirty}>
          {saving ? 'ENREGISTREMENT…' : 'ENREGISTRER'}
        </button>
        {dirty && !saving && <span className='creditsEditor_dirty'>Modifications non enregistrées</span>}
      </div>

      {message && (
        <p className={`creditsEditor_message creditsEditor_message--${message.type}`} role='status'>{message.text}</p>
      )}
    </div>
  );
}

export default CreditsEditor;
