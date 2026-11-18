const ContactDetails = require('../models/contactDetails');
const { DEFAULT_CONTACT_DETAILS } = require('../config/contactDetailsDefaults');

/* Coordonnées de contact : lecture publique (modale Contact du site, newsletter), modification réservée à l'administrateur. */

const KEY = 'main';
const LIMITS = { items: 30, title: 120, html: 5000 };

class ValidationError extends Error {}

function fail(message) {
  throw new ValidationError(message);
}

function validItems(value) {
  if (!Array.isArray(value)) fail('La liste des coordonnées est invalide.');
  if (value.length > LIMITS.items) fail(`La liste est limitée à ${LIMITS.items} blocs.`);

  return value.map((item, index) => {
    const where = `Bloc ${index + 1}`;
    if (!item || typeof item !== 'object') fail(`${where} : invalide.`);

    const title = item.title === undefined || item.title === null ? '' : item.title;
    const html = item.html === undefined || item.html === null ? '' : item.html;
    if (typeof title !== 'string' || title.trim().length > LIMITS.title) fail(`${where} : titre limité à ${LIMITS.title} caractères.`);
    if (typeof html !== 'string' || html.length > LIMITS.html) fail(`${where} : texte limité à ${LIMITS.html} caractères.`);
    if (!title.trim() && !html.trim()) fail(`${where} : le titre et le texte sont vides.`);

    return { title: title.trim(), html };
  });
}

function toResponse(doc) {
  if (!doc) return { items: DEFAULT_CONTACT_DETAILS.map((item) => ({ ...item })), updatedAt: null, isDefault: true };

  return {
    items: (doc.items || []).map((item) => ({ title: item.title || '', html: item.html || '' })),
    updatedAt: doc.updatedAt || null,
    isDefault: false,
  };
}

/*-----------------------------
----- GET CONTACT DETAILS ------
-----------------------------*/

exports.getContactDetails = async (req, res) => {
  try {
    const doc = await ContactDetails.findOne({ key: KEY }).lean();
    return res.status(200).json(toResponse(doc));
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: 'Impossible de charger les coordonnées de contact.' });
  }
};

/*--------------------------------
----- UPDATE CONTACT DETAILS ------
--------------------------------*/

exports.updateContactDetails = async (req, res) => {
  try {
    const items = validItems((req.body || {}).items);
    const doc = await ContactDetails.findOneAndUpdate(
      { key: KEY },
      { $set: { items, updatedAt: new Date() }, $setOnInsert: { key: KEY } },
      { upsert: true, new: true, lean: true }
    );
    return res.status(200).json(toResponse(doc));
  } catch (error) {
    if (error instanceof ValidationError) return res.status(400).json({ message: error.message });
    console.error(error);
    return res.status(500).json({ message: "Impossible d'enregistrer les coordonnées de contact." });
  }
};
