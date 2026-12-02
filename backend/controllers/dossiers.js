const mongoose = require('mongoose');
const sharp = require('sharp');
const Dossier = require('../models/dossier');
const { bucket } = require('../config/storage');
const { requestedFormat } = require('../config/pageFormat');

/* Brouillons de dossier artistique : toutes les routes sont réservées à l'administrateur connecté
   (jamais exposées publiquement). */

const LIMITS = {
  name: 120,
  pages: 60,
  title: 200,
  html: 60000,
  url: 1000,
  teamMembers: 200,
  genericRows: 100,
  genericLabel: 200,
  genericValue: 2000,
  tagline: 1000,
  short: 200,
  line: 1000,
  longText: 5000,
  list: 30,
  coverCredits: 10,
  paragraphs: 10,
  calendarGroups: 10,
  calendarItems: 100,
  calendarLines: 10,
};
const PAGE_TYPES = ['text', 'photos'];
const ALIGNS = ['top', 'center', 'bottom'];
// Dispositions d'une page photo -> nombre de photos
const LAYOUT_COUNTS = { 'three-bottom': 3, 'three-left': 3, 'two-stacked': 2, 'two-columns': 2, one: 1 };
const DEFAULT_LAYOUT = 'three-bottom';

class ValidationError extends Error {}

function fail(message) {
  throw new ValidationError(message);
}

