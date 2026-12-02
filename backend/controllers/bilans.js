const mongoose = require('mongoose');
const Bilan = require('../models/bilan');

/* Brouillons de bilan artistique : toutes les routes sont réservées à l'administrateur connecté. */

const LIMITS = {
  name: 120,
  short: 200,
  note: 2000,
  logos: 12,
  excluded: 5000,
  years: 60,
  projects: 1000,
  residencyTypes: 30,
  notes: 20,
  noteTitle: 200,
  html: 20000,
};

class ValidationError extends Error {}

function fail(message) {
  throw new ValidationError(message);
}

function text(value, max, where) {
  const content = value === undefined || value === null ? '' : value;
  if (typeof content !== 'string' || content.trim().length > max) fail(`${where} : texte invalide ou trop long (${max} caractères maximum).`);
  return content.trim();
}

function ids(value, max, where) {
  const content = value === undefined || value === null ? [] : value;
  if (!Array.isArray(content) || content.length > max) fail(`${where} : liste invalide.`);
  content.forEach((id) => {
    if (typeof id !== 'string' || !mongoose.isValidObjectId(id)) fail(`${where} : identifiant invalide.`);
  });
  return [...new Set(content)];
}

// Années civiles : entiers, sans doublon, du plus ancien au plus récent
function years(value) {
  const content = value === undefined || value === null ? [] : value;
  if (!Array.isArray(content) || content.length > LIMITS.years) fail(`Années : liste invalide (${LIMITS.years} au maximum).`);
  content.forEach((year) => {
    if (!Number.isInteger(year) || year < 1900 || year > 2200) fail('Années : année invalide.');
  });
  return [...new Set(content)].sort((a, b) => a - b);
}

const PARTS = ['summary', 'shows', 'readings', 'residencies', 'mediation'];

// Parties masquées : parmi les parties connues, sans doublon
function hiddenParts(value) {
  const content = value === undefined || value === null ? [] : value;
  if (!Array.isArray(content) || content.length > PARTS.length) fail('Parties masquées : liste invalide.');
  content.forEach((part) => {
    if (!PARTS.includes(part)) fail('Parties masquées : partie inconnue.');
  });
  return [...new Set(content)];
}

// Types de résidence écartés : textes courts, sans doublon
function residencyTypes(value) {
  const content = value === undefined || value === null ? [] : value;
  if (!Array.isArray(content) || content.length > LIMITS.residencyTypes) fail('Types de résidence écartés : liste invalide.');
  return [...new Set(content.map((type) => text(type, LIMITS.short, 'Types de résidence écartés')).filter(Boolean))];
}

function validName(value) {
  if (typeof value !== 'string' || !value.trim()) fail('Le nom du brouillon est obligatoire.');
  if (value.trim().length > LIMITS.name) fail(`Le nom du brouillon est limité à ${LIMITS.name} caractères.`);
  return value.trim();
}

/* Vérifie et nettoie le contenu envoyé par l'éditeur (jamais de confiance dans le client) */
function validContent(body) {
  const cover = body.cover === undefined || body.cover === null ? {} : body.cover;
  if (typeof cover !== 'object' || Array.isArray(cover)) fail('Couverture : contenu invalide.');

  const firstPage = body.firstPage === undefined || body.firstPage === null || body.firstPage === '' ? 2 : Number(body.firstPage);
  if (!Number.isInteger(firstPage) || firstPage < 1 || firstPage > 999) fail('Numéro de la première page : nombre entier de 1 à 999.');

  const notes = body.notes === undefined || body.notes === null ? [] : body.notes;
  if (!Array.isArray(notes) || notes.length > LIMITS.notes) fail(`Textes complémentaires : ${LIMITS.notes} au maximum.`);

  return {
    cover: {
      title: text(cover.title, LIMITS.short, 'Couverture, titre'),
      subtitle: text(cover.subtitle, LIMITS.short, 'Couverture, sous-titre'),
      note: text(cover.note, LIMITS.note, 'Couverture, mention'),
      logos: ids(cover.logos, LIMITS.logos, 'Couverture, logos'),
    },
    years: years(body.years),
    firstPage,
    hiddenParts: hiddenParts(body.hiddenParts),
    excludedProjects: ids(body.excludedProjects, LIMITS.projects, 'Projets écartés'),
    excludedResidencyTypes: residencyTypes(body.excludedResidencyTypes),
    excludedMediations: ids(body.excludedMediations, LIMITS.excluded, 'Fiches écartées'),
    notes: notes.map((note, index) => {
      if (!note || typeof note !== 'object' || Array.isArray(note)) fail(`Texte complémentaire ${index + 1} : invalide.`);
      return {
        title: text(note.title, LIMITS.noteTitle, `Texte complémentaire ${index + 1}, titre`),
        html: text(note.html, LIMITS.html, `Texte complémentaire ${index + 1}`),
      };
    }),
  };
}

