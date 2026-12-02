// À garder identiques à ceux du backend (backend/config/mediation.js)
export const CATEGORIES = [
    'autour des spectacles',
    'public scolaire',
    'public hors temps scolaire',
    'public universitaire',
    'public amateur',
    'public professionnel',
];
export const DESTINATION_TYPES = ['maternelle', 'élémentaire', 'collège', 'lycée', 'université', 'structure culturelle', 'autre'];

export const categoryLabel = (category) => (category ? category.charAt(0).toUpperCase() + category.slice(1) : '');

let uidCounter = 0;
const nextUid = (prefix) => `${prefix}-${Date.now().toString(36)}-${uidCounter++}`;

/* ----------------------------------
   Dates : jours isolés ou périodes, { start: 'AAAA-MM-JJ', end: 'AAAA-MM-JJ' | '' }
---------------------------------- */

const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

const isoDay = (value) => String(value || '').slice(0, 10);

// Une date reçue de l'API (ou d'une ancienne fiche : simple date) -> { start, end }
export function normalizeDateEntry(entry) {
    if (entry && typeof entry === 'object' && !(entry instanceof Date) && entry.start) {
        const start = isoDay(entry.start);
        const end = isoDay(entry.end);
        return { start, end: end && end !== start ? end : '' };
    }
    return { start: isoDay(entry), end: '' };
}

export const sortDateEntries = (entries) => [...entries].sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end));

const dayParts = (iso) => {
    const [year, month, day] = iso.split('-').map(Number);
    return { year, month, day };
};
const dayLabel = (day) => (day === 1 ? '1er' : String(day));

/* « 5, 12, 19 octobre ; 7 décembre 2021 », « 21 au 26 novembre 2021 », « 31 janvier au 4 février 2022 » :
   les jours d'un même mois sont réunis, l'année est ajoutée à la fin de chaque suite d'une même année. */
export function formatDateEntries(entries, { nonBreaking = false } = {}) {
    const groups = [];

    sortDateEntries((entries || []).map(normalizeDateEntry))
        .filter((entry) => entry.start)
        .forEach(({ start, end }) => {
            const from = dayParts(start);
            const to = end ? dayParts(end) : null;

            if (to && (to.year !== from.year || to.month !== from.month)) {
                // période sur deux mois : un groupe à part
                const sameYear = to.year === from.year;
                groups.push({
                    year: to.year,
                    text: `${dayLabel(from.day)} ${MONTHS[from.month - 1]}${sameYear ? '' : ` ${from.year}`} au ${dayLabel(to.day)} ${MONTHS[to.month - 1]}`,
                    complete: !sameYear,
                });
                if (!sameYear) groups[groups.length - 1].text += ` ${to.year}`;
                return;
            }

            const piece = to ? `${dayLabel(from.day)} au ${dayLabel(to.day)}` : dayLabel(from.day);
            const last = groups[groups.length - 1];
            if (last && last.pieces && last.year === from.year && last.month === from.month) last.pieces.push(piece);
            else groups.push({ year: from.year, month: from.month, pieces: [piece] });
        });

    groups.forEach((group, index) => {
        if (group.pieces) group.text = `${group.pieces.join(', ')} ${MONTHS[group.month - 1]}`;
        const next = groups[index + 1];
        if (!group.complete && (!next || next.year !== group.year)) group.text += ` ${group.year}`;
    });

    const texts = groups.map((group) => (nonBreaking ? group.text.replace(/ /g, ' ') : group.text));
    return texts.join(' ; ');
}

/* Années civiles couvertes par des dates (un jour, ou une période qui peut s'étendre sur plusieurs années) */
export function yearsOfDates(entries) {
    const years = new Set();

    (entries || []).map(normalizeDateEntry).filter((entry) => entry.start).forEach(({ start, end }) => {
        const last = Number((end || start).slice(0, 4));
        for (let year = Number(start.slice(0, 4)); year <= last; year += 1) years.add(year);
    });

    return [...years].sort((a, b) => a - b);
}

/* Années d'une médiation de l'API : celles de toutes ses destinations */
export function mediationYears(mediation) {
    const years = new Set();
    (mediation.workshopDestinations || []).forEach((destination) => yearsOfDates(destination.dates).forEach((year) => years.add(year)));
    return [...years].sort((a, b) => a - b);
}

/* « 2025 », « 2025 - 2026 » (années qui se suivent), « 2022 / 2024 - 2025 » (suites séparées) */
export function formatYears(years) {
    const sorted = [...new Set(years)].sort((a, b) => a - b);
    const runs = [];

    sorted.forEach((year) => {
        const last = runs[runs.length - 1];
        if (last && year === last[last.length - 1] + 1) last.push(year);
        else runs.push([year]);
    });

    return runs.map((run) => (run.length > 1 ? `${run[0]} - ${run[run.length - 1]}` : String(run[0]))).join(' / ');
}

/* ----------------------------------
   Intervenants : { name, role }
---------------------------------- */

export const blankStakeholder = () => ({ name: '', role: '' });

// Les anciennes fiches enregistraient seulement un nom
const toStakeholders = (list) =>
    (list || []).map((person) => (typeof person === 'string' ? { name: person, role: '' } : { name: person?.name || '', role: person?.role || '' }));

const atLeastOne = (list, blank) => (list && list.length ? [...list] : [blank]);

/* « Julien Rocha (Auteur, metteur en scène) » */
export const stakeholderText = (person) => (person.role ? `${person.name} (${person.role})` : person.name);

/* ----------------------------------
   Nombre de participants
---------------------------------- */

const SCHOOL_TYPES = ['maternelle', 'élémentaire', 'collège', 'lycée'];

