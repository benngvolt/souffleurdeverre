import { COMPANY_PAGE } from '../../components/DossierGenerator/dossierConfig';

/* Contenu « d'origine » des pages dont les textes sont modifiables dossier par dossier, et contenu effectivement
   utilisé : le texte modifié pour ce dossier s'il existe (state.overrides), sinon les données du projet / du site. */

export const OVERRIDABLE_SECTIONS = ['cover', 'team', 'company', 'calendar', 'contact'];

export function defaultCompany() {
  return {
    title: COMPANY_PAGE.title,
    paragraphs: [...COMPANY_PAGE.paragraphs],
    quote: COMPANY_PAGE.quote,
    signature: COMPANY_PAGE.signature,
    photoCredit: COMPANY_PAGE.photoCredit,
  };
}

export function defaultTeamMember(biography) {
  return {
    name: `${biography.name || ''} ${biography.surname || ''}`.trim(),
    role: biography.role || '',
    // seule la biographie COURTE écrite pour le dossier est utilisée
    html: biography.dossierBiography && biography.dossierBiography.trim() ? biography.dossierBiography : '',
  };
}

/* Crédits du site (toujours à jour) à afficher sur la page contact */
export function liveContact(credits) {
  return ((credits && credits.items) || [])
    .filter((item) => item.showInDossier !== false)
    .map((item, index) => ({ id: `live-${index}`, title: item.title || '', html: item.html || '' }));
}

/* Groupes du calendrier prêts à être affichés : sans ligne vide, sans groupe vide */
export function cleanCalendar(groups) {
  return groups
    .map((group) => ({
      type: group.type,
      items: group.items
        .filter((item) => item.dates.trim() || item.lines.some((line) => line.trim()))
        .map((item) => ({ dates: item.dates, lines: item.lines.map((line) => line.trim()).filter(Boolean) })),
    }))
    .filter((group) => group.items.length > 0);
}

export function effectiveTeam(biographies, overrides) {
  const modified = (overrides && overrides.team) || {};

  return biographies.map((biography) => {
    const own = modified[biography._id];
    return {
      _id: biography._id,
      imageUrl: biography.bioImageUrl || '',
      ...(own ? { name: own.name, role: own.role, html: own.html } : defaultTeamMember(biography)),
      defaultName: defaultTeamMember(biography).name,
      modified: Boolean(own),
    };
  });
}
