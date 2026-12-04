#!/usr/bin/env node
// Complète les représentations 2026 DÉJÀ présentes dans les projets, d'après le tableau « Bilan Représentations »
// (voir scripts/data/representations2026.js). Aucune date n'est créée : chaque ligne du tableau est retrouvée par
// son jour, son mois et le nom du spectacle, puis seuls ces champs sont renseignés :
//   lieu (placeName), adresse, code postal, commune, isTheatre (X dans la colonne Théâtre),
//   horaires (ajoutés s'ils n'y sont pas déjà), public (tout public / scolaire),
//   tout public : payants + exonérés ; scolaire : élèves + accompagnateurs + exonérés (les autres colonnes sont ignorées).
//
//   node scripts/fill-shows-2026.js --uri <mongodb-uri>                       SIMULATION : rapport détaillé, rien n'est écrit
//   node scripts/fill-shows-2026.js --uri <mongodb-uri> --confirm             écrit les modifications dans la base
//   --allow-production   nécessaire si --uri est la base de production de l'application
//
// Avant d'écrire, les représentations d'origine des projets concernés sont sauvegardées dans scripts/backups/.
// Le script peut être relancé : ce qui est déjà à jour n'est pas modifié une seconde fois (pas d'horaire en double).
// Une ligne introuvable, ambiguë ou en conflit n'est PAS appliquée : elle est signalée dans le rapport.

const fs = require('fs');
const path = require('path');
const { countPerformances } = require('../services/showsData');
const { rows } = require('./data/representations2026');

/* ----------------------------------
   Outils de comparaison
---------------------------------- */

