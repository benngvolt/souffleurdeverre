/* Données de fréquentation et d'adresse des lieux de représentation (showsList), conservées pour le bilan et les
   statistiques (jamais affichées sur le site public).

   Lieu :  isTheatre (lieu de spectacle ou non, vrai par défaut), address (rue + numéro), zipCode, country (FRANCE par défaut).
   Date :  performancesCount (nombre de représentations : horaires renseignés, 1 au minimum, calculé ici), audience ('tout public' ou 'scolaire'), puis
             - tout public : billetterie { paid, exonere, total }  (payants, exonérés / invités)
             - scolaire    : jauge { students, companions, exonere, total } (élèves, accompagnateurs, exonérés)
           `total` est toujours recalculé ici (somme des deux nombres, élèves + accompagnateurs ; les exonérés sont une information
           en plus, ils ne s'ajoutent pas au total) : on ne fait jamais confiance à la valeur reçue. */

const AUDIENCES = ['tout public', 'scolaire'];
const DEFAULT_COUNTRY = 'FRANCE';

function fail(message) {
  const error = new Error(message);
  error.status = 400;
  throw error;
}

const isEmpty = (value) => value === undefined || value === null || (typeof value === 'string' && value.trim() === '');

// Texte facultatif : vide ou absent -> undefined (le champ n'est pas enregistré)
function optionalText(value, label, max = 200) {
  if (isEmpty(value)) return undefined;
  if (typeof value !== 'string' || value.trim().length > max) fail(`${label} : texte invalide ou trop long (${max} caractères maximum).`);
  return value.trim();
}

// Nombre de personnes : entier positif ou nul ; vide -> undefined
function count(value, label) {
  if (isEmpty(value)) return undefined;
  const number = Number(value);
  if (!Number.isInteger(number) || number < 0 || number > 1000000) fail(`${label} : entier positif attendu.`);
  return number;
}

// { a, b } -> { a, b, total } ; undefined si rien n'est renseigné.
// `extra` : nombre conservé tel quel à côté, hors du total (renseigné seulement s'il est saisi)
function withTotal(source, [firstKey, secondKey], labels, extra) {
  if (!source || typeof source !== 'object') return undefined;
  const first = count(source[firstKey], labels[0]);
  const second = count(source[secondKey], labels[1]);
  const added = extra ? count(source[extra.key], extra.label) : undefined;
  if (first === undefined && second === undefined && added === undefined) return undefined;
  const result = { [firstKey]: first ?? 0, [secondKey]: second ?? 0 };
  if (added !== undefined) result[extra.key] = added;
  result.total = (first ?? 0) + (second ?? 0);
  return result;
}

// Nombre de représentations d'une date : un par horaire renseigné, avec un minimum de 1 (sans horaire, il y a quand même
// une représentation ; 1 le plus souvent, parfois 2 ou 3)
function countPerformances(times) {
  if (!Array.isArray(times)) return 1;
  const filled = times.filter((entry) => entry && typeof entry.time === 'string' && entry.time.trim() !== '').length;
  return Math.max(1, filled);
}

function cleanDate(date) {
  if (!date || typeof date !== 'object') return date;

  // la valeur reçue est ignorée : le nombre est toujours recalculé
  const { audience: rawAudience, billetterie, jauge, performancesCount, ...rest } = date;
  const audience = isEmpty(rawAudience) ? undefined : rawAudience;
  if (audience !== undefined && !AUDIENCES.includes(audience)) fail('Public concerné invalide (« tout public » ou « scolaire »).');

  const cleaned = { ...rest, performancesCount: countPerformances(rest.times) };
  if (audience) cleaned.audience = audience;

  // seul le bloc correspondant au public choisi est conservé
  if (audience === 'tout public') {
    const ticketing = withTotal(billetterie, ['paid', 'exonere'], ['Billetterie : payants', 'Billetterie : exonérés']);
    if (ticketing) cleaned.billetterie = ticketing;
  } else if (audience === 'scolaire') {
    const capacity = withTotal(jauge, ['students', 'companions'], ['Jauge : élèves', 'Jauge : accompagnateurs'], { key: 'exonere', label: 'Jauge : exonérés' });
    if (capacity) cleaned.jauge = capacity;
  }

  return cleaned;
}

function cleanShow(show) {
  if (!show || typeof show !== 'object') return show;

  const { isTheatre, address, zipCode, country, dates, ...rest } = show;
  const cleaned = { ...rest, dates: Array.isArray(dates) ? dates.map(cleanDate) : dates };

  // « lieu de spectacle » : vrai par défaut (seul un false explicite le désactive)
  cleaned.isTheatre = !(isTheatre === false || isTheatre === 'false');

  const street = optionalText(address, 'Adresse');
  const zip = optionalText(zipCode, 'Code postal', 20);
  if (street) cleaned.address = street;
  if (zip) cleaned.zipCode = zip;
  // pays : FRANCE si rien n'est envoyé ; un champ volontairement vidé reste vide
  cleaned.country = country === undefined || country === null ? DEFAULT_COUNTRY : optionalText(country, 'Pays', 100) || '';

  return cleaned;
}

/* showsList envoyée par le formulaire -> même liste, avec les nouvelles données contrôlées (lève une erreur 400 sinon) */
function cleanShowsList(showsList) {
  if (!Array.isArray(showsList)) return showsList;
  return showsList.map(cleanShow);
}

module.exports = { cleanShowsList, countPerformances, AUDIENCES, DEFAULT_COUNTRY };
