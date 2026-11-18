const mongoose = require('mongoose');

// Crédits et contact de la compagnie : un seul document (clé « main »), contenant la liste des blocs affichés
// dans la modale Contact du site et sur la page Contact du dossier artistique.
const creditsItemSchema = mongoose.Schema({
    title: { type: String, default: '', trim: true },
    // Texte enrichi (HTML de l'éditeur Trix)
    html: { type: String, default: '' },
    showOnSite: { type: Boolean, default: true },
    showInDossier: { type: Boolean, default: true },
}, { _id: false });

const creditsSchema = mongoose.Schema({
    key: { type: String, required: true, unique: true, default: 'main' },
    items: { type: [creditsItemSchema], default: [] },
    updatedAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('Credits', creditsSchema);
