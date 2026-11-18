const mongoose = require('mongoose');

// Coordonnées de contact de la compagnie : un seul document (clé « main »), contenant la liste des blocs affichés
// dans la modale Contact du site, la newsletter et la page Contact du dossier artistique.
const contactDetailsItemSchema = mongoose.Schema({
    title: { type: String, default: '', trim: true },
    // Texte enrichi (HTML de l'éditeur Trix)
    html: { type: String, default: '' },
}, { _id: false });

const contactDetailsSchema = mongoose.Schema({
    key: { type: String, required: true, unique: true, default: 'main' },
    items: { type: [contactDetailsItemSchema], default: [] },
    updatedAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('ContactDetails', contactDetailsSchema);