function respondError(res, error, fallback) {
  if (error instanceof ValidationError) return res.status(400).json({ error: error.message });
  console.error(error);
  return res.status(500).json({ error: fallback });
}

const notFound = (res) => res.status(404).json({ error: 'Bilan introuvable.' });

/* ----- liste des bilans (sans leur contenu) ----- */
exports.listBilans = async (req, res) => {
  try {
    const bilans = await Bilan.find().select('name createdAt updatedAt').sort({ updatedAt: -1 }).lean();
    return res.status(200).json(bilans);
  } catch (error) {
    return respondError(res, error, 'Erreur lors de la récupération des bilans.');
  }
};

/* ----- un bilan complet ----- */
exports.getBilan = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return notFound(res);
    const bilan = await Bilan.findById(req.params.id);
    if (!bilan) return notFound(res);
    return res.status(200).json(bilan.toObject());
  } catch (error) {
    return respondError(res, error, 'Erreur lors de la récupération du bilan.');
  }
};

/* ----- création ----- */
exports.createBilan = async (req, res) => {
  try {
    const body = req.body || {};
    const bilan = new Bilan({ name: validName(body.name), ...validContent(body) });
    await bilan.save();
    return res.status(201).json(bilan.toObject());
  } catch (error) {
    return respondError(res, error, 'Erreur lors de la création du bilan.');
  }
};

/* ----- enregistrement ----- */
exports.updateBilan = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return notFound(res);
    const body = req.body || {};
    const fields = { name: validName(body.name), ...validContent(body) };

    const bilan = await Bilan.findByIdAndUpdate(req.params.id, { $set: fields }, { new: true, runValidators: true });
    if (!bilan) return notFound(res);
    return res.status(200).json(bilan.toObject());
  } catch (error) {
    return respondError(res, error, "Erreur lors de l'enregistrement du bilan.");
  }
};

/* ----- renommer (sans renvoyer tout le contenu) ----- */
exports.renameBilan = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return notFound(res);
    const name = validName(req.body && req.body.name);
    const bilan = await Bilan.findByIdAndUpdate(req.params.id, { $set: { name } }, { new: true });
    if (!bilan) return notFound(res);
    return res.status(200).json({ _id: bilan._id, name: bilan.name, updatedAt: bilan.updatedAt });
  } catch (error) {
    return respondError(res, error, 'Erreur lors du changement de nom du bilan.');
  }
};

/* ----- duplication ("Enregistrer sous") ----- */
exports.duplicateBilan = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return notFound(res);
    const original = await Bilan.findById(req.params.id);
    if (!original) return notFound(res);

    const source = original.toObject();
    const requested = req.body && req.body.name;
    const name = requested === undefined ? `${source.name} (copie)`.slice(0, LIMITS.name) : validName(requested);

    const copy = new Bilan({
      name,
      cover: source.cover,
      years: source.years,
      firstPage: source.firstPage,
      hiddenParts: source.hiddenParts,
      excludedProjects: source.excludedProjects,
      excludedResidencyTypes: source.excludedResidencyTypes,
      excludedMediations: source.excludedMediations,
      notes: source.notes,
    });
    await copy.save();
    return res.status(201).json(copy.toObject());
  } catch (error) {
    return respondError(res, error, 'Erreur lors de la duplication du bilan.');
  }
};

/* ----- suppression ----- */
exports.deleteBilan = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return notFound(res);
    const deleted = await Bilan.findByIdAndDelete(req.params.id);
    if (!deleted) return notFound(res);
    return res.status(200).json({ message: 'Bilan supprimé.' });
  } catch (error) {
    return respondError(res, error, 'Erreur lors de la suppression du bilan.');
  }
};
