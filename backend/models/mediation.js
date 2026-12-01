const mongoose = require('mongoose');
const { DESTINATION_TYPES } = require('../config/mediation');

// Une destination : un groupe (classe, public...) auprès duquel l'atelier est mené
const destinationSchema = mongoose.Schema({
    // « type » est un mot réservé de Mongoose : la forme { type: { type: String } } est nécessaire
    type: { type: String, enum: ['', ...DESTINATION_TYPES], default: '' },
    dates: { type: [Date], default: [] },
    hours: { type: Number, default: null },
    // nom de l'établissement
    place: { type: String, default: '', trim: true },
    city: { type: String, default: '', trim: true },
    // numéro de département (texte : « 2A », « 03 »...)
    region: { type: String, default: '', trim: true },
    // classes
    sections: { type: [String], default: [] },
    participantsNumber: { type: Number, default: null },
    // intervenants
    stakeholders: { type: [String], default: [] },
}, { _id: false });

const mediationSchema = mongoose.Schema(
    {
        workshopName: { type: String, required: true, trim: true },
        workshopInfo: { type: String, default: '', trim: true },
        // identifiants des projets (spectacles) autour desquels l'atelier est mené
        relatedProjects: { type: [String], default: [] },
        workshopDestinations: { type: [destinationSchema], default: [] },
        // description du projet : une suite de textes enrichis (HTML de l'éditeur Trix)
        workshopDescription: { type: [String], default: [] },
    },
    { timestamps: true }
);

module.exports = mongoose.model('Mediation', mediationSchema);