/* « élèves », « étudiants » ou « participants », selon le type de lieu (à défaut, la rubrique) */
export function participantsWord(destination, category, count = 2) {
    let word = 'participant';
    if (SCHOOL_TYPES.includes(destination.type) || (!destination.type && category === 'public scolaire')) word = 'élève';
    else if (destination.type === 'université' || (!destination.type && category === 'public universitaire')) word = 'étudiant';
    return count > 1 ? `${word}s` : word;
}

export function formatHours(hours) {
    if (hours === '' || hours === null || hours === undefined) return '';
    return `${String(hours).replace('.', ',')}h`;
}

/* ----------------------------------
   Formulaire <-> API
---------------------------------- */

export function blankDestination() {
    return {
        uid: nextUid('destination'),
        type: '',
        dates: [],
        hours: '',
        partner: '',
        place: '',
        city: '',
        region: '',
        sections: [''],
        participantsNumber: '',
        participantsApprox: false,
        stakeholders: [blankStakeholder()],
        info: '',
        description: '',
    };
}

const numberToField = (value) => (value === null || value === undefined ? '' : String(value));
// Types d'une ancienne version : « primaire » devient « élémentaire », les autres ne sont plus des types
const toType = (type) => (type === 'primaire' ? 'élémentaire' : DESTINATION_TYPES.includes(type) ? type : '');
const descriptionText = (value) => [].concat(value || []).join('');

function toDestinationForm(destination) {
    return {
        uid: nextUid('destination'),
        type: toType(destination.type),
        dates: sortDateEntries((destination.dates || []).map(normalizeDateEntry).filter((entry) => entry.start)),
        hours: numberToField(destination.hours),
        partner: destination.partner || '',
        place: destination.place || '',
        city: destination.city || '',
        region: destination.region || '',
        sections: atLeastOne(destination.sections, ''),
        participantsNumber: numberToField(destination.participantsNumber),
        participantsApprox: destination.participantsApprox === true,
        stakeholders: atLeastOne(toStakeholders(destination.stakeholders), blankStakeholder()),
        info: destination.info || '',
        description: descriptionText(destination.description),
    };
}

/* Copie d'une destination (même établissement l'année suivante, par exemple) */
export function duplicateDestination(destination) {
    return {
        ...destination,
        uid: nextUid('destination'),
        dates: destination.dates.map((entry) => ({ ...entry })),
        sections: [...destination.sections],
        stakeholders: destination.stakeholders.map((person) => ({ ...person })),
    };
}

/* Médiation de l'API (ou rien, pour un ajout) -> état du formulaire */
export function toMediationForm(mediation) {
    return {
        category: CATEGORIES.includes(mediation?.category) ? mediation.category : '',
        workshopName: mediation?.workshopName || '',
        workshopInfo: mediation?.workshopInfo || '',
        workshopStakeholders: atLeastOne(toStakeholders(mediation?.workshopStakeholders), blankStakeholder()),
        workshopDestinations: (mediation?.workshopDestinations || []).map(toDestinationForm),
        workshopDescription: descriptionText(mediation?.workshopDescription),
    };
}

const filled = (list) => list.map((value) => value.trim()).filter(Boolean);
const hasText = (html) => (html || '').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim() !== '';
const filledStakeholders = (list) =>
    list.map((person) => ({ name: person.name.trim(), role: person.role.trim() })).filter((person) => person.name);

export function isBlankDestination(destination) {
    return (
        !destination.type &&
        !destination.hours &&
        !destination.participantsNumber &&
        !destination.participantsApprox &&
        !destination.dates.length &&
        !hasText(destination.description) &&
        ![destination.partner, destination.place, destination.city, destination.region, destination.info].some((value) => value.trim()) &&
        !filled(destination.sections).length &&
        !filledStakeholders(destination.stakeholders).length
    );
}

/* État du formulaire -> corps envoyé à l'API (les lignes et textes vides sont ignorés) */
export function toMediationPayload(form) {
    return {
        category: form.category,
        workshopName: form.workshopName.trim(),
        workshopInfo: form.workshopInfo.trim(),
        workshopStakeholders: filledStakeholders(form.workshopStakeholders),
        workshopDestinations: form.workshopDestinations
            .filter((destination) => !isBlankDestination(destination))
            .map((destination) => ({
                type: destination.type,
                dates: sortDateEntries(destination.dates).map(({ start, end }) => ({ start, end: end || null })),
                hours: destination.hours === '' ? null : Number(destination.hours),
                partner: destination.partner.trim(),
                place: destination.place.trim(),
                city: destination.city.trim(),
                region: destination.region.trim(),
                sections: filled(destination.sections),
                participantsNumber: destination.participantsNumber === '' ? null : Number(destination.participantsNumber),
                participantsApprox: destination.participantsApprox,
                stakeholders: filledStakeholders(destination.stakeholders),
                info: destination.info.trim(),
                description: hasText(destination.description) ? destination.description : '',
            })),
        workshopDescription: hasText(form.workshopDescription) ? form.workshopDescription : '',
    };
}

/* Résumé d'une destination dans la liste du formulaire */
export function destinationTitle(destination) {
    return destination.place.trim() || destination.type || 'Destination';
}

export function destinationSubtitle(destination, category) {
    const dates = formatDateEntries(destination.dates);
    const sections = filled(destination.sections);
    const city = [destination.city.trim(), destination.region.trim() ? `(${destination.region.trim()})` : ''].filter(Boolean).join(' ');
    const count = destination.participantsNumber;

    return [
        city,
        dates.length > 70 ? `${dates.slice(0, 67)}…` : dates,
        formatHours(destination.hours),
        sections.join(', '),
        count !== '' ? `${destination.participantsApprox ? 'environ ' : ''}${count} ${participantsWord(destination, category, Number(count))}` : '',
    ]
        .filter(Boolean)
        .join(' · ');
}
