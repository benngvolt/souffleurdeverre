const mongoose = require('mongoose');
const { PAGE_FORMATS, DEFAULT_PAGE_FORMAT } = require('../config/pageFormat');

/* Brouillon de dossier artistique (générateur de dossier du back-office).

   On n'enregistre que ce qui est modifiable dans l'éditeur : photo de couverture, pages de la partie
   centrale et ordre des biographies. Le reste (infos et distribution, calendrier, textes des
   biographies, logos) est recalculé depuis le projet à l'ouverture. */

const photoSchema = new mongoose.Schema(
  {
    imageUrl: { type: String, default: '' },
    // cadrage de la photo dans son cadre, en % (50 = centré)
    x: { type: Number, default: 50 },
    y: { type: Number, default: 50 },
  },
  { _id: false }
);

const pageSchema = new mongoose.Schema(
  {
    pageId: { type: String, required: true },
    type: { type: String, enum: ['text', 'photos'], required: true },
    // page texte
    title: { type: String, default: '' },
    html: { type: String, default: '' },
    align: { type: String, enum: ['top', 'center', 'bottom'], default: 'top' },
    // page photo : disposition des photos et emplacements (1, 2 ou 3 selon la disposition)
    layout: {
      type: String,
      enum: ['three-bottom', 'three-left', 'two-stacked', 'two-columns', 'one'],
      default: 'three-bottom',
    },
    slots: { type: [photoSchema], default: [] },
  },
  { _id: false }
);

// Page « Infos et distribution » : titre, accroche et lignes (intitulé / valeur), modifiables dans l'éditeur.
// Absent des anciens brouillons : l'éditeur reprend alors les données du projet.
const genericRowSchema = new mongoose.Schema(
  {
    label: { type: String, default: '' },
    value: { type: String, default: '' },
    // ligne blanche avant cette ligne
    gap: { type: Boolean, default: false },
  },
  { _id: false }
);

const genericSchema = new mongoose.Schema(
  {
    title: { type: String, default: '' },
    tagline: { type: String, default: '' },
    rows: { type: [genericRowSchema], default: [] },
  },
  { _id: false }
);

// Textes modifiés pour ce dossier. Chaque section est facultative : absente, elle suit les données du projet
// (couverture, équipe, calendrier), les textes fixes de la compagnie, ou les crédits du site (page contact).
const overridesSchema = new mongoose.Schema(
  {
    cover: {
      type: new mongoose.Schema(
        {
          title: { type: String, default: '' },
          credits: { type: [new mongoose.Schema({ label: String, value: String }, { _id: false })], default: [] },
          notes: { type: [String], default: [] },
        },
        { _id: false }
      ),
      default: undefined,
    },
    team: {
      type: [new mongoose.Schema({ bioId: String, name: String, role: String, html: String }, { _id: false })],
      default: undefined,
    },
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
    calendar: {
      type: [
        new mongoose.Schema(
          {
            type: { type: String, default: '' },
            items: {
              type: [new mongoose.Schema({ dates: String, lines: { type: [String], default: [] } }, { _id: false })],
              default: [],
            },
          },
          { _id: false }
        ),
      ],
      default: undefined,
    },
    contact: {
      type: [new mongoose.Schema({ title: String, html: String }, { _id: false })],
      default: undefined,
    },
  },
  { _id: false }
);

const dossierSchema = new mongoose.Schema(
  {
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    format: { type: String, enum: PAGE_FORMATS, default: DEFAULT_PAGE_FORMAT },
    cover: { type: photoSchema, default: () => ({}) },
    generic: { type: genericSchema, default: undefined },
    overrides: { type: overridesSchema, default: undefined },
    middle: { type: [pageSchema], default: [] },
    teamOrder: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Biography' }], default: [] },
    // permet de faire évoluer le format des brouillons plus tard
    schemaVersion: { type: Number, default: 1 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Dossier', dossierSchema);
