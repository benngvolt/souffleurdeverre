const mongoose = require('mongoose');
const Mediation = require('../models/mediation');
const { DESTINATION_TYPES } = require('../config/mediation');

/* Médiations (ateliers) : tout est réservé à l'administrateur connecté (établissements, effectifs,
   noms des intervenants ne sont pas exposés publiquement). */

const LIMITS = {
  name: 200,
  info: 2000,
  projects: 100,
  destinations: 200,
  dates: 200,
  short: 200,
  region: 10,
  list: 50,
  descriptions: 30,
  html: 20000,
  hours: 100000,
  participants: 100000,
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

function list(value, max, where) {
  const content = value === undefined || value === null ? [] : value;
  if (!Array.isArray(content) || content.length > max) fail(`${where} : liste invalide (${max} éléments maximum).`);
  return content;
}

// Liste de textes courts : les lignes vides sont ignorées
function textList(value, where) {
  return list(value, LIMITS.list, where)
    .map((item) => text(item, LIMITS.short, where))
    .filter(Boolean);
}

// Nombre positif facultatif (champ vide = null)
function optionalNumber(value, max, where, { integer = false } = {}) {
  if (value === undefined || value === null || value === '') return null;
  const number = typeof value === 'number' || typeof value === 'string' ? Number(value) : NaN;
  if (!Number.isFinite(number) || number < 0 || number > max || (integer && !Number.isInteger(number))) {
    fail(`${where} : nombre ${integer ? 'entier ' : ''}invalide.`);
  }
  return number;
}

// Date « AAAA-MM-JJ » réelle, enregistrée à minuit UTC
function day(value, where) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) fail(`${where} : date invalide.`);
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) fail(`${where} : date invalide.`);
  return date;
}

function validDestination(value, index) {
  const where = `Destination ${index + 1}`;
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(`${where} : invalide.`);

  const type = text(value.type, LIMITS.short, `${where}, type`);
  if (type && !DESTINATION_TYPES.includes(type)) fail(`${where} : type inconnu.`);

  return {
    type,
    dates: list(value.dates, LIMITS.dates, `${where}, dates`)
      .filter((date) => date !== '' && date !== null)
      .map((date) => day(date, `${where}, dates`))
      .sort((a, b) => a - b),
    hours: optionalNumber(value.hours, LIMITS.hours, `${where}, nombre d’heures`),
    place: text(value.place, LIMITS.short, `${where}, établissement`),
    city: text(value.city, LIMITS.short, `${where}, ville`),
    region: text(value.region, LIMITS.region, `${where}, département`),
    sections: textList(value.sections, `${where}, classes`),
    participantsNumber: optionalNumber(value.participantsNumber, LIMITS.participants, `${where}, nombre d’élèves`, { integer: true }),
    stakeholders: textList(value.stakeholders, `${where}, intervenants`),
  };
}

/* Vérifie et nettoie le contenu envoyé par le formulaire (jamais de confiance dans le client) */
function validMediation(body) {
  const workshopName = text(body.workshopName, LIMITS.name, "Nom de l’atelier");
  if (!workshopName) fail('Le nom de l’atelier est obligatoire.');

  const relatedProjects = list(body.relatedProjects, LIMITS.projects, 'Spectacles').map((id) => {
    if (typeof id !== 'string' || !mongoose.isValidObjectId(id)) fail('Spectacles : projet invalide.');
    return id;
  });

  return {
    workshopName,
    workshopInfo: text(body.workshopInfo, LIMITS.info, 'Information supplémentaire'),
    relatedProjects: [...new Set(relatedProjects)],
    workshopDestinations: list(body.workshopDestinations, LIMITS.destinations, 'Destinations').map(validDestination),
    workshopDescription: list(body.workshopDescription, LIMITS.descriptions, 'Description')
      .map((html) => text(html, LIMITS.html, 'Description'))
      .filter(Boolean),
  };
}

function respondError(res, error, fallback) {
  if (error instanceof ValidationError) return res.status(400).json({ error: error.message });
  console.error(error);
  return res.status(500).json({ error: fallback });
}

const notFound = (res) => res.status(404).json({ error: 'Médiation introuvable.' });

/*----------------------------
----- GET ALL MEDIATIONS -----
----------------------------*/

exports.getAllMediations = async (req, res) => {
  try {
    const mediations = await Mediation.find().sort({ workshopName: 1 }).collation({ locale: 'fr', strength: 1 }).lean();
    return res.status(200).json(mediations);
  } catch (error) {
    return respondError(res, error, 'Erreur lors de la récupération des médiations.');
  }
};

/*--------------------------
----- CREATE MEDIATION -----
--------------------------*/

exports.createMediation = async (req, res) => {
  try {
    const mediation = new Mediation(validMediation(req.body || {}));
    await mediation.save();
    return res.status(201).json(mediation.toObject());
  } catch (error) {
    return respondError(res, error, 'Erreur lors de la création de la médiation.');
  }
};

/*--------------------------
----- UPDATE MEDIATION -----
--------------------------*/

exports.updateOneMediation = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return notFound(res);
    const fields = validMediation(req.body || {});
    const mediation = await Mediation.findById(req.params.id);
    if (!mediation) return notFound(res);

    mediation.set(fields);
    await mediation.save();
    return res.status(200).json(mediation.toObject());
  } catch (error) {
    return respondError(res, error, 'Erreur lors de la mise à jour de la médiation.');
  }
};

/*--------------------------
----- DELETE MEDIATION -----
--------------------------*/

exports.deleteOneMediation = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return notFound(res);
    const deleted = await Mediation.findByIdAndDelete(req.params.id);
    if (!deleted) return notFound(res);
    return res.status(200).json({ message: 'Médiation supprimée !' });
  } catch (error) {
    return respondError(res, error, 'Erreur lors de la suppression de la médiation.');
  }
};
