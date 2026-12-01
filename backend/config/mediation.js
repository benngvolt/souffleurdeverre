/* Rubriques d'une médiation, dans l'ordre du bilan artistique, et types de lieu d'une destination
   (à garder identiques à ceux du frontend : utils/mediations.js) */
const CATEGORIES = [
  'autour des spectacles',
  'public scolaire',
  'public hors temps scolaire',
  'public universitaire',
  'public amateur',
  'public professionnel',
];

const DESTINATION_TYPES = ['maternelle', 'élémentaire', 'collège', 'lycée', 'université', 'structure culturelle', 'autre'];

module.exports = { CATEGORIES, DESTINATION_TYPES };
