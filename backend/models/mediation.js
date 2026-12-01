const mongoose = require('mongoose');
const { CATEGORIES, DESTINATION_TYPES } = require('../config/mediation');

// Une personne qui intervient : nom et fonction (« Julien Rocha », « Auteur, metteur en scène »)
const personSchema = mongoose.Schema({
    name: { type: String, required: true, trim: true },
    role: { type: String, default: '', trim: true },
}, { _id: false });

// Un jour (fin vide) ou une période (du début à la fin incluse)
const dateSchema = mongoose.Schema({
    start: { type: Date, required: true },
    end: { type: Date, default: null },
}, { _id: false });

// Une destination : un groupe (classe, public...) auprès duquel l'atelier est mené, sur une ou plusieurs dates
const destinationSchema = mongoose.Schema({
    // « type » est un mot réservé de Mongoose : la forme { type: { type: String } } est nécessaire
    type: { type: String, enum: ['', ...DESTINATION_TYPES], default: '' },
    dates: { type: [dateSchema], default: [] },
    hours: { type: Number, default: null },
    // partenaire ou dispositif (« partenariat Le Caméléon », « Notre école, faisons-là ensemble »)
    partner: { type: String, default: '', trim: true },
    // nom de l'établissement
    place: { type: String, default: '', trim: true },
    city: { type: String, default: '', trim: true },
    // numéro de département (texte : « 2A », « 03 »...)
    region: { type: String, default: '', trim: true },
    // classes ou groupes
    sections: { type: [String], default: [] },
    participantsNumber: { type: Number, default: null },
    participantsApprox: { type: Boolean, default: false },
    // intervenants de cette destination (s'il y en a, ils remplacent ceux de l'atelier)
    stakeholders: { type: [personSchema], default: [] },
    // informations supplémentaires : précisions sur les heures, reconduction, intitulé...
    info: { type: String, default: '', trim: true },
    // description propre à cette destination : texte enrichi (HTML de l'éditeur Trix)
    description: { type: String, default: '' },
}, { _id: false });

const mediationSchema = mongoose.Schema(
    {
        // rubrique du bilan artistique (vide : fiche enregistrée avant l'ajout des rubriques)
        category: { type: String, enum: ['', ...CATEGORIES], default: '' },
        // titre du groupe d'ateliers : plusieurs fiches de même nom sont regroupées dans le bilan
        workshopName: { type: String, required: true, trim: true },
        workshopInfo: { type: String, default: '', trim: true },
        // intervenants de l'atelier (repris par les destinations qui n'ont pas les leurs)
        workshopStakeholders: { type: [personSchema], default: [] },
        workshopDestinations: { type: [destinationSchema], default: [] },
        // description du projet : un seul texte enrichi (HTML de l'éditeur Trix)
        workshopDescription: { type: String, default: '' },
    },
    { timestamps: true }
);

module.exports = mongoose.model('Mediation', mediationSchema);