function validPhoto(value, where) {
  if (!value || typeof value !== 'object') fail(`${where} : photo invalide.`);
  const imageUrl = value.imageUrl === undefined || value.imageUrl === null ? '' : value.imageUrl;
  if (typeof imageUrl !== 'string' || imageUrl.length > LIMITS.url) fail(`${where} : adresse de photo invalide.`);
  if (imageUrl && !/^https?:\/\//i.test(imageUrl)) fail(`${where} : adresse de photo invalide.`);

  const clamp = (n) => {
    const number = Number(n);
    return Number.isFinite(number) ? Math.min(100, Math.max(0, number)) : 50;
  };

  return { imageUrl, x: clamp(value.x), y: clamp(value.y) };
}

function validName(value) {
  if (typeof value !== 'string' || !value.trim()) fail('Le nom du brouillon est obligatoire.');
  if (value.trim().length > LIMITS.name) fail(`Le nom du brouillon est limité à ${LIMITS.name} caractères.`);
  return value.trim();
}

/* Page « Infos et distribution » (facultative : absente des anciens brouillons) */
function validGeneric(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail('Infos et distribution : contenu invalide.');

  const text = (field, max, where) => {
    const content = field === undefined || field === null ? '' : field;
    if (typeof content !== 'string' || content.length > max) fail(`Infos et distribution : ${where} invalide ou trop long (${max} caractères maximum).`);
    return content;
  };

  const title = text(value.title, LIMITS.title, 'le titre');
  const tagline = text(value.tagline, LIMITS.tagline, "l'accroche");

  if (!Array.isArray(value.rows)) fail('Infos et distribution : la liste des lignes est invalide.');
  if (value.rows.length > LIMITS.genericRows) fail(`Infos et distribution : ${LIMITS.genericRows} lignes au maximum.`);

  const rows = value.rows.map((row, index) => {
    if (!row || typeof row !== 'object') fail(`Infos et distribution, ligne ${index + 1} : ligne invalide.`);
    return {
      label: text(row.label, LIMITS.genericLabel, `l'intitulé de la ligne ${index + 1}`),
      value: text(row.value, LIMITS.genericValue, `le texte de la ligne ${index + 1}`),
      gap: Boolean(row.gap),
    };
  });

  return { title, tagline, rows };
}

/* Textes modifiés pour ce dossier (facultatifs, section par section) */
function validOverrides(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail('Textes modifiés : contenu invalide.');

  const text = (field, max, where) => {
    const content = field === undefined || field === null ? '' : field;
    if (typeof content !== 'string' || content.length > max) fail(`${where} : texte invalide ou trop long (${max} caractères maximum).`);
    return content;
  };
  const list = (field, max, where) => {
    const content = field === undefined || field === null ? [] : field;
    if (!Array.isArray(content) || content.length > max) fail(`${where} : liste invalide (${max} éléments maximum).`);
    return content;
  };
  const object = (field, where) => {
    if (!field || typeof field !== 'object' || Array.isArray(field)) fail(`${where} : contenu invalide.`);
    return field;
  };

  const result = {};

  if (value.cover !== undefined && value.cover !== null) {
    const cover = object(value.cover, 'Couverture');
    result.cover = {
      title: text(cover.title, LIMITS.title, 'Couverture, titre'),
      credits: list(cover.credits, LIMITS.coverCredits, 'Couverture, mentions').map((credit) => {
        const item = object(credit, 'Couverture, mention');
        return { label: text(item.label, LIMITS.short, 'Couverture, intitulé'), value: text(item.value, LIMITS.short, 'Couverture, nom') };
      }),
      notes: list(cover.notes, LIMITS.coverCredits, 'Couverture, notes').map((note) => text(note, LIMITS.line, 'Couverture, note')),
    };
  }

  if (value.team !== undefined && value.team !== null) {
    const seen = new Set();
    result.team = list(value.team, LIMITS.teamMembers, 'Équipe').map((member) => {
      const item = object(member, 'Équipe');
      if (!mongoose.isValidObjectId(item.bioId)) fail('Équipe : biographie invalide.');
      const bioId = String(item.bioId);
      if (seen.has(bioId)) fail('Équipe : biographie en double.');
      seen.add(bioId);
      return {
        bioId,
        name: text(item.name, LIMITS.short, 'Équipe, nom'),
        role: text(item.role, LIMITS.short, 'Équipe, fonction'),
        html: text(item.html, LIMITS.longText, 'Équipe, biographie'),
      };
    });
  }

  if (value.company !== undefined && value.company !== null) {
    const company = object(value.company, 'La compagnie');
    result.company = {
      title: text(company.title, LIMITS.title, 'La compagnie, titre'),
      paragraphs: list(company.paragraphs, LIMITS.paragraphs, 'La compagnie, paragraphes').map((paragraph) =>
        text(paragraph, LIMITS.longText, 'La compagnie, paragraphe')
      ),
      quote: text(company.quote, LIMITS.longText, 'La compagnie, citation'),
      signature: text(company.signature, LIMITS.short, 'La compagnie, signature'),
      photoCredit: text(company.photoCredit, LIMITS.short, 'La compagnie, crédit photo'),
    };
  }

  if (value.calendar !== undefined && value.calendar !== null) {
    result.calendar = list(value.calendar, LIMITS.calendarGroups, 'Calendrier').map((group) => {
      const entry = object(group, 'Calendrier');
      return {
        type: text(entry.type, LIMITS.short, 'Calendrier, intitulé'),
        items: list(entry.items, LIMITS.calendarItems, 'Calendrier, dates').map((item) => {
          const row = object(item, 'Calendrier, ligne');
          return {
            dates: text(row.dates, LIMITS.short, 'Calendrier, dates'),
            lines: list(row.lines, LIMITS.calendarLines, 'Calendrier, lignes').map((line) => text(line, LIMITS.line, 'Calendrier, ligne')),
          };
        }),
      };
    });
  }

  if (value.contact !== undefined && value.contact !== null) {
    result.contact = list(value.contact, LIMITS.list, 'Contact').map((item) => {
      const row = object(item, 'Contact');
      return { title: text(row.title, LIMITS.short, 'Contact, titre'), html: text(row.html, LIMITS.longText, 'Contact, texte') };
    });
  }

  return result;
}

/* Vérifie et nettoie le contenu envoyé par l'éditeur (jamais de confiance dans le client) */
function validContent(body) {
  const cover = validPhoto(body.cover || {}, 'Couverture');

  if (!Array.isArray(body.middle)) fail('La partie centrale est invalide.');
  if (body.middle.length > LIMITS.pages) fail(`Un dossier est limité à ${LIMITS.pages} pages dans la partie centrale.`);

  const seen = new Set();
  const middle = body.middle.map((page, index) => {
    const where = `Page ${index + 1}`;
    if (!page || typeof page !== 'object') fail(`${where} : page invalide.`);
    if (typeof page.pageId !== 'string' || !page.pageId || page.pageId.length > 80) fail(`${where} : identifiant invalide.`);
    if (seen.has(page.pageId)) fail(`${where} : identifiant en double.`);
    seen.add(page.pageId);
    if (!PAGE_TYPES.includes(page.type)) fail(`${where} : type de page inconnu.`);

    if (page.type === 'text') {
      const title = page.title === undefined || page.title === null ? '' : page.title;
      const html = page.html === undefined || page.html === null ? '' : page.html;
      if (typeof title !== 'string' || title.length > LIMITS.title) fail(`${where} : titre invalide ou trop long.`);
      if (typeof html !== 'string' || html.length > LIMITS.html) fail(`${where} : texte trop long (${LIMITS.html} caractères maximum).`);
      const align = page.align === undefined ? 'top' : page.align;
      if (!ALIGNS.includes(align)) fail(`${where} : position du texte invalide.`);
      return { pageId: page.pageId, type: 'text', title, html, align, layout: DEFAULT_LAYOUT, slots: [] };
    }

    const layout = page.layout === undefined ? DEFAULT_LAYOUT : page.layout;
    if (!Object.prototype.hasOwnProperty.call(LAYOUT_COUNTS, layout)) fail(`${where} : disposition des photos inconnue.`);
    if (!Array.isArray(page.slots) || page.slots.length !== LAYOUT_COUNTS[layout]) {
      fail(`${where} : cette disposition contient exactement ${LAYOUT_COUNTS[layout]} emplacement${LAYOUT_COUNTS[layout] > 1 ? 's' : ''}.`);
    }
    return {
      pageId: page.pageId,
      type: 'photos',
      title: '',
      html: '',
      align: 'top',
      layout,
      slots: page.slots.map((slot, slotIndex) => validPhoto(slot, `${where}, photo ${slotIndex + 1}`)),
    };
  });

  const teamOrder = body.teamOrder === undefined ? [] : body.teamOrder;
  if (!Array.isArray(teamOrder) || teamOrder.length > LIMITS.teamMembers) fail("L'ordre de l'équipe est invalide.");
  if (!teamOrder.every((id) => mongoose.isValidObjectId(id))) fail("L'ordre de l'équipe est invalide.");

  const generic = body.generic === undefined || body.generic === null ? undefined : validGeneric(body.generic);

  const overrides = body.overrides === undefined || body.overrides === null ? undefined : validOverrides(body.overrides);

  return { cover, middle, teamOrder, generic, overrides };
}

// réutilisée par les dossiers multi-projets (textes de la compagnie et du contact)
exports.validOverrides = validOverrides;
exports.ValidationError = ValidationError;
exports.validContent = validContent;

function respondError(res, error, fallback) {
  if (error instanceof ValidationError) return res.status(400).json({ error: error.message });
  console.error(error);
  return res.status(500).json({ error: fallback });
}

/* ----- photo convertie en JPEG pour l'export PDF -----
   Le navigateur n'intègre dans un PDF les photos WebP qu'en les décompressant (fichiers énormes), alors qu'un JPEG est
   repris tel quel. Cette route renvoie donc une photo du site en JPEG, à la largeur utile (pour ne pas dépasser le poids visé).
   Elle ne lit que les dossiers de photos du site (jamais d'adresse libre). */
const EXPORT_IMAGE_PREFIXES = ['projects_images/', 'biographies_images/', 'logos/', 'dossiers_images/'];

function objectPathFromUrl(url) {
  const base = `https://storage.googleapis.com/${bucket.name}/`;
  if (typeof url !== 'string' || !url.startsWith(base)) return null;

  let objectPath;
  try {
    objectPath = decodeURIComponent(url.slice(base.length).split('?')[0]);
  } catch (error) {
    return null;
  }
  if (objectPath.includes('..') || !EXPORT_IMAGE_PREFIXES.some((prefix) => objectPath.startsWith(prefix))) return null;
  return objectPath;
}

function boundedInteger(value, min, max, fallback) {
  const number = Number.parseInt(value, 10);
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
}

/* ----- photo envoyée depuis le générateur : l'adresse enregistrée est celle du bucket ----- */
exports.photoUploaded = (req, res) => res.status(201).json({ imageUrl: req.dossierPhotoUrl });

exports.exportImage = async (req, res) => {
  const objectPath = objectPathFromUrl(req.query.url);
  if (!objectPath) return res.status(400).json({ error: 'Adresse de photo non autorisée.' });

  const width = boundedInteger(req.query.width, 200, 4000, 1500);
  const quality = boundedInteger(req.query.quality, 40, 95, 82);

  try {
    const [original] = await bucket.file(objectPath).download();
    const jpeg = await sharp(original)
      .rotate()
      .resize({ width, withoutEnlargement: true })
      .flatten({ background: '#ffffff' }) // un JPEG n'a pas de transparence
      .jpeg({ quality }) // JPEG standard (non progressif), repris tel quel par le PDF
      .toBuffer();

    res.set({ 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=3600' });
    return res.status(200).send(jpeg);
  } catch (error) {
    if (error && (error.code === 404 || /No such object/i.test(error.message || ''))) {
      return res.status(404).json({ error: 'Photo introuvable.' });
    }
    return respondError(res, error, 'Erreur lors de la préparation de la photo.');
  }
};

/* ----- liste des brouillons (sans leur contenu) ----- */
exports.listDossiers = async (req, res) => {
  try {
    const filter = {};
    if (req.query.project !== undefined) {
      if (!mongoose.isValidObjectId(req.query.project)) return res.status(400).json({ error: 'Projet invalide.' });
      filter.project = req.query.project;
    }

    const dossiers = await Dossier.find(filter).select('name project format createdAt updatedAt').sort({ updatedAt: -1 }).lean();
    return res.status(200).json(dossiers);
  } catch (error) {
    return respondError(res, error, 'Erreur lors de la récupération des brouillons.');
  }
};

/* ----- un brouillon complet ----- */
exports.getDossier = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Brouillon introuvable.' });
    const dossier = await Dossier.findById(req.params.id);
    if (!dossier) return res.status(404).json({ error: 'Brouillon introuvable.' });
    return res.status(200).json(dossier.toObject());
  } catch (error) {
    return respondError(res, error, 'Erreur lors de la récupération du brouillon.');
  }
};

/* ----- création ----- */
exports.createDossier = async (req, res) => {
  try {
    const body = req.body || {};
    if (!mongoose.isValidObjectId(body.project)) fail('Projet invalide.');
    const name = validName(body.name);
    const content = validContent(body);

    const format = requestedFormat(body.format);
    if (!format) fail('Format de page invalide.');

    const dossier = new Dossier({ project: body.project, name, format, ...content });
    await dossier.save();
    return res.status(201).json(dossier.toObject());
  } catch (error) {
    return respondError(res, error, 'Erreur lors de la création du brouillon.');
  }
};

/* ----- enregistrement ----- */
exports.updateDossier = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Brouillon introuvable.' });
    const dossier = await Dossier.findById(req.params.id);
    if (!dossier) return res.status(404).json({ error: 'Brouillon introuvable.' });

    const body = req.body || {};
    const name = validName(body.name);
    const content = validContent(body);

    dossier.name = name;
    dossier.cover = content.cover;
    dossier.middle = content.middle;
    dossier.teamOrder = content.teamOrder;
    // un ancien formulaire qui n'envoie pas cette page ne doit pas l'effacer
    if (content.generic !== undefined) dossier.generic = content.generic;
    // idem pour les textes modifiés : un objet vide efface toutes les modifications
    if (content.overrides !== undefined) dossier.overrides = content.overrides;
    await dossier.save();
    return res.status(200).json(dossier.toObject());
  } catch (error) {
    return respondError(res, error, "Erreur lors de l'enregistrement du brouillon.");
  }
};

