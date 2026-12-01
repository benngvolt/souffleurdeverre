const mongoose = require('mongoose');
const Mediation = require('../models/mediation');
const { CATEGORIES, DESTINATION_TYPES } = require('../config/mediation');

/* Médiations (ateliers) : tout est réservé à l'administrateur connecté (établissements, effectifs,
   noms des intervenants ne sont pas exposés publiquement). */

const LIMITS = {
  name: 200,
  info: 2000,
  destinations: 200,
  dates: 200,
  short: 200,
  region: 10,
  list: 50,
  people: 30,
  destinationInfo: 1000,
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

// Un jour { start } ou une période { start, end } (la fin ne peut pas précéder le début)
function period(value, where) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(`${where} : date invalide.`);
  const start = day(value.start, where);
  const hasEnd = value.end !== undefined && value.end !== null && value.end !== '';
  const end = hasEnd ? day(value.end, where) : null;
  if (end && end < start) fail(`${where} : la fin d’une période ne peut pas précéder son début.`);
  return { start, end: end && end.getTime() !== start.getTime() ? end : null };
}

// Intervenants : les lignes entièrement vides sont ignorées, une fonction sans nom est refusée
function people(value, where) {
  return list(value, LIMITS.people, where)
    .map((person) => {
      if (!person || typeof person !== 'object' || Array.isArray(person)) fail(`${where} : intervenant invalide.`);
      const name = text(person.name, LIMITS.short, `${where}, nom`);
      const role = text(person.role, LIMITS.short, `${where}, fonction`);
      if (!name && role) fail(`${where} : le nom d’un intervenant est manquant.`);
      return { name, role };
    })
    .filter((person) => person.name);
}

function validDestination(value, index) {
  const where = `Destination ${index + 1}`;
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(`${where} : invalide.`);

  const type = text(value.type, LIMITS.short, `${where}, type`);
  if (type && !DESTINATION_TYPES.includes(type)) fail(`${where} : type inconnu.`);

  return {
    type,
    dates: list(value.dates, LIMITS.dates, `${where}, dates`)
      .map((date) => period(date, `${where}, dates`))
      .sort((a, b) => a.start - b.start),
    hours: optionalNumber(value.hours, LIMITS.hours, `${where}, nombre d’heures`),
    partner: text(value.partner, LIMITS.short, `${where}, partenaire`),
    place: text(value.place, LIMITS.short, `${where}, établissement`),
    city: text(value.city, LIMITS.short, `${where}, ville`),
    region: text(value.region, LIMITS.region, `${where}, département`),
    sections: textList(value.sections, `${where}, classes`),
    participantsNumber: optionalNumber(value.participantsNumber, LIMITS.participants, `${where}, nombre de participants`, { integer: true }),
    participantsApprox: value.participantsApprox === true,
    stakeholders: people(value.stakeholders, `${where}, intervenants`),
    info: text(value.info, LIMITS.destinationInfo, `${where}, informations supplémentaires`),
    description: text(value.description, LIMITS.html, `${where}, description`),
  };
}

/* Vérifie et nettoie le contenu envoyé par le formulaire (jamais de confiance dans le client) */
function validMediation(body) {
  const category = text(body.category, LIMITS.short, 'Rubrique');
  if (!category) fail('La rubrique est obligatoire.');
  if (!CATEGORIES.includes(category)) fail('Rubrique inconnue.');

  const workshopName = text(body.workshopName, LIMITS.name, "Nom de l’atelier");
  if (!workshopName) fail('Le nom de l’atelier est obligatoire.');

  return {
    category,
    workshopName,
    workshopInfo: text(body.workshopInfo, LIMITS.info, 'Information supplémentaire'),
    workshopStakeholders: people(body.workshopStakeholders, 'Intervenants'),
    workshopDestinations: list(body.workshopDestinations, LIMITS.destinations, 'Destinations').map(validDestination),
    workshopDescription: text(body.workshopDescription, LIMITS.html, 'Description'),
  };
}

// exposée pour les scripts (jeu de données de test) : mêmes contrôles que l'API
exports.validMediation = validMediation;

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
    // mise à jour directe : une fiche enregistrée dans un ancien format n'a pas besoin d'être relue
    const mediation = await Mediation.findByIdAndUpdate(req.params.id, { $set: fields }, { new: true, runValidators: true });
    if (!mediation) return notFound(res);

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
