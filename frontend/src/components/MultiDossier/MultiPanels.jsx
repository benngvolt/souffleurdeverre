import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowDown, faArrowUp, faPlus, faXmark } from '@fortawesome/free-solid-svg-icons';
import { Field, PanelShell } from '../BilanGenerator/BilanPanels';
import { formatDateTime } from '../../utils/dossier/dossierExport';

/* Panneaux de réglage du dossier multi-projets : couverture, projets (ordre et brouillon retenu pour chacun). */

export function MultiCoverPanel({ cover, logos, onChange, onClose }) {
  const set = (patch) => onChange({ ...cover, ...patch });
  const toggleLogo = (id) => set({ logos: cover.logos.includes(id) ? cover.logos.filter((current) => current !== id) : [...cover.logos, id] });

  return (
    <PanelShell title='COUVERTURE' label='Édition de la couverture' hint='Les logos s’affichent dans l’ordre où vous les cochez.' onClose={onClose}>
      <Field id='multi-title' label='Titre' value={cover.title} onChange={(title) => set({ title })} />
      <Field id='multi-subtitle' label='Sous-titre' value={cover.subtitle} onChange={(subtitle) => set({ subtitle })} placeholder='Ex. Saison 2026 / 2027' />
      <Field id='multi-note' label='Mention (conventionnement)' value={cover.note} max={2000} multiline onChange={(note) => set({ note })} />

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

/* Projets du dossier, dans l'ordre. Pour chacun : le dossier retenu (celui construit d'après les données actuelles
   du projet, ou l'un de ses brouillons enregistrés dans « UN PROJET »). */
export function ProjectsPanel({ projects, entries, drafts, onChange, onClose }) {
  const byId = new Map(projects.map((project) => [project._id, project]));
  const taken = new Set(entries.map((entry) => entry.project));
  const available = projects.filter((project) => !taken.has(project._id)).sort((a, b) => a.title.localeCompare(b.title, 'fr'));

  const move = (index, delta) => {
    const target = index + delta;
    if (target < 0 || target >= entries.length) return;
    const copy = [...entries];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    onChange(copy);
  };
  const setDraft = (index, draft) => onChange(entries.map((entry, i) => (i === index ? { ...entry, draft: draft || null } : entry)));

  return (
    <PanelShell
      title='PROJETS'
      label='Projets du dossier'
      hint='Chaque projet est repris comme dans le générateur « UN PROJET » (sans biographies). Choisissez pour chacun le dossier à reprendre ; pour le modifier, ouvrez-le dans « UN PROJET » et enregistrez-le.'
      onClose={onClose}
    >
      <p className='dossierPanel_label'>Dans le dossier ({entries.length})</p>
      {entries.length === 0 && <p className='dossierPanel_hint'>Aucun projet : ajoutez-en ci-dessous.</p>}
      <ol className='multiPanel_entries'>
        {entries.map((entry, index) => {
          const project = byId.get(entry.project);
          const projectDrafts = drafts.filter((draft) => draft.project === entry.project);
          const unknownDraft = entry.draft && !projectDrafts.some((draft) => draft._id === entry.draft);

          return (
            <li key={entry.project} className='multiPanel_entry'>
              <div className='multiPanel_entryHeader'>
                <span className='multiPanel_entryTitle'>{project ? project.title : 'Projet supprimé'}</span>
                <button type='button' onClick={() => move(index, -1)} disabled={index === 0} aria-label={`Monter ${project ? project.title : 'ce projet'}`}>
                  <FontAwesomeIcon icon={faArrowUp} />
                </button>
                <button type='button' onClick={() => move(index, 1)} disabled={index === entries.length - 1} aria-label={`Descendre ${project ? project.title : 'ce projet'}`}>
                  <FontAwesomeIcon icon={faArrowDown} />
                </button>
                <button type='button' onClick={() => onChange(entries.filter((_, i) => i !== index))} aria-label={`Retirer ${project ? project.title : 'ce projet'}`}>
                  <FontAwesomeIcon icon={faXmark} />
                </button>
              </div>
              <select
                className='dossierPanel_input'
                value={entry.draft || ''}
                onChange={(event) => setDraft(index, event.target.value)}
                aria-label={`Dossier retenu pour ${project ? project.title : 'ce projet'}`}
              >
                <option value=''>Données actuelles du projet</option>
                {projectDrafts.map((draft) => (
                  <option key={draft._id} value={draft._id}>
                    {draft.name} (modifié le {formatDateTime(draft.updatedAt)})
                  </option>
                ))}
                {unknownDraft && <option value={entry.draft}>Brouillon supprimé</option>}
              </select>
            </li>
          );
        })}
      </ol>

      <p className='dossierPanel_label'>Ajouter un projet</p>
      {available.length === 0 && <p className='dossierPanel_hint'>Tous les projets sont dans le dossier.</p>}
      <ul className='multiPanel_available'>
        {available.map((project) => (
          <li key={project._id}>
            <button type='button' onClick={() => onChange([...entries, { project: project._id, draft: null }])}>
              <FontAwesomeIcon icon={faPlus} /> {project.title}
              {project.projectState === '*non visible*' && <em> — non publié</em>}
            </button>
          </li>
        ))}
      </ul>
    </PanelShell>
  );
}