/* ----- renommer (sans renvoyer tout le contenu) ----- */
exports.renameDossier = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Brouillon introuvable.' });
    const dossier = await Dossier.findById(req.params.id);
    if (!dossier) return res.status(404).json({ error: 'Brouillon introuvable.' });

    dossier.name = validName(req.body && req.body.name);
    await dossier.save();
    return res.status(200).json({ _id: dossier._id, name: dossier.name, updatedAt: dossier.updatedAt });
  } catch (error) {
    return respondError(res, error, 'Erreur lors du changement de nom du brouillon.');
  }
};

/* ----- duplication ("Enregistrer sous") ----- */
exports.duplicateDossier = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Brouillon introuvable.' });
    const original = await Dossier.findById(req.params.id);
    if (!original) return res.status(404).json({ error: 'Brouillon introuvable.' });

    const source = original.toObject();
    const requested = req.body && req.body.name;
    const name = requested === undefined ? `${source.name} (copie)`.slice(0, LIMITS.name) : validName(requested);

    const copy = new Dossier({
      project: source.project,
      name,
      format: source.format,
      cover: source.cover,
      generic: source.generic,
      overrides: source.overrides,
      middle: source.middle,
      teamOrder: source.teamOrder,
    });
    await copy.save();
    return res.status(201).json(copy.toObject());
  } catch (error) {
    return respondError(res, error, 'Erreur lors de la duplication du brouillon.');
  }
};

/* ----- suppression ----- */
exports.deleteDossier = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'Brouillon introuvable.' });
    const deleted = await Dossier.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Brouillon introuvable.' });
    return res.status(200).json({ message: 'Brouillon supprimé.' });
  } catch (error) {
    return respondError(res, error, 'Erreur lors de la suppression du brouillon.');
  }
};
