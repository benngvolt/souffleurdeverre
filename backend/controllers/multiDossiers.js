const mongoose = require('mongoose');
const MultiDossier = require('../models/multiDossier');
const { requestedFormat } = require('../config/pageFormat');
// même classe d'erreur que les dossiers simples : leurs contrôles de textes lèvent la même exception
const { validOverrides, validContent: validDossierContent, ValidationError } = require('./dossiers');

/* Dossiers artistiques multi-projets : toutes les routes sont réservées à l'administrateur connecté. */

const LIMITS = { name: 120, short: 200, note: 2000, logos: 12, entries: 60 };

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

function validName(value) {
  if (typeof value !== 'string' || !value.trim()) fail('Le nom du brouillon est obligatoire.');
  if (value.trim().length > LIMITS.name) fail(`Le nom du brouillon est limité à ${LIMITS.name} caractères.`);
  return value.trim();
}

/* Vérifie et nettoie le contenu envoyé par l'éditeur (jamais de confiance dans le client) */
function validContent(body) {
  const cover = body.cover === undefined || body.cover === null ? {} : body.cover;
  if (typeof cover !== 'object' || Array.isArray(cover)) fail('Couverture : contenu invalide.');

  const entries = body.entries === undefined || body.entries === null ? [] : body.entries;
  if (!Array.isArray(entries) || entries.length > LIMITS.entries) fail(`Un dossier multi-projets est limité à ${LIMITS.entries} projets.`);

  const seen = new Set();
  const cleaned = entries.map((entry, index) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) fail(`Projet ${index + 1} : invalide.`);
    if (typeof entry.project !== 'string' || !mongoose.isValidObjectId(entry.project)) fail(`Projet ${index + 1} : projet invalide.`);
    if (seen.has(entry.project)) fail(`Projet ${index + 1} : ce projet figure déjà dans le dossier.`);
    seen.add(entry.project);

    const hasDraft = entry.draft !== undefined && entry.draft !== null && entry.draft !== '';
    if (hasDraft && (typeof entry.draft !== 'string' || !mongoose.isValidObjectId(entry.draft))) fail(`Projet ${index + 1} : brouillon invalide.`);
    // dossier modifié du projet : mêmes contrôles qu'un brouillon de dossier
    let custom = null;
    if (entry.custom !== undefined && entry.custom !== null) {
      if (typeof entry.custom !== 'object' || Array.isArray(entry.custom)) fail(`Projet ${index + 1} : dossier modifié invalide.`);
      custom = validDossierContent(entry.custom);
      if (custom.generic === undefined) delete custom.generic;
      if (custom.overrides === undefined) delete custom.overrides;
    }

    return { project: entry.project, draft: hasDraft ? entry.draft : null, custom };
  });

  // seuls les textes de la compagnie et du contact se modifient dans un dossier multi-projets
  const rawOverrides = body.overrides === undefined || body.overrides === null ? {} : body.overrides;
  if (typeof rawOverrides !== 'object' || Array.isArray(rawOverrides)) fail('Textes modifiés : contenu invalide.');
  const picked = {};
  if (rawOverrides.company !== undefined && rawOverrides.company !== null) picked.company = rawOverrides.company;
  if (rawOverrides.contact !== undefined && rawOverrides.contact !== null) picked.contact = rawOverrides.contact;

  return {
    cover: {
      title: text(cover.title, LIMITS.short, 'Couverture, titre'),
      subtitle: text(cover.subtitle, LIMITS.short, 'Couverture, sous-titre'),
      note: text(cover.note, LIMITS.note, 'Couverture, mention'),
      logos: ids(cover.logos, LIMITS.logos, 'Couverture, logos'),
    },
    entries: cleaned,
    overrides: validOverrides(picked),
  };
}

function respondError(res, error, fallback) {
  if (error instanceof ValidationError) return res.status(400).json({ error: error.message });
  console.error(error);
  return res.status(500).json({ error: fallback });
}

const notFound = (res) => res.status(404).json({ error: 'Dossier introuvable.' });

/* ----- liste (sans le contenu) ----- */
exports.listMultiDossiers = async (req, res) => {
  try {
    const items = await MultiDossier.find().select('name format createdAt updatedAt entries').sort({ updatedAt: -1 }).lean();
    return res.status(200).json(items.map((item) => ({ ...item, entries: (item.entries || []).length })));
  } catch (error) {
    return respondError(res, error, 'Erreur lors de la récupération des dossiers.');
  }
};

/* ----- un dossier complet ----- */
exports.getMultiDossier = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return notFound(res);
    const item = await MultiDossier.findById(req.params.id);
    if (!item) return notFound(res);
    return res.status(200).json(item.toObject());
  } catch (error) {
    return respondError(res, error, 'Erreur lors de la récupération du dossier.');
  }
};

/* ----- création ----- */
exports.createMultiDossier = async (req, res) => {
  try {
    const body = req.body || {};
    const format = requestedFormat(body.format);
    if (!format) fail('Format de page invalide.');
    const item = new MultiDossier({ name: validName(body.name), format, ...validContent(body) });
    await item.save();
    return res.status(201).json(item.toObject());
  } catch (error) {
    return respondError(res, error, 'Erreur lors de la création du dossier.');
  }
};

/* ----- enregistrement ----- */
exports.updateMultiDossier = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return notFound(res);
    const body = req.body || {};
    const fields = { name: validName(body.name), ...validContent(body) };

    const item = await MultiDossier.findByIdAndUpdate(req.params.id, { $set: fields }, { new: true, runValidators: true });
    if (!item) return notFound(res);
    return res.status(200).json(item.toObject());
  } catch (error) {
    return respondError(res, error, "Erreur lors de l'enregistrement du dossier.");
  }
};

/* ----- renommer (sans renvoyer tout le contenu) ----- */
exports.renameMultiDossier = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return notFound(res);
    const name = validName(req.body && req.body.name);
    const item = await MultiDossier.findByIdAndUpdate(req.params.id, { $set: { name } }, { new: true });
    if (!item) return notFound(res);
    return res.status(200).json({ _id: item._id, name: item.name, updatedAt: item.updatedAt });
  } catch (error) {
    return respondError(res, error, 'Erreur lors du changement de nom du dossier.');
  }
};

/* ----- duplication ("Enregistrer sous") ----- */
exports.duplicateMultiDossier = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return notFound(res);
    const original = await MultiDossier.findById(req.params.id);
    if (!original) return notFound(res);

    const source = original.toObject();
    const requested = req.body && req.body.name;
    const name = requested === undefined ? `${source.name} (copie)`.slice(0, LIMITS.name) : validName(requested);

    const copy = new MultiDossier({ name, format: source.format, cover: source.cover, entries: source.entries, overrides: source.overrides });
    await copy.save();
    return res.status(201).json(copy.toObject());
  } catch (error) {
    return respondError(res, error, 'Erreur lors de la duplication du dossier.');
  }
};

/* ----- suppression ----- */
exports.deleteMultiDossier = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return notFound(res);
    const deleted = await MultiDossier.findByIdAndDelete(req.params.id);
    if (!deleted) return notFound(res);
    return res.status(200).json({ message: 'Dossier supprimé.' });
  } catch (error) {
    return respondError(res, error, 'Erreur lors de la suppression du dossier.');
  }
};
