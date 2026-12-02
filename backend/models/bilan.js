const mongoose = require('mongoose');

/* Brouillon de bilan artistique (générateur de bilan du back-office).

   On n'enregistre que les choix faits dans l'éditeur : couverture, années, fiches de médiation écartées et
   textes complémentaires. Le contenu des fiches (dates, lieux, descriptions...) est relu depuis l'onglet
   ATELIERS & MÉDIATIONS à chaque ouverture : le bilan est donc toujours à jour. */

const coverSchema = new mongoose.Schema(
  {
    title: { type: String, default: '' },
    subtitle: { type: String, default: '' },
    note: { type: String, default: '' },
    // logos du site (partenaires) affichés en bas de la couverture, dans cet ordre
    logos: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Logo' }], default: [] },
  },
  { _id: false }
);

const noteSchema = new mongoose.Schema(
  {
    title: { type: String, default: '' },
    html: { type: String, default: '' },
  },
  { _id: false }
);

const bilanSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    cover: { type: coverSchema, default: () => ({}) },
    // années (civiles) du bilan : seules les destinations ayant au moins une date dans l'une de ces années sont reprises ;
    // elles s'inscrivent dans le titre (« BILAN ARTISTIQUE 2025 - 2026 »). Vide : toutes les années.
    years: { type: [Number], default: [] },
    // numéro de la première page après la couverture (le bilan peut faire suite à d'autres parties)
    firstPage: { type: Number, default: 2, min: 1, max: 999 },
    // parties du bilan masquées : 'summary' (sommaire), 'shows' (création / diffusion des spectacles), 'readings' (lectures
    // théâtralisées), 'residencies' (résidences), 'mediation' (médiation et transmission)
    hiddenParts: { type: [{ type: String, enum: ['summary', 'shows', 'readings', 'residencies', 'mediation'] }], default: [] },
    // projets écartés des spectacles, lectures et résidences, et types de résidence écartés
    excludedProjects: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Project' }], default: [] },
    excludedResidencyTypes: { type: [String], default: [] },
    excludedMediations: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Mediation' }], default: [] },
    notes: { type: [noteSchema], default: [] },
    schemaVersion: { type: Number, default: 1 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Bilan', bilanSchema);
