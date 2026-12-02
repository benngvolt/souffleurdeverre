import { formatDateEntries, normalizeDateEntry, yearsOfDates } from '../mediations';
import { formatCreationDate, htmlToText } from '../dossier/dossierData';

/* Spectacles, lectures et résidences du bilan artistique, d'après les dates des projets : ce sont les mêmes événements
   que ceux du calendrier du site (Context : seasonEvents), sans tri par saison. */

// Projets dont les dates de représentation sont des « lectures théâtralisées »
export const READING_STATES = ['lecture', 'lecture-spectacle'];
// Projets dont les représentations ne sont pas des spectacles (médiation)
const NOT_SHOWS = ['médiation'];

const entryOf = (event) => normalizeDateEntry({ start: event.startDate, end: event.endDate });
const inYears = (entry, years) => years.length === 0 || yearsOfDates([entry]).some((year) => years.includes(year));
const clean = (value) => String(value || '').trim();

/* « Texte et mise en scène Julien Rocha », « Avec Hugo Anguenot, Fanny Caron » : une ligne par intervenant,
   les fonctions successives d'un même nom sont réunies. */
export function creditLines(project) {
    const lines = [];

    (project.artistsList || []).forEach((artist) => {
        const role = clean(artist.artistFunction);
        const name = clean(artist.artistName);
        if (!role && !name) return;

        const last = lines[lines.length - 1];
        if (last && last.name === name && role) last.roles.push(role);
        else lines.push({ roles: role ? [role] : [], name });
    });

    return lines.map(({ roles, name }) => [roles.map((role, index) => (index === 0 ? role : role.toLowerCase())).join(' et '), name].filter(Boolean).join(' '));
}

/* Ligne en italique sous le titre : sous-titre du projet et date de création */
function subtitle(project) {
    const creation = clean(project.creationDate) ? `création ${formatCreationDate(project.creationDate)}` : '';
    return [clean(project.subtitle), creation].filter(Boolean).join(' · ');
}

const firstDay = (entries) => entries[0].start;

function groupBy(items, keyOf) {
    const groups = new Map();
    items.forEach((item) => {
        const key = keyOf(item);
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(item);
    });
    return groups;
}

const placeText = (place) => [clean(place.placeName), clean(place.city)].filter(Boolean).join(' - ');

// « Résidences de création » -> « Résidence de création »
const residencyLabel = (type) => clean(type).replace(/^Résidences/, 'Résidence').replace(/^Laboratoires$/, 'Laboratoire');

// « 21 février » (la date complète moins l'année)
const dayAndMonth = (iso) => formatDateEntries([{ start: String(iso).slice(0, 10), end: '' }]).replace(/ \d{4}$/, '');

/* Événements -> { shows, readings, residencies } : chacun est une liste de projets avec leurs lignes, triés par date.
   shows / readings : [{ project, title, subtitle, credits, total, rows: [{ key, dates, place, count }] }]
   residencies      : [{ project, title, rows: [{ key, dates, text }] }]
   `years` : années retenues (vide : toutes) ; seules les dates de ces années figurent. */
export function buildEventParts(events, { years = [], excludedProjects = [], excludedResidencyTypes = [] } = {}) {
    const excluded = new Set(excludedProjects);
    const skippedTypes = new Set(excludedResidencyTypes);
    const kept = (events || []).filter((event) => event.project && !excluded.has(event.project._id) && inYears(entryOf(event), years));

    /* ----- représentations : un projet, puis ses lieux (une ligne par lieu, avec toutes ses dates) ----- */
    const showEvents = kept.filter((event) => event.type === 'show' && !NOT_SHOWS.includes(event.project.projectState));

    const showItems = [...groupBy(showEvents, (event) => event.project._id).values()].map((projectEvents) => {
        const project = projectEvents[0].project;
        const rows = [...groupBy(projectEvents, (event) => (event.show && event.show._id) || placeText(event.show || {})).values()]
            .map((placeEvents) => {
                const entries = placeEvents.map(entryOf).sort((a, b) => a.start.localeCompare(b.start));
                // une représentation par horaire indiqué (au moins une par date)
                const count = placeEvents.reduce((total, event) => total + Math.max(1, (event.times || []).length), 0);
                return { key: `${project._id}-${(placeEvents[0].show && placeEvents[0].show._id) || placeText(placeEvents[0].show || {})}`, entries, dates: formatDateEntries(entries, { nonBreaking: true }), place: placeText(placeEvents[0].show || {}), count };
            })
            .sort((a, b) => firstDay(a.entries).localeCompare(firstDay(b.entries)));

        return { project, title: clean(project.title), subtitle: subtitle(project), credits: creditLines(project), total: rows.reduce((sum, row) => sum + row.count, 0), rows };
    });

    const byFirstDate = (a, b) => firstDay(a.rows[0].entries).localeCompare(firstDay(b.rows[0].entries)) || a.title.localeCompare(b.title, 'fr');
    const isReading = (item) => READING_STATES.includes(item.project.projectState);
    const shows = showItems.filter((item) => !isReading(item)).sort(byFirstDate);
    const readings = showItems.filter(isReading).sort(byFirstDate);

    /* ----- résidences de tous types : une ligne par session, avec son type ----- */
    const residencyEvents = kept.filter((event) => event.type === 'residency' && !skippedTypes.has(clean(event.residency && event.residency.residencyType)));

    const residencies = [...groupBy(residencyEvents, (event) => event.project._id).values()]
        .map((projectEvents) => {
            const project = projectEvents[0].project;
            const rows = projectEvents
                .map((event) => {
                    const entry = entryOf(event);
                    const { residency } = event;
                    const info = htmlToText(residency.moreInfos);
                    const release = clean(residency.releaseDate) ? `Sortie de résidence ${dayAndMonth(residency.releaseDate)}` : '';
                    const where = [residencyLabel(residency.residencyType), placeText(residency)].filter(Boolean).join(' – ');
                    return { key: event._eventKey, entry, dates: formatDateEntries([entry], { nonBreaking: true }), text: [where, info, release].filter(Boolean).join(' / ') };
                })
                .sort((a, b) => a.entry.start.localeCompare(b.entry.start));
            return { project, title: clean(project.title), rows };
        })
        .sort((a, b) => a.rows[0].entry.start.localeCompare(b.rows[0].entry.start) || a.title.localeCompare(b.title, 'fr'));

    return { shows, readings, residencies };
}

/* Années où il y a des représentations ou des résidences */
export function eventYears(events) {
    const years = new Set();
    (events || []).forEach((event) => yearsOfDates([entryOf(event)]).forEach((year) => years.add(year)));
    return [...years];
}
