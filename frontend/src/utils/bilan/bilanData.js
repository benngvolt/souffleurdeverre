import { CATEGORIES, normalizeDateEntry, sortDateEntries } from '../mediations';

/* Données du bilan artistique : les fiches de l'onglet MÉDIATIONS sont rangées par rubrique, regroupées par nom
   d'atelier et classées par date. Aucune donnée n'est copiée dans le bilan : tout est relu à l'ouverture. */

let noteCounter = 0;

export const DEFAULT_NOTE =
    'La Compagnie Le Souffleur de Verre est conventionnée avec le Ministère de la Culture/Drac Auvergne-Rhône-Alpes, ' +
    'la Région Auvergne-Rhône-Alpes, et la Ville de Clermont-Ferrand.';

export function defaultCover() {
    return { title: 'BILAN ARTISTIQUE', subtitle: '', period: '', note: DEFAULT_NOTE, logos: [] };
}

export function defaultBilan() {
    return { cover: defaultCover(), periodStart: '', periodEnd: '', firstPage: 2, excludedMediations: [], notes: [] };
}

/* Brouillon de l'API -> état de l'éditeur (les champs absents des anciens brouillons reçoivent leur valeur par défaut) */
export function toBilanState(bilan) {
    const defaults = defaultBilan();
    return {
        cover: { ...defaults.cover, ...(bilan?.cover || {}), logos: [...(bilan?.cover?.logos || [])] },
        periodStart: bilan?.periodStart || '',
        periodEnd: bilan?.periodEnd || '',
        firstPage: bilan?.firstPage || defaults.firstPage,
        excludedMediations: [...(bilan?.excludedMediations || [])],
        notes: (bilan?.notes || []).map((note) => ({ id: `note-${noteCounter++}`, title: note.title || '', html: note.html || '' })),
    };
}

/* État de l'éditeur -> corps envoyé à l'API */
export function toBilanPayload(state, name) {
    return {
        name,
        cover: { ...state.cover },
        periodStart: state.periodStart,
        periodEnd: state.periodEnd,
        firstPage: Number(state.firstPage) || 2,
        excludedMediations: [...state.excludedMediations].sort(),
        notes: state.notes.map((note) => ({ title: note.title, html: note.html })),
    };
}

const normalizeName = (value) =>
    String(value || '')
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .replace(/\s+/g, ' ')
        .trim();

// Premier jour d'une destination (les destinations sans date passent en dernier)
const firstDay = (destination) => (destination.dates.length ? destination.dates[0].start : '9999-99-99');

/* Une destination de l'API, avec ses dates normalisées et triées */
function toDestination(raw) {
    return {
        type: raw.type || '',
        dates: sortDateEntries((raw.dates || []).map(normalizeDateEntry).filter((entry) => entry.start)),
        hours: raw.hours ?? null,
        partner: raw.partner || '',
        place: raw.place || '',
        city: raw.city || '',
        region: raw.region || '',
        sections: raw.sections || [],
        participantsNumber: raw.participantsNumber ?? null,
        participantsApprox: raw.participantsApprox === true,
        stakeholders: (raw.stakeholders || []).map((person) => (typeof person === 'string' ? { name: person, role: '' } : person)),
        info: raw.info || '',
        description: [].concat(raw.description || []).join(''),
    };
}

// La destination a-t-elle au moins une date dans la période choisie ? (jours ou périodes qui la chevauchent)
function inPeriod(destination, periodStart, periodEnd) {
    if (!periodStart && !periodEnd) return true;
    return destination.dates.some((entry) => (!periodEnd || entry.start <= periodEnd) && (!periodStart || (entry.end || entry.start) >= periodStart));
}

/* Fiches -> rubriques -> groupes (même nom d'atelier) -> fiches, avec leurs destinations retenues.
   Retourne [{ category, groups: [{ key, name, fiches: [{ mediation, destinations }] }] }] ; les rubriques vides n'y figurent pas. */
export function buildBilanSections(mediations, { periodStart = '', periodEnd = '', excluded = [] } = {}) {
    const skipped = new Set(excluded);
    const byCategory = new Map();

    (mediations || [])
        .filter((mediation) => !skipped.has(mediation._id))
        .forEach((mediation) => {
            const destinations = (mediation.workshopDestinations || [])
                .map(toDestination)
                .filter((destination) => inPeriod(destination, periodStart, periodEnd))
                .sort((a, b) => firstDay(a).localeCompare(firstDay(b)));

            // avec une période choisie, une fiche sans destination dans cette période n'a pas lieu d'apparaître
            if ((periodStart || periodEnd) && destinations.length === 0) return;

            const category = CATEGORIES.includes(mediation.category) ? mediation.category : '';
            const key = normalizeName(mediation.workshopName);
            if (!byCategory.has(category)) byCategory.set(category, new Map());
            const groups = byCategory.get(category);
            if (!groups.has(key)) groups.set(key, { key, name: mediation.workshopName, fiches: [] });
            groups.get(key).fiches.push({ mediation, destinations });
        });

    const ficheStart = (fiche) => (fiche.destinations.length ? firstDay(fiche.destinations[0]) : '9999-99-99');
    const order = [...CATEGORIES, ''];

    return order
        .filter((category) => byCategory.has(category))
        .map((category) => {
            const groups = [...byCategory.get(category).values()].map((group) => ({
                ...group,
                fiches: [...group.fiches].sort((a, b) => ficheStart(a).localeCompare(ficheStart(b)) || (a.mediation.workshopInfo || '').localeCompare(b.mediation.workshopInfo || '', 'fr')),
            }));
            groups.sort((a, b) => ficheStart(a.fiches[0]).localeCompare(ficheStart(b.fiches[0])) || a.name.localeCompare(b.name, 'fr'));
            return { category, groups };
        });
}

/* Lieu d'une destination : « Collège Mortaix / partenariat Le Caméléon – Pont-du-Château (63) » */
export function destinationPlace(destination) {
    const place = [destination.place.trim(), destination.partner.trim()].filter(Boolean).join(' / ');
    const city = [destination.city.trim(), destination.region.trim() ? `(${destination.region.trim()})` : ''].filter(Boolean).join(' ');
    return [place, city].filter(Boolean).join(' – ');
}

export const samePlace = (a, b) => destinationPlace(a) === destinationPlace(b);