const normalize = (value) =>
  String(value || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

// « Le Médecin malgré lui » ~ « MÉDECIN MALGRÉ LUI » : on ignore les articles du début
const titleKey = (value) => normalize(value).replace(/^(le|la|les|l|un|une|des) /, '');

const pad = (number) => String(number).padStart(2, '0');
const isoOf = (row) => `${row.year}-${pad(row.month)}-${pad(row.day)}`;
const label = (row) => `ligne ${row.sheetRow} (${pad(row.day)}/${pad(row.month)} ${row.show}, ${row.place})`;

/* « 10h, 14h » / « 10h00 &14h30 » / « 08h55, 13h25 » / « 14H » -> ['10:00', '14:00'] */
function parseTimes(text) {
  const found = [];
  const pattern = /(\d{1,2})\s*[hH:]\s*(\d{2})?/g;
  let match = pattern.exec(String(text || ''));
  while (match) {
    found.push(`${pad(Number(match[1]))}:${match[2] || '00'}`);
    match = pattern.exec(String(text || ''));
  }
  return found;
}

const normalizeTime = (value) => {
  const [first] = parseTimes(value);
  return first || '';
};

function dayMatches(date, iso) {
  if (!date) return false;
  if (date.day === iso) return true;
  const start = date.period && date.period.startDate;
  const end = date.period && date.period.endDate;
  return Boolean(start && end && start <= iso && iso <= end);
}

const existingTimes = (date) => (date.times || []).map((entry) => normalizeTime(entry.time)).filter(Boolean);

/* ----------------------------------
   Retrouver la date d'un projet pour une ligne du tableau
---------------------------------- */

function findProjects(projects, showName) {
  const key = titleKey(showName);
  const exact = projects.filter((project) => titleKey(project.title) === key);
  if (exact.length) return exact;
  // à défaut : l'un contient l'autre (titres avec sous-titre), seulement pour des noms assez longs
  if (key.length < 5) return [];
  return projects.filter((project) => {
    const title = titleKey(project.title);
    return title.length >= 5 && (title.includes(key) || key.includes(title));
  });
}

function candidateSlots(project, iso) {
  const slots = [];
  (project.showsList || []).forEach((show, showIndex) => {
    (show.dates || []).forEach((date, dateIndex) => {
      if (dayMatches(date, iso)) slots.push({ project, show, date, showIndex, dateIndex });
    });
  });
  return slots;
}

// Plusieurs dates ce jour-là : on départage par les horaires déjà saisis, puis par le lieu / la commune
function narrowSlots(slots, row) {
  let current = slots;
  const wanted = parseTimes(row.times);

  const overlap = (slot) => existingTimes(slot.date).filter((time) => wanted.includes(time)).length;
  const bestOverlap = Math.max(...current.map(overlap));
  if (bestOverlap > 0) current = current.filter((slot) => overlap(slot) === bestOverlap);
  if (current.length === 1) return current;

  const placeKey = normalize(row.place);
  const cityKey = normalize(row.city).replace(/ \d{2,3}$/, '');
  const byPlace = current.filter((slot) => {
    const place = normalize(slot.show.placeName);
    const city = normalize(slot.show.city).replace(/ \d{2,3}$/, '');
    return (place && placeKey && (place.includes(placeKey) || placeKey.includes(place))) || (city && cityKey && city === cityKey);
  });
  if (byPlace.length >= 1 && byPlace.length < current.length) current = byPlace;

  return current;
}

// Plusieurs dates indiscernables (même lieu, mêmes horaires saisis ou aucun) pour autant de lignes du tableau :
// on les associe dans l'ordre (1re ligne -> 1re date). Retourne la date de cette ligne, ou null.
function orderSlots(slots, sheetRows, row, report) {
  const sameShow = slots.every((slot) => slot.project === slots[0].project && slot.showIndex === slots[0].showIndex);
  const signature = (slot) => JSON.stringify(existingTimes(slot.date).sort());
  if (!sameShow || slots.some((slot) => signature(slot) !== signature(slots[0]))) return null;
  const iso = isoOf(row);
  const sisters = sheetRows.filter((other) => isoOf(other) === iso && titleKey(other.show) === titleKey(row.show) && normalize(other.place) === normalize(row.place));
  if (sisters.length !== slots.length) return null;
  const slot = slots[sisters.indexOf(row)];
  if (slot && !report.warnings.some((line) => line.startsWith(`${label(row)} : affectée`))) {
    report.warnings.push(`${label(row)} : affectée par ordre à la date ${slot.dateIndex + 1} du lieu ${slot.showIndex + 1} (${slots.length} dates indiscernables le même jour, mêmes horaires saisis : à vérifier).`);
  }
  return slot || null;
}

/* ----------------------------------
   Modifications d'une ligne
---------------------------------- */

// « Clermont-Ferrand » : on garde la commune déjà enregistrée si c'est la même (avec son « (63) » éventuel) ;
// sinon la commune du tableau, avec son département (2 premiers chiffres du code postal) si les communes du site en ont un
function wantedCity(row, existing) {
  const sheet = row.city;
  const strip = (value) => normalize(value).replace(/ \d{2,3}$/, '');
  if (existing && strip(existing) === strip(sheet)) return existing;
  if (/\(\d{2,3}\)\s*$/.test(sheet)) return sheet;
  const usesDepartment = /\(\d{2,3}\)\s*$/.test(existing || '');
  return usesDepartment && row.zipCode ? `${sheet} (${row.zipCode.slice(0, 2)})` : sheet;
}

function showFields(row, show) {
  return {
    placeName: row.place,
    address: row.address,
    zipCode: row.zipCode,
    city: wantedCity(row, show.city),
    isTheatre: row.isTheatre,
  };
}

function audienceFields(row) {
  const fields = { audience: row.audience };
  if (row.audience === 'tout public' && (row.paid !== null || row.exonere !== null)) {
    const paid = row.paid || 0;
    const exonere = row.exonere || 0;
    fields.billetterie = { paid, exonere, total: paid + exonere };
  }
  if (row.audience === 'scolaire' && (row.students !== null || row.companions !== null || row.exonere !== null)) {
    const students = row.students || 0;
    const companions = row.companions || 0;
    fields.jauge = { students, companions, ...(row.exonere !== null ? { exonere: row.exonere } : {}), total: students + companions }; // exonérés : en plus, hors du total
  }
  return fields;
}

// Horaires : si la date en a déjà, on n'y touche pas (les écarts avec le tableau sont seulement signalés) ;
// sinon on y met ceux du tableau
function mergedTimes(date, row) {
  const present = existingTimes(date);
  const wanted = parseTimes(row.times).filter((time, index, all) => all.indexOf(time) === index);
  if (present.length) {
    return { times: date.times || [], added: [], different: wanted.filter((time) => !present.includes(time)).length > 0 ? present : [] };
  }
  if (!wanted.length) return { times: date.times || [], added: [], different: [] };

  const times = (date.times || []).map((entry) => ({ ...entry }));
  wanted.forEach((time) => {
    const blank = times.find((entry) => !normalizeTime(entry.time));
    if (blank) blank.time = time;
    else times.push({ time, timeInfos: '' });
  });
  return { times, added: wanted, different: [] };
}

// comparaison indépendante de l'ordre des clés (MongoDB ne renvoie pas toujours les champs dans l'ordre où on les écrit)
const stable = (value) => JSON.stringify(value, (key, item) => (item && typeof item === 'object' && !Array.isArray(item)
  ? Object.keys(item).sort().reduce((sorted, name) => ({ ...sorted, [name]: item[name] }), {})
  : item));
const sameJson = (a, b) => stable(a) === stable(b);
const sameRowData = (a, b) =>
  sameJson(
    [a.place, a.address, a.zipCode, a.city, a.isTheatre, a.times, a.audience, a.paid, a.exonere, a.students, a.companions],
    [b.place, b.address, b.zipCode, b.city, b.isTheatre, b.times, b.audience, b.paid, b.exonere, b.students, b.companions]
  );

/* ----------------------------------
   Plan complet (fonction pure : rien n'est lu ni écrit dans la base)
---------------------------------- */

function planUpdates(projects, sheetRows) {
  const report = { applied: [], created: [], unmatched: [], ambiguous: [], conflicts: [], warnings: [] };
  const splitTimes = new Map(); // date existante scindée -> horaires qui lui restent
  const creations = []; // lignes marquées `createDate` pour lesquelles la date n'existe pas encore

  // 1) chaque ligne -> une date de projet
  const assigned = new Map(); // "projet|lieu|date" -> { slot, rows: [] }
  sheetRows.forEach((row) => {
    const iso = isoOf(row);
    const matching = findProjects(projects, row.show);
    if (!matching.length) {
      report.unmatched.push(`${label(row)} : aucun projet nommé « ${row.show} ».`);
      return;
    }

    let slots = matching.flatMap((project) => candidateSlots(project, iso));
    if (!slots.length) {
      report.unmatched.push(`${label(row)} : le projet « ${matching.map((p) => p.title).join(' / ')} » n'a aucune date le ${iso}.`);
      return;
    }
    if (row.createDate) {
      // date à créer (marquée dans le tableau de données) : sauf si elle existe déjà (même horaire) -> on la remplit comme les autres
      const wanted = parseTimes(row.times);
      const already = slots.filter((slot) => existingTimes(slot.date).some((time) => wanted.includes(time)));
      if (already.length === 1) {
        // la date existante réunit déjà les horaires de plusieurs représentations : on les sépare, la nouvelle date prend les siens
        const source = already[0];
        const remaining = (source.date.times || []).filter((entry) => !wanted.includes(normalizeTime(entry.time)));
        if (remaining.length) {
          splitTimes.set(`${source.project._id}|${source.showIndex}|${source.dateIndex}`, remaining);
          creations.push({ row, anchor: source, moveFrom: remaining });
          return;
        }
        slots = already; // tous les horaires de la date sont les siens : c'est bien cette date
      }
      else if (!already.length) {
        const nearby = narrowSlots(slots, row);
        const sameShow = nearby.every((slot) => slot.project === nearby[0].project && slot.showIndex === nearby[0].showIndex);
        if (!sameShow) {
          report.ambiguous.push(`${label(row)} : date à créer mais le lieu est ambigu (${nearby.length} possibilités).`);
          return;
        }
        creations.push({ row, anchor: nearby.reduce((last, slot) => (slot.dateIndex > last.dateIndex ? slot : last)) });
        return;
      }
    }
    if (slots.length > 1) slots = narrowSlots(slots, row);
    if (slots.length > 1) {
      const ordered = orderSlots(slots, sheetRows, row, report);
      if (ordered) slots = [ordered];
    }
    if (slots.length > 1) {
      const where = slots.map((slot) => `« ${slot.project.title} » lieu ${slot.showIndex + 1} date ${slot.dateIndex + 1} (${slot.show.placeName || '?'}, ${slot.show.city || '?'}) horaires saisis : ${existingTimes(slot.date).join(', ') || 'aucun'}`);
      const wantedTimes = parseTimes(row.times).join(', ') || 'aucun';
      report.ambiguous.push(`${label(row)} (horaires du tableau : ${wantedTimes}) : ${slots.length} dates possibles : ${where.join(' ; ')}.`);
      return;
    }

    const [slot] = slots;
    const key = `${slot.project._id}|${slot.showIndex}|${slot.dateIndex}`;
    if (!assigned.has(key)) assigned.set(key, { slot, rows: [] });
    assigned.get(key).rows.push(row);
  });

  // 2) une date reçoit une seule ligne (ou des lignes identiques) ; sinon on ne touche à rien et on le signale
  const perProject = new Map(); // id -> { project, $set, $unset, lines: [] , showValues: Map }
  const planFor = (project) => {
    if (!perProject.has(project._id)) perProject.set(project._id, { project, $set: {}, $unset: {}, $push: {}, lines: [], showValues: new Map() });
    return perProject.get(project._id);
  };

  assigned.forEach(({ slot: foundSlot, rows: slotRows }, slotKey) => {
    const slot = splitTimes.has(slotKey) ? { ...foundSlot, date: { ...foundSlot.date, times: splitTimes.get(slotKey) } } : foundSlot;
    const [row] = slotRows;
    const different = slotRows.filter((other) => !sameRowData(row, other));
    if (different.length) {
      report.conflicts.push(
        `« ${slot.project.title} » le ${isoOf(row)} (lieu ${slot.showIndex + 1}, date ${slot.dateIndex + 1}) : ${slotRows.map(label).join(' ET ')} ` +
          `correspondent à la MÊME date (horaires saisis : ${existingTimes(slot.date).join(', ') || 'aucun'}) mais avec des données différentes (une date n'a qu'un public et une jauge). Rien n'est appliqué : à traiter à la main.`
      );
      return;
    }

    const plan = planFor(slot.project);
    const base = `showsList.${slot.showIndex}`;
    const dateBase = `${base}.dates.${slot.dateIndex}`;
    const changes = [];
    const set = (field, from, to, pathName) => {
      if (sameJson(from, to)) return;
      plan.$set[pathName] = to;
      changes.push(`${pathName.split('.').slice(-1)[0]} : ${from === undefined || from === '' ? '(vide)' : JSON.stringify(from)} -> ${JSON.stringify(to)}`);
    };

    // lieu : valeurs communes à toutes les dates du lieu ; deux lignes qui s'opposent ne sont pas appliquées
    const wantedShow = showFields(row, slot.show);
    const previous = plan.showValues.get(slot.showIndex);
    if (previous && !sameJson(previous.values, wantedShow)) {
      report.conflicts.push(
        `« ${slot.project.title} » lieu ${slot.showIndex + 1} : ${label(previous.row)} et ${label(row)} donnent des informations de lieu différentes : informations du lieu non appliquées.`
      );
      Object.keys(wantedShow).forEach((field) => delete plan.$set[`${base}.${field}`]);
      plan.showValues.set(slot.showIndex, { values: previous.values, row: previous.row, blocked: true });
    } else if (!previous) {
      plan.showValues.set(slot.showIndex, { values: wantedShow, row });
      Object.entries(wantedShow).forEach(([field, value]) => set(field, slot.show[field], value, `${base}.${field}`));
    }

    // date : horaires, public, billetterie ou jauge
    const { times, added, different: keptTimes } = mergedTimes(slot.date, row);
    if (keptTimes.length) {
      report.warnings.push(`${label(row)} : horaires déjà saisis (${keptTimes.join(', ')}) différents du tableau (${parseTimes(row.times).join(', ')}) : conservés tels quels.`);
    }
    if (added.length) {
      plan.$set[`${dateBase}.times`] = times;
      changes.push(`horaires : +${added.join(', ')}`);
    }
    const finalTimes = added.length ? times : slot.date.times || [];
    const count = countPerformances(finalTimes);
    set('performancesCount', slot.date.performancesCount, count, `${dateBase}.performancesCount`);

    const audience = audienceFields(row);
    set('audience', slot.date.audience, audience.audience, `${dateBase}.audience`);
    ['billetterie', 'jauge'].forEach((block) => {
      if (audience[block]) set(block, slot.date[block], audience[block], `${dateBase}.${block}`);
      else if (slot.date[block] && Object.keys(slot.date[block]).length && row.audience !== (block === 'billetterie' ? 'tout public' : 'scolaire')) {
        plan.$unset[`${dateBase}.${block}`] = '';
        changes.push(`${block} : supprimé (public ${row.audience})`);
      }
    });

    if (row.performances !== null && row.performances !== count) {
      report.warnings.push(`${label(row)} : le tableau indique ${row.performances} représentation(s) mais ${count} après mise à jour des horaires (${parseTimes(row.times).length} dans le tableau).`);
    }

    report.applied.push({ row, project: slot.project.title, showIndex: slot.showIndex + 1, dateIndex: slot.dateIndex + 1, changes });
    plan.lines.push(label(row));
  });

  // 2 bis) dates à créer, juste après la date du même lieu
  creations.forEach(({ row, anchor, moveFrom }) => {
    const times = parseTimes(row.times).map((time) => ({ time, timeInfos: '' }));
    const date = { day: isoOf(row), times, performancesCount: countPerformances(times), ...audienceFields(row) };
    const plan = planFor(anchor.project);
    plan.$push[`showsList.${anchor.showIndex}.dates`] = { $each: [date], $position: anchor.dateIndex + 1 };
    if (moveFrom) {
      plan.$set[`showsList.${anchor.showIndex}.dates.${anchor.dateIndex}.times`] = moveFrom;
      report.warnings.push(`${label(row)} : la date ${anchor.dateIndex + 1} du lieu ${anchor.showIndex + 1} réunissait les horaires ${existingTimes(anchor.date).join(', ')} : ${parseTimes(row.times).join(', ')} est déplacé sur la nouvelle date, les autres restent.`);
    }
    report.created.push({ row, project: anchor.project.title, showIndex: anchor.showIndex + 1, date });
  });

  // 3) uniquement les projets pour lesquels il y a quelque chose à écrire
  const updates = [...perProject.values()]
    .filter((plan) => Object.keys(plan.$set).length || Object.keys(plan.$unset).length || Object.keys(plan.$push).length)
    .map((plan) => ({ projectId: plan.project._id, title: plan.project.title, $set: plan.$set, $unset: plan.$unset, $push: plan.$push }));

  return { updates, report };
}

/* ----------------------------------
   Rapport
---------------------------------- */

function printReport({ updates, report }) {
  console.log(`\n=== LIGNES TROUVÉES (${report.applied.length}) ===`);
  report.applied.forEach(({ row, project, showIndex, dateIndex, changes }) => {
    console.log(`- ${label(row)} -> « ${project} », lieu ${showIndex}, date ${dateIndex}`);
    console.log(changes.length ? changes.map((change) => `    ${change}`).join('\n') : '    (déjà à jour)');
  });

  if (report.created.length) {
    console.log(`\n=== DATES CRÉÉES (${report.created.length}) ===`);
    report.created.forEach(({ row, project, showIndex, date }) => {
      console.log(`- ${label(row)} -> « ${project} », lieu ${showIndex} : nouvelle date ${JSON.stringify(date)}`);
    });
  }

  const sections = [
    ['INTROUVABLES', report.unmatched],
    ['AMBIGUËS (plusieurs dates possibles)', report.ambiguous],
    ['EN CONFLIT (à traiter à la main)', report.conflicts],
    ['À VÉRIFIER', report.warnings],
  ];
  sections.forEach(([title, list]) => {
    if (!list.length) return;
    console.log(`\n=== ${title} (${list.length}) ===`);
    list.forEach((line) => console.log(`- ${line}`));
  });

  console.log(`\nRésumé : ${report.applied.length} ligne(s) appliquée(s) + ${report.created.length} date(s) créée(s) sur ${rows.length} lignes, ${updates.length} projet(s) à modifier, ` +
    `${report.unmatched.length} introuvable(s), ${report.ambiguous.length} ambiguë(s), ${report.conflicts.length} en conflit.`);
}

/* ----------------------------------
   Exécution
---------------------------------- */

function readArgs(argv) {
  const args = { flags: new Set(), values: {} };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--uri') args.values.uri = argv[(i += 1)];
    else if (arg.startsWith('--')) args.flags.add(arg.slice(2));
  }
  return args;
}

