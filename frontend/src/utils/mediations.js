import { formatShortDate } from './projectItems';

// À garder identiques à ceux du backend (backend/config/mediation.js)
export const DESTINATION_TYPES = ['primaire', 'collège', 'lycée', 'université', 'public hors temps scolaire', 'public professionnel'];

let uidCounter = 0;
const nextUid = (prefix) => `${prefix}-${Date.now().toString(36)}-${uidCounter++}`;

export function blankDestination() {
    return {
        uid: nextUid('destination'),
        type: '',
        dates: [''],
        hours: '',
        place: '',
        city: '',
        region: '',
        sections: [''],
        participantsNumber: '',
        stakeholders: [''],
    };
}

export function blankDescription(html = '') {
    return { uid: nextUid('description'), html };
}

// Au moins une ligne vide à remplir dans les listes du formulaire
const atLeastOne = (list) => (list && list.length ? [...list] : ['']);
const numberToField = (value) => (value === null || value === undefined ? '' : String(value));

/* Médiation de l'API (ou rien, pour un ajout) -> état du formulaire */
export function toMediationForm(mediation) {
    const descriptions = mediation?.workshopDescription || [];

    return {
        workshopName: mediation?.workshopName || '',
        workshopInfo: mediation?.workshopInfo || '',
        relatedProjects: [...(mediation?.relatedProjects || [])],
        workshopDestinations: (mediation?.workshopDestinations || []).map((destination) => ({
            uid: nextUid('destination'),
            type: destination.type || '',
            dates: atLeastOne((destination.dates || []).map((date) => String(date).slice(0, 10))),
            hours: numberToField(destination.hours),
            place: destination.place || '',
            city: destination.city || '',
            region: destination.region || '',
            sections: atLeastOne(destination.sections),
            participantsNumber: numberToField(destination.participantsNumber),
            stakeholders: atLeastOne(destination.stakeholders),
        })),
        workshopDescription: descriptions.length ? descriptions.map((html) => blankDescription(html)) : [blankDescription()],
    };
}

const filled = (list) => list.map((value) => value.trim()).filter(Boolean);

export function isBlankDestination(destination) {
    return (
        !destination.type &&
        !destination.hours &&
        !destination.participantsNumber &&
        ![destination.place, destination.city, destination.region].some((value) => value.trim()) &&
        ![destination.dates, destination.sections, destination.stakeholders].some((list) => filled(list).length)
    );
}

const hasText = (html) => html.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim() !== '';

/* État du formulaire -> corps envoyé à l'API (les lignes et blocs vides sont ignorés) */
export function toMediationPayload(form) {
    return {
        workshopName: form.workshopName.trim(),
        workshopInfo: form.workshopInfo.trim(),
        relatedProjects: form.relatedProjects,
        workshopDestinations: form.workshopDestinations
            .filter((destination) => !isBlankDestination(destination))
            .map((destination) => ({
                type: destination.type,
                dates: filled(destination.dates).sort(),
                hours: destination.hours === '' ? null : Number(destination.hours),
                place: destination.place.trim(),
                city: destination.city.trim(),
                region: destination.region.trim(),
                sections: filled(destination.sections),
                participantsNumber: destination.participantsNumber === '' ? null : Number(destination.participantsNumber),
                stakeholders: filled(destination.stakeholders),
            })),
        workshopDescription: form.workshopDescription.map((block) => block.html).filter(hasText),
    };
}

/* Résumé d'une destination dans la liste du formulaire */
export function destinationTitle(destination) {
    return [destination.type || 'Destination', destination.place.trim()].filter(Boolean).join(' — ');
}

export function destinationSubtitle(destination) {
    const dates = filled(destination.dates).sort();
    const sections = filled(destination.sections);
    const city = [destination.city.trim(), destination.region.trim() ? `(${destination.region.trim()})` : ''].filter(Boolean).join(' ');

    return [
        city,
        dates.length ? `${dates.slice(0, 3).map(formatShortDate).join(', ')}${dates.length > 3 ? ` +${dates.length - 3}` : ''}` : '',
        destination.hours !== '' ? `${String(destination.hours).replace('.', ',')} h` : '',
        sections.join(', '),
        destination.participantsNumber !== '' ? `${destination.participantsNumber} élèves` : '',
    ]
        .filter(Boolean)
        .join(' · ');
}
