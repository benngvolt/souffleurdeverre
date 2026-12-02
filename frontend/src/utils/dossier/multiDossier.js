import { apiFetch } from '../api';
import { DEFAULT_NOTE } from '../bilan/bilanData';
import { buildInitialState, buildStateFromDraft } from './dossierState';
import { slugify } from './dossierData';
import { buildContent } from '../../components/DossierGenerator/DossierEditor';

/* Dossier artistique multi-projets : état de l'éditeur, enregistrement, et chargement du dossier de chaque projet.
   Rien du contenu des projets n'est copié : chaque projet est relu (et son brouillon de dossier, s'il est choisi)
   à l'ouverture, avec les mêmes fonctions que le dossier d'un seul projet. */

export const defaultMultiCover = () => ({ title: 'DOSSIERS ARTISTIQUES', subtitle: '', note: DEFAULT_NOTE, logos: [] });

let contactCounter = 0;
const text = (value) => (typeof value === 'string' ? value : '');

/* Dossier de l'API (ou rien, pour un nouveau) -> état de l'éditeur */
export function toMultiState(multi) {
  const company = multi && multi.overrides && multi.overrides.company;
  const contact = multi && multi.overrides && multi.overrides.contact;

  return {
    cover: { ...defaultMultiCover(), ...((multi && multi.cover) || {}), logos: [...((multi && multi.cover && multi.cover.logos) || [])] },
    entries: ((multi && multi.entries) || []).map((entry) => ({ project: String(entry.project), draft: entry.draft ? String(entry.draft) : null })),
    overrides: {
      company: company
        ? {
            title: text(company.title),
            paragraphs: (company.paragraphs || []).map(text),
            quote: text(company.quote),
            signature: text(company.signature),
            photoCredit: text(company.photoCredit),
          }
        : null,
      contact: contact ? contact.map((item) => ({ id: `contact-${contactCounter++}`, title: text(item.title), html: text(item.html) })) : null,
    },
  };
}

/* État de l'éditeur -> corps envoyé à l'API */
export function toMultiPayload(state, name) {
  const overrides = {};
  if (state.overrides.company) overrides.company = state.overrides.company;
  if (state.overrides.contact) overrides.contact = state.overrides.contact.map((item) => ({ title: item.title, html: item.html }));

  return {
    name,
    cover: { ...state.cover },
    entries: state.entries.map((entry) => ({ project: entry.project, draft: entry.draft || null })),
    overrides,
  };
}

export const entryKey = (entry) => `${entry.project}:${entry.draft || ''}`;

/* Dossier d'un projet : état (couverture, infos et distribution, pages, textes modifiés) et contenu dérivé du projet.
   Avec un brouillon : le brouillon, recalé sur le projet actuel ; sans : le dossier construit d'après le projet. */
export async function loadEntryData(entry, { projects, biographies, logos }) {
  const base = projects.find((project) => project._id === entry.project);
  if (!base) return { missing: true };

  let project = base;
  try {
    project = await apiFetch(`/api/projects/${slugify(base.title)}`);
  } catch (error) {
    // à défaut, on garde les données déjà chargées dans le back-office
  }

  const warnings = [];
  let state = null;

  if (entry.draft) {
    try {
      const draft = await apiFetch(`/api/dossiers/${entry.draft}`, { auth: true });
      const restored = buildStateFromDraft(draft, project, biographies);
      state = restored.state;
      warnings.push(...restored.warnings);
    } catch (error) {
      warnings.push('le brouillon choisi est introuvable : le dossier reprend les données actuelles du projet.');
    }
  }

  if (!state) state = await buildInitialState(project, biographies);

  return { project, state, content: buildContent(project, logos), warnings };
}
