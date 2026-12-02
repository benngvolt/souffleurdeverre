const mongoose = require('mongoose');
const { PAGE_FORMATS, DEFAULT_PAGE_FORMAT } = require('../config/pageFormat');

/* Dossier artistique MULTI-PROJETS (générateur de dossier artistique du back-office).

   Il assemble plusieurs dossiers de projets : couverture « dossiers artistiques », sommaire, puis, pour chaque projet,
   son dossier (couverture, infos et distribution, descriptions et photos, calendrier), enfin la présentation de la
   compagnie et la page contact, une seule fois. On n'enregistre que les choix : la couverture, les projets (dans
   l'ordre) et, pour chacun, le brouillon de dossier retenu (vide : données actuelles du projet), ainsi que les
   textes modifiés de la compagnie et du contact. Le contenu des projets est relu à chaque ouverture. */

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

const entrySchema = new mongoose.Schema(
  {
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
    // brouillon de dossier de ce projet ; vide : le dossier est construit d'après les données actuelles du projet
    draft: { type: mongoose.Schema.Types.ObjectId, ref: 'Dossier', default: null },
    // dossier de ce projet modifié dans le dossier multi-projets (même contenu qu'un brouillon de dossier : couverture,
    // infos et distribution, pages, calendrier). Il remplace alors le brouillon ou les données du projet. Contrôlé à
    // l'enregistrement par les mêmes règles que les brouillons.
    custom: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { _id: false }
);

// Textes modifiés pour ce dossier (comme dans un dossier simple). Absents : textes d'origine.
const overridesSchema = new mongoose.Schema(
  {
    company: {
      type: new mongoose.Schema(
        {
          title: { type: String, default: '' },
          paragraphs: { type: [String], default: [] },
          quote: { type: String, default: '' },
          signature: { type: String, default: '' },
          photoCredit: { type: String, default: '' },
        },
        { _id: false }
      ),
      default: undefined,
    },
    contact: {
      type: [new mongoose.Schema({ title: String, html: String }, { _id: false })],
      default: undefined,
    },
  },
  { _id: false }
);

const multiDossierSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    // A4 paysage ('A4-RVB') ou portrait ('A4-RVB-V') : choisi à la création, ne change plus ensuite
    format: { type: String, enum: PAGE_FORMATS, default: DEFAULT_PAGE_FORMAT },
    cover: { type: coverSchema, default: () => ({}) },
    entries: { type: [entrySchema], default: [] },
    overrides: { type: overridesSchema, default: undefined },
    schemaVersion: { type: Number, default: 1 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('MultiDossier', multiDossierSchema);
