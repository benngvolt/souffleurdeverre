/* Formats de page des dossiers et bilans : A4 paysage (historique) ou A4 portrait.
   À garder identiques à ceux du frontend (frontend/src/utils/dossier/pageFormat.js). */
const PAGE_FORMATS = ['A4-RVB', 'A4-RVB-V'];
const DEFAULT_PAGE_FORMAT = 'A4-RVB';

/* Format demandé à la création : absent = paysage ; une autre valeur que celles connues est refusée. */
function requestedFormat(value) {
  if (value === undefined || value === null || value === '') return DEFAULT_PAGE_FORMAT;
  return PAGE_FORMATS.includes(value) ? value : null;
}

module.exports = { PAGE_FORMATS, DEFAULT_PAGE_FORMAT, requestedFormat };
