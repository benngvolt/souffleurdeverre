import { eventYears } from './bilanEvents';
import { CATEGORIES, formatYears, mediationYears, normalizeDateEntry, sortDateEntries, yearsOfDates } from '../mediations';

/* Données du bilan artistique : les fiches de l'onglet ATELIERS & MÉDIATIONS sont rangées par rubrique, regroupées par nom
   d'atelier et classées par date. Aucune donnée n'est copiée dans le bilan : tout est relu à l'ouverture. */

let noteCounter = 0;

export const DEFAULT_NOTE =
    'La Compagnie Le Souffleur de Verre est conventionnée avec le Ministère de la Culture/Drac Auvergne-Rhône-Alpes, ' +
    'la Région Auvergne-Rhône-Alpes, et la Ville de Clermont-Ferrand.';

export function defaultCover() {
    return { title: 'BILAN ARTISTIQUE', subtitle: '', note: DEFAULT_NOTE, logos: [] };
}

export function defaultBilan() {
    return { cover: defaultCover(), years: [], firstPage: 2, hiddenParts: [], excludedProjects: [], excludedResidencyTypes: [], excludedMediations: [], notes: [] };
}

/* Années (civiles) où il y a eu des ateliers, médiations, représentations ou résidences, de la plus ancienne à la plus récente */
export function availableYears(mediations, events = []) {
    const years = new Set(eventYears(events));
    (mediations || []).forEach((mediation) => mediationYears(mediation).forEach((year) => years.add(year)));
    return [...years].sort((a, b) => a - b);
}

/* Titre du bilan : le titre de la couverture suivi des années choisies (« BILAN ARTISTIQUE 2025 - 2026 ») */
export const bilanTitle = (title, years) => [String(title || '').trim(), formatYears(years)].filter(Boolean).join(' ');

/* Brouillon de l'API -> état de l'éditeur (les champs absents des anciens brouillons reçoivent leur valeur par défaut).
   Un nouveau bilan reprend par défaut toutes les années où il y a des ateliers ou des médiations. */
export function toBilanState(bilan, yearsForNew = []) {
    const defaults = defaultBilan();
    return {
        cover: { ...defaults.cover, ...(bilan?.cover || {}), logos: [...(bilan?.cover?.logos || [])] },
        years: bilan ? [...(bilan.years || [])] : [...yearsForNew],
        firstPage: bilan?.firstPage || defaults.firstPage,
        hiddenParts: [...(bilan?.hiddenParts || [])],
        excludedProjects: [...(bilan?.excludedProjects || [])],
        excludedResidencyTypes: [...(bilan?.excludedResidencyTypes || [])],
        excludedMediations: [...(bilan?.excludedMediations || [])],
        notes: (bilan?.notes || []).map((note) => ({ id: `note-${noteCounter++}`, title: note.title || '', html: note.html || '' })),
    };
}

/* État de l'éditeur -> corps envoyé à l'API */
export function toBilanPayload(state, name) {
    return {
        name,
        cover: { ...state.cover },
        years: [...state.years].sort((a, b) => a - b),
        firstPage: Number(state.firstPage) || 2,
        hiddenParts: [...state.hiddenParts].sort(),
        excludedProjects: [...state.excludedProjects].sort(),
        excludedResidencyTypes: [...state.excludedResidencyTypes].sort(),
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

// La destination a-t-elle au moins une date dans l'une des années choisies ?
function inYears(destination, years) {
    return yearsOfDates(destination.dates).some((year) => years.includes(year));
}

/* Fiches -> rubriques -> groupes (même nom d'atelier) -> fiches, avec leurs destinations retenues.
   Retourne [{ category, groups: [{ key, name, fiches: [{ mediation, destinations }] }] }] ; les rubriques vides n'y figurent pas. */
export function buildBilanSections(mediations, { years = [], excluded = [] } = {}) {
    const skipped = new Set(excluded);
    const byCategory = new Map();

    (mediations || [])
        .filter((mediation) => !skipped.has(mediation._id))
        .forEach((mediation) => {
            const all = (mediation.workshopDestinations || []).map(toDestination);
            // Avec des années choisies : les destinations datées de ces années, et les destinations sans date (qui partagent
            // celles d'une autre destination de la fiche) tant que la fiche en a au moins une. Sans année : tout.
            const matching = all.filter((destination) => destination.dates.length > 0 && inYears(destination, years));
            const kept = years.length === 0 ? all : matching.length > 0 ? [...matching, ...all.filter((destination) => destination.dates.length === 0)] : [];
            const destinations = kept.sort((a, b) => firstDay(a).localeCompare(firstDay(b)));

            // avec des années choisies, une fiche sans destination dans ces années n'a pas lieu d'apparaître
            if (years.length > 0 && destinations.length === 0) return;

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