async function main() {
  const args = readArgs(process.argv.slice(2));

  if (!args.values.uri) {
    console.log(`${rows.length} lignes dans le tableau. Indiquez la base avec --uri <mongodb-uri> pour obtenir le rapport (rien n'est écrit sans --confirm).`);
    return;
  }

  if (args.values.uri === process.env.SECRET_MONGODBKEY && !args.flags.has('allow-production')) {
    console.error("Cette base est celle de l'application : ajoutez --allow-production si c'est bien voulu.");
    process.exit(1);
  }

  const mongoose = require('mongoose');
  const Project = require('../models/project');
  await mongoose.connect(args.values.uri);

  try {
    const projects = await Project.find({}, 'title showsList').lean();
    const plan = planUpdates(projects.map((project) => ({ ...project, _id: String(project._id) })), rows);
    printReport(plan);

    if (!args.flags.has('confirm')) {
      console.log('\nSIMULATION : rien n\'a été écrit. Ajoutez --confirm pour appliquer ces modifications.');
      return;
    }
    if (!plan.updates.length) {
      console.log('\nRien à écrire.');
      return;
    }

    // sauvegarde des représentations d'origine des projets concernés
    const folder = path.join(__dirname, 'backups');
    fs.mkdirSync(folder, { recursive: true });
    const file = path.join(folder, `showsList-avant-fill-2026-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
    const touched = new Set(plan.updates.map((update) => update.projectId));
    fs.writeFileSync(file, JSON.stringify(projects.filter((project) => touched.has(String(project._id))).map(({ _id, title, showsList }) => ({ _id, title, showsList })), null, 2));
    console.log(`\nSauvegarde : ${file}`);

    for (const update of plan.updates) {
      if (Object.keys(update.$set).length || Object.keys(update.$unset).length) {
        const operation = {};
        if (Object.keys(update.$set).length) operation.$set = update.$set;
        if (Object.keys(update.$unset).length) operation.$unset = update.$unset;
        await Project.updateOne({ _id: update.projectId }, operation);
      }
      // les ajouts de dates se font dans une seconde opération (MongoDB refuse de modifier et d'ajouter dans le même tableau en une fois)
      if (Object.keys(update.$push).length) await Project.updateOne({ _id: update.projectId }, { $push: update.$push });
      console.log(`✓ « ${update.title} » : ${Object.keys(update.$set).length} champ(s) écrit(s), ${Object.keys(update.$push).length} date(s) ajoutée(s).`);
    }
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}

module.exports = { planUpdates, parseTimes, titleKey };
