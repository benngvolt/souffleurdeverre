#!/usr/bin/env node
// Ajoute les médiations du bilan d'activité 2022 / 2023 / 2024 / 2025 (données de TEST, voir scripts/data/mediationsBilan.js).
//
//   node scripts/seed-mediations.js                              contrôle les données et affiche un résumé : rien n'est écrit
//   node scripts/seed-mediations.js --uri <mongodb-uri>          idem, en indiquant la base visée
//   node scripts/seed-mediations.js --uri <mongodb-uri> --confirm   ajoute réellement les fiches dans la base cible
//   --allow-production   nécessaire si --uri est la base de production de l'application
//
// La base cible n'est jamais déduite de l'environnement. Les données passent par les mêmes contrôles que l'API.
// Les fiches déjà présentes (même rubrique, même nom, même information) ne sont pas ajoutées une seconde fois :
// le script peut donc être relancé sans créer de doublons.

const mongoose = require('mongoose');
const Mediation = require('../models/mediation');
const { validMediation } = require('../controllers/mediations');
const { mediations } = require('./data/mediationsBilan');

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

  const valid = mediations.map((mediation, index) => {
    try {
      return validMediation(mediation);
    } catch (error) {
      throw new Error(`Fiche ${index + 1} (${mediation.workshopName}) : ${error.message}`);
    }
  });

  const destinations = valid.reduce((total, mediation) => total + mediation.workshopDestinations.length, 0);
  console.log(`${valid.length} fiches, ${destinations} destinations : toutes passent les contrôles de l'API.`);

  const byCategory = {};
  valid.forEach((mediation) => { byCategory[mediation.category] = (byCategory[mediation.category] || 0) + 1; });
  Object.entries(byCategory).forEach(([category, count]) => console.log(`  ${category} : ${count}`));

  if (!args.values.uri) {
    console.log("Aucune base cible (--uri) : rien n'a été écrit.");
    return;
  }

  if (args.values.uri === process.env.SECRET_MONGODBKEY && !args.flags.has('allow-production')) {
    console.error("Cette base est celle de l'application : ajoutez --allow-production si c'est bien voulu.");
    process.exit(1);
  }

  if (!args.flags.has('confirm')) {
    console.log('Simulation : ajoutez --confirm pour ajouter ces fiches dans la base cible.');
    return;
  }

  const connection = await mongoose.createConnection(args.values.uri).asPromise();

  try {
    const Model = connection.model('Mediation', Mediation.schema);
    let added = 0;
    let skipped = 0;

    for (const fields of valid) {
      const exists = await Model.exists({ category: fields.category, workshopName: fields.workshopName, workshopInfo: fields.workshopInfo });
      if (exists) {
        skipped += 1;
      } else {
        await new Model(fields).save();
        added += 1;
      }
    }

    console.log(`${added} fiches ajoutées, ${skipped} déjà présentes.`);
  } finally {
    await connection.close();
  }
}

main().catch((error) => {
  console.error(`Échec : ${error.message}`);
  process.exit(1);
});
