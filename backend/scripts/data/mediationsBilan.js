/* Médiations du bilan d'activité 2022 / 2023 / 2024 / 2025 (annexe 02, pages 10 à 25), au format de l'API /api/mediations.
   Données de TEST saisies à la main d'après le PDF : à relire avant tout usage réel.
   Les dates sont écrites comme dans le PDF et converties par frenchDates.js. */

const { parseFrenchDates } = require('./frenchDates');

const AUTOUR = 'autour des spectacles';
const SCOLAIRE = 'public scolaire';
const HORS = 'public hors temps scolaire';
const UNIVERSITAIRE = 'public universitaire';
const AMATEUR = 'public amateur';
const PRO = 'public professionnel';

const person = (name, role = '') => ({ name, role });
const julien = (role) => person('Julien Rocha', role);
const delphine = (role = 'Comédienne') => person('Delphine Grept', role);
const cedric = (role) => person('Cédric Veschambre', role);

const esc = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// Texte enrichi : une ligne par <div>, comme l'éditeur Trix
const html = (...lines) => lines.filter(Boolean).map((line) => `<div>${esc(line)}</div>`).join('');

/* « 1 classe 2° (34 élèves) » -> classes + nombre ; « (15 participants) » seul -> nombre seul ; sinon texte tel quel */
function audience(text) {
  const match = /^(.*?)\s*\((environ )?(\d+) (?:élèves|étudiants|participants|participantes)\)\s*$/.exec(text);
  if (!match) return { sections: [text], participantsNumber: null, participantsApprox: false };
  return {
    sections: match[1] ? [match[1]] : [],
    participantsNumber: Number(match[3]),
    participantsApprox: Boolean(match[2]),
  };
}

function destination({ dates = '', audience: audienceText, ...fields }) {
  return {
    type: '',
    dates: dates ? parseFrenchDates(dates) : [],
    hours: null,
    partner: '',
    place: '',
    city: '',
    region: '',
    sections: [],
    participantsNumber: null,
    participantsApprox: false,
    stakeholders: [],
    info: '',
    description: '',
    ...(audienceText ? audience(audienceText) : {}),
    ...fields,
  };
}

const mediation = (category, workshopName, fields = {}) => ({
  category,
  workshopName,
  workshopInfo: '',
  workshopStakeholders: [],
  workshopDescription: '',
  workshopDestinations: [],
  ...fields,
});

/* Lieux fréquents */
const caméléon = { type: 'structure culturelle', place: 'Le Caméléon', city: 'Pont-du-Château', region: '63', partner: '*Ecole du jeune spectateur' };
const ecolesElementaires = {
  type: 'élémentaire',
  place: 'Ecole élémentaire Jean Alix - Ecole élémentaire René Cassin - Ecole élémentaire Pierre Brossolette',
  partner: '*Ecole du jeune spectateur',
};
const ecolesMaternelles = {
  type: 'maternelle',
  place: 'Ecole maternelle Jean Alix - Ecole maternelle René Cassin - Ecole maternelle Lucie Aubrac',
  partner: '*Ecole du jeune spectateur',
};
const mortaixEJS = { type: 'collège', place: 'Collège Mortaix', partner: '*Ecole du jeune spectateur' };
const waldeck = { type: 'collège', place: 'Collège Waldeck Rousseau', partner: 'avec l’aide de la DAAC Lyon', city: 'Firminy', region: '42' };
const dupuy = { type: 'lycée', place: 'Lycée Charles et Adrien Dupuy', city: 'Le Puy-en-Velay', region: '43' };
const vinci = { type: 'lycée', place: 'Lycée Léonard de Vinci', city: 'Monistrol-sur-Loire', region: '43' };
const garcin = { type: 'collège', place: 'Collège Garcin Mayade', city: 'Pontgibaud', region: '63' };
const volvic = { type: 'collège', place: 'Collège Victor Hugo', city: 'Volvic', region: '63' };
const villon = { type: 'collège', place: 'Collège François Villon', city: 'Saint-Dier d’Auvergne', region: '63' };
const pontDuChateauLycee = { type: 'collège', place: 'Collège Mortaix', partner: 'partenariat Le Caméléon - *Ecole du jeune spectateur', city: 'Pont-du-Château', region: '63' };
const pucsLoire = { type: 'collège', place: 'Collège du Puits de la Loire', city: 'Saint-Etienne', region: '42' };
const polytech = { type: 'université', place: 'Université Clermont-Auvergne POLYTECH' };

const mediations = [
  /* ============================================================
     AUTOUR DES SPECTACLES
  ============================================================ */

  // ----- FAKE
  mediation(AUTOUR, 'FAKE', {
    workshopInfo: 'Résidence d’écriture',
    workshopStakeholders: [julien('Auteur, metteur en scène')],
    workshopDescription: html('Artiste à l’école', '3h atelier scolaire - 3h écriture auteur / jour'),
    workshopDestinations: [
      destination({
        ...pontDuChateauLycee, dates: '21 au 26 novembre 2021', hours: 30,
        sections: ['1/2 classe de 5ème (12 élèves), 1 classe 6° (27 élèves), des élèves passant au CDI'],
        description: html('Pendant une semaine balisée, les élèves ont écrit autour de leurs vies Cybers : harcèlement scolaire, body shaming, avatars etc... Leurs textes ont fait l’objet de petites lectures.'),
      }),
      destination({
        ...pontDuChateauLycee, dates: '31 janvier au 4 février ; 14, 18 mars ; 6 mai ; 10 juin 2022', hours: 27, info: '+ 27h de temps d’écriture auteur',
        sections: ['1 classe 6° (27 élèves), des élèves passant au CDI'],
        description: html('Mise en scène d’un spectacle. Les élèves ont joué une pièce composée par des textes compilés par l’auteur d’après leurs écrits de la semaine 1. Restitution devant une classe de 5ème et devant le personnel de l’établissement.'),
      }),
      destination({
        type: 'lycée', place: 'Lycée Paul Constans', partner: 'partenariat Théâtre Les Îlets CDN', city: 'Montluçon', region: '03',
        dates: '10 au 14 janvier 2022', hours: 15, info: '+ 15h de temps d’écriture auteur',
        sections: ['1 classe Terminale littéraire (26 élèves) - 1 classe PRO (28 élèves) - Elèves passant au CDI'],
        description: html('Semaine très troublée par la COVID. Beaucoup d’élèves absents. Classes clairsemées.', 'Travail d’écriture autour des monstres créés par le cyber. Les trolls. Travail sur les Fake-news. Fabrication de portraits en lien avec une histoire personnelle et en lien avec l’Histoire de l’Humanité.'),
      }),
      destination({
        type: 'lycée', place: 'Lycée Paul Constans', partner: 'partenariat Théâtre Les Îlets CDN', city: 'Montluçon', region: '03',
        dates: '16 au 20 mai 2022', hours: 15, info: '+ 15h de temps d’écriture auteur',
        sections: ['1 classe Terminale littéraire (26 élèves) - 1 classe PRO (28 élèves) - Elèves passant au CDI'],
        description: html('Atelier de pratique théâtrale sur 6 monologues choisis parmi les écrits des élèves.', 'Thématiques : cyber harcèlement, Cyber trollage, Fausse identité, abus sexuels...', 'Les élèves ont travaillé sur une utilisation de l’espace et rendre concret cet univers virtuel.'),
      }),
      destination({
        ...volvic, dates: '21 au 25 mars 2022', hours: 15, info: '+ 15h de temps d’écriture auteur',
        sections: ['6 classes 6° (140 élèves), - Elèves passant au CDI'],
        description: html('Tout le niveau de 6° a fait partie du projet : atelier de pratique théâtrale, débat autour de l’utilisation des portables, des écrans, d’internet. Mise en espace des textes composés à partir des résidences au collège Mortaix. Restitutions devant quelques élèves. Mélange avec le parcours danse mené par deux enseignantes de sport.'),
      }),
      destination({
        ...waldeck, dates: '28 mars au 1er avril 2022', hours: 15, info: '+ 15h de temps d’écriture auteur',
        sections: ['2 classes 4° – 3°/ classes médias (50 élèves)'],
        description: html('Présentation et première lecture du texte Fake.', 'Atelier de pratique théâtrale autour de nos vies cybernétiques et atelier théâtre autour de nos relations aux médias et aux réseaux dans le cadre de l’Éducation aux Médias et à l’Information en demi-classe.', 'Temps d’interview de Julien par les élèves pour la web radio du collège.', 'Rencontre des élèves avec le scénographe Clément Dubois.'),
      }),
      destination({
        ...waldeck, dates: '31 mars 2022', hours: 3,
        sections: ['Parents d’élèves du collège'],
        description: html('Soirée de présentation des bons usages de l’Internet. Lecture d’extraits de la pièce Fake par Julien Rocha.'),
      }),
      destination({
        type: 'collège', place: 'Collège Jules Vallès', partner: 'en partenariat avec le Centre Culturel – scène régionale', city: 'La Ricamarie', region: '42',
        dates: '26 au 30 septembre 2022', hours: 10, info: '+ 10h de temps d’écriture auteur',
        audience: '3 classes 4° (74 élèves)',
      }),
    ],
  }),
  mediation(AUTOUR, 'FAKE', {
    workshopInfo: 'Médiation',
    workshopDestinations: [
      destination({ type: 'lycée', place: 'Lycée Jeanne d’Arc', city: 'Clermont-Ferrand', region: '63', dates: '12 janvier 2024', hours: 2, sections: ['1 classe 1ère ECM'] }),
      destination({ type: 'lycée', place: 'Lycée Sidoine Appolinaire', city: 'Clermont-Ferrand', region: '63', dates: '15 janvier 2024', hours: 2, sections: ['1 classe 2nd et 1 classe 1ère TS'] }),
      destination({ type: 'lycée', place: 'Spécialité théâtre - Lycée Virlogeux', city: 'Riom', region: '63', dates: '17 janvier 2024', hours: 2, sections: ['1 classe 1ère et Terminale'] }),
    ],
  }),
  mediation(AUTOUR, 'FAKE', {
    workshopInfo: 'Ateliers',
    workshopDestinations: [
      destination({
        type: 'université', place: 'INSPE', city: 'Saint-Etienne', region: '42', dates: '28 mars 2022', hours: 4,
        stakeholders: [julien('Auteur, Metteur en scène')],
        audience: 'M1 futur(e)s professeur(e)s des écoles / étudiant(e)s M1 futur(e)s professeur(e)s de lettres (10 étudiants)',
        description: html('Présentation du projet Fake.', 'Qu’est-ce qu’une résidence d’auteur ? Comment écrire une pièce au contact des élèves ? Comment faire accéder les élèves de primaire et de collège à la pratique théâtrale ?', 'Atelier de découverte théâtrale.'),
      }),
      destination({
        type: 'collège', place: 'Collège Albert Camus', city: 'Clermont-Ferrand', region: '63', dates: '19, 20 avril 2022', hours: 6,
        stakeholders: [delphine('Comédienne')],
        sections: ['CM2 (ouvert à tous) - Vacances apprenantes / Ecole ouverte'], participantsNumber: 4,
        description: html('Les écrans font aujourd’hui parti de notre quotidien , ils vivent avec nous et ils nous servent d’outils de travail comme de divertissement, notre thématique de travail questionne notre besoin de s’inventer un monde en dehors de notre quotidien.', 'Recherche théâtrale axée sur l’interprétation, l’acteur créateur d’image, (comment créer et montrer son monde.', 'Présentation : introduction aux métiers du spectacle et présentation des outils du comédien', 'Travail d’écoute et d’interprétation: sur le rythme, les émotions, l’espace...', 'Improvisation autour de thématiques : addiction aux écrans (que l’on soit enfant ou adulte), tutoriels Youtube, influenceurs et filtres (ce qu’on montre de soi), amitiés virtuelles et leurs surprises inhérentes, déshumanisation de la communication...'),
      }),
      destination({
        ...ecolesElementaires, dates: '14, 28 mars ; 11 avril ; 9, 23 mai 2022', hours: 60,
        audience: '4 classes CE2 - CM1 - CM2 (98 élèves)',
        stakeholders: [delphine('Metteure en scène'), person('Fabrice Coudret', 'Comédien'), person('Clément Dubois', 'Scénographe')],
        description: html('Réseaux sociaux et écrans dans la vie des enfants.', 'Les écrans se sont invités dans nos vies. Ils vivent avec nous. A table, dans les moments de détente, ils nous servent à nous diriger, jouer, travailler, apprendre, communiquer, partager, s’isoler... Après un travail d’écriture des élèves (recherche en classe et/ou travail basé sur des improvisations) sur la thématique des écrans et de la virtualité dans nos vies, mise en scène de quatre saynètes présentées lors de la restitution.'),
      }),
      destination({
        type: 'élémentaire', place: 'Ecole élémentaire Victor Hugo', city: 'Clermont-Ferrand', region: '63', dates: '3, 24 février ; 24, 31 mars ; 28 avril ; 12 mai 2023', hours: 20,
        audience: '2 classes CM2 (45 élèves)',
        stakeholders: [julien('Metteur en scène')],
        description: html('Réseaux sociaux et écrans dans la vie des enfants', 'Les écrans font aujourd’hui parti de notre quotidien, ils vivent avec nous et ils nous servent d’outils de travail comme de divertissement. Notre thématique de travail questionne notre besoin de s’inventer un monde en dehors de notre quotidien. Recherche théâtrale axée sur l’interprétation, l’acteur créateur d’image, (comment créer et montrer son monde. Présentation : introduction aux métiers du spectacle et présentation des outils du comédien. Travail d’écoute et d’interprétation : sur le rythme, les émotions, l’espace... Improvisation autour de thématiques : addiction aux écrans (que l’on soit enfant ou adulte), tutoriels Youtube, influenceurs et filtres (ce qu’on montre de soi), amitiés virtuelles et leurs surprises inhérentes, déshumanisation de la communication...'),
      }),
    ],
  }),
  mediation(AUTOUR, 'FAKE', {
    workshopInfo: 'Atelier pratique artistique théâtre',
    workshopStakeholders: [julien('metteur en scène')],
    workshopDescription: html('Atelier de discussion, mises en perspectives, lectures et abords du plateau autour des thématiques portées par l’écriture et la création de la compagnie Fake.'),
    workshopDestinations: [
      destination({ type: 'collège', place: 'Collège Lucie Aubrac', city: 'Clermont-Ferrand', region: '63', dates: '21 mars 2023', hours: 6, audience: '1 classe 3° (24 élèves)' }),
      destination({ type: 'collège', place: 'Collège Albert Camus', city: 'Clermont-Ferrand', region: '63', dates: '5, 6 octobre ; 9, 10 novembre 2023', hours: 20, audience: '2 classes 3° (49 élèves)' }),
      destination({
        ...pucsLoire, dates: '26 octobre ; 7, 11 novembre ; 5, 19 décembre 2023', hours: 30, audience: '1 classe 3° CHAT (19 élèves)',
        info: '30 janvier ; 13 février ; 26 mars ; 2, 4 avril ; 7, 21 mai ; 4, 10 juin 2024',
      }),
      destination({ type: 'collège', place: 'Collège Emile Falabregue', city: 'Saint-Bonnet-le-Château', region: '42', dates: '7, 14 novembre ; 1er, 7 décembre 2023 ; 8 avril 2024', hours: 15, audience: '1 classe 4° - 3° (24 élèves)' }),
      destination({ type: 'collège', place: 'Collège Saint Alyre', city: 'Clermont-Ferrand', region: '63', dates: '10 janvier 2024', hours: 2, audience: '1 classe 3° (25 élèves)' }),
      destination({ type: 'collège', place: 'Collège du Bois de la rive', city: 'Unieux', region: '42', dates: '29 janvier ; 15 février 2024', hours: 10, audience: '1 classe 3° (25 élèves)' }),
    ],
  }),
  mediation(AUTOUR, 'FAKE', {
    workshopInfo: 'Restitution',
    workshopDestinations: [
      destination({
        ...ecolesElementaires, dates: '30 mai 2022', hours: 3, audience: '4 classes CE2 - CM1 - CM2 (98 élèves)',
        stakeholders: [delphine('Metteure en scène'), person('Fabrice Coudret', 'Comédien'), person('Clément Dubois', 'Scénographe')],
        description: html('4 ateliers tournants d’une demi-heure dans 4 espaces du Caméléon : salle de spectacle, salle d’activité, salle de sport, salle de répétitions... Travail sur la scénographie, jeux théâtraux, échauffements, répétition des saynètes sur le plateau du Caméléon) ; puis tous ensemble dans la salle de spectacle présentation au plateau des saynètes.'),
      }),
    ],
  }),

  // ----- NEVERLAND
  mediation(AUTOUR, 'NEVERLAND', {
    workshopDestinations: [
      destination({
        ...waldeck, dates: '1er avril 2022', hours: 4, audience: '1 classe 5° (30 élèves)',
        stakeholders: [julien('Auteur, Metteur en scène')],
        description: html('Atelier de mise en scène autour de l’adaptation de Peter Pan par Julien Rocha : Neverland. Présentation du texte et de ses enjeux, travail autour du texte original et de l’adaptation.'),
      }),
    ],
  }),

  // ----- ETIQUETTES
  mediation(AUTOUR, 'ETIQUETTES', {
    workshopStakeholders: [delphine('Comédienne- Metteur-en-scène')],
    workshopDescription: html('Médiation à partir de l’œuvre théâtrale Etiquette(s) de Sabine Revillet et Julien Rocha'),
    workshopDestinations: [
      destination({ type: 'élémentaire', place: 'École Primaire Félix Thonat', city: 'Cournon d’Auvergne', region: '63', dates: '24 au 27 avril 2023', hours: 12, audience: '2 classes CP (49 élèves)' }),
      destination({ type: 'élémentaire', place: 'École élémentaire Henri Bournel', city: 'Cournon d’Auvergne', region: '63', audience: '2 classes CP & CE1 (37 élèves)' }),
      destination({ type: 'élémentaire', place: 'École élémentaire Lucie Aubrac', city: 'Cournon d’Auvergne', region: '63', audience: '2 classes CP & Ulis (33 élèves)' }),
    ],
  }),

  // ----- TKT
  mediation(AUTOUR, 'TKT (Je veux tout)', {
    workshopStakeholders: [julien('Auteur - Metteur-en-scène'), person('Mathieu Heyraud', 'Chorégraphe')],
    workshopDescription: html('Médiation, ateliers d’écriture, mise au plateau, mise en corps et création à partir de Pinocchio et de l’adaptation TKT de Julien Rocha'),
    workshopDestinations: [
      destination({
        type: 'élémentaire', place: 'Groupe scolaire Jules Ferry', partner: 'dans le cadre du dispositif Notre Ecole Faisons-Là Ensemble (NEFLE)', city: 'Le Chambon-Feugerolles', region: '42',
        dates: '3, 17 octobre, 14, 21, 28 novembre & 12 décembre 2024 ; 16, 17 janvier, 6, 13 février, 13, 20, 27 mars, 10, 17 avril & 5 mai 2025',
        hours: 55, audience: '4 classes de CM1 et CM2 (87 élèves)',
      }),
    ],
  }),

  // ----- RACINE CARRÉE DE FAKE
  mediation(AUTOUR, 'RACINE CARRÉE DE FAKE', {
    workshopStakeholders: [julien('Auteur - Metteur-en-scène'), person('Fanny Caron', 'interprète'), person('Ayoub Kalouchi', 'interprète'), person('Hugo Anguenot', 'interprète')],
    workshopDestinations: [
      destination({ ...vinci, place: 'Lycée L. de vinci', dates: '6 au 11 décembre 2024', hours: 8, info: 'médiation et travail d’appréhension du plateau', sections: ['4 classes de seconde'], participantsNumber: 80, participantsApprox: true }),
      destination({ type: 'collège', place: 'Collège E. Falabregues', city: 'Saint-Bonnet-le-Château', region: '42', dates: '20 au 24 janvier 2025', hours: 6, info: 'médiation et travail d’appréhension du plateau', sections: ['3 classes de troisième'], participantsNumber: 60, participantsApprox: true }),
      destination({ type: 'autre', place: 'Maison de la Culture', city: 'Firminy', region: '42', dates: '17 au 21 février 2025', hours: 4, info: 'médiation et répétition publique', sections: ['2 classes du Lycée Albert Camus'], participantsNumber: 40, participantsApprox: true }),
    ],
  }),

  /* ============================================================
     PUBLIC SCOLAIRE
  ============================================================ */

  mediation(SCOLAIRE, 'IMPATIENTES (PORTRAITS DE FEMMES)', {
    workshopInfo: 'Projet Lauréat de la Fondation Casino',
    workshopStakeholders: [julien('Metteur en scène'), person('Elsa Imbert', 'Metteure en scène, comédienne'), person('Mathieu Heyraud', 'Chorégraphe'), person('Aude Shmitter', 'Autrice'), person('Alix Denambride', 'Autrice')],
    workshopDescription: html(
      'Aujourd’hui, le regard posé sur les femmes est en train de changer. Notre rôle est de susciter l’interrogation des garçons comme des filles sur cette évolution, les ouvrir à une réflexion personnelle par rapport à leur propre cheminement. Certaines collégiennes ont du mal à trouver leur place et à oser s’affirmer dans un univers encore pétri de préjugés : comment leur insuffler de l’ambition pour qu’elles sortent de ce carcan ? Comment redonner du sens à l’école et les aider à devenir des êtres autonomes et indépendantes ? Comment peut-on leur donner confiance pour qu’elles soient fières de réussir ? Comment le lien intergénérationnel peut devenir moteur dans ce chemin vers l’égalité des chances ? Comment les garçons ont aussi un rôle à jouer dans cette évolution des mentalités ?',
      'Projet sur 2 ans avec le Collège du Puits de la Loire Saint-Etienne (42).',
      'Travail avec toutes les classes de 6ème pour le parcours découverte, une classe de 6ème pour la danse, tous les élèves de 5ème du collège dans le cadre des ateliers d’écriture, un groupe spécifique constitué de différents niveaux dans le cadre d’un atelier musical et avec la classe à horaires aménagés théâtre du niveau 4ème puis 3ème pour la partie théâtrale.'
    ),
    workshopDestinations: [
      destination({ ...pucsLoire, dates: '23, 27 septembre ; 5, 12, 19 octobre ; 16, 23, 30 novembre ; 7, 14 décembre 2021', hours: 20, sections: ['Classes 4ème – 3ème'], participantsNumber: 18 }),
      destination({
        ...pucsLoire,
        dates: '17, 18, 20, 21, 24, 25, 27, 28, 31 janvier ; 1, 3, 4, 8 février ; 1, 3, 8, 10, 15, 17, 24 mars ; 12 avril ; 5, 19, 24, 31 mai ; 2, 4, 7, 13 juin ; 26, 27 septembre ; 4, 11, 18, 20 octobre ; 10 novembre ; 6, 8, 13 décembre 2022',
        hours: 181, participantsNumber: 180,
      }),
      destination({ ...pucsLoire, dates: '3, 26 janvier ; 2, 28 février ; 9, 14, 23 mars ; 4, 6, 2, 25, 26, 27, 28 avril ; 2, 25, 30 mai ; 1, 2, 5 juin 2023', hours: 124, participantsNumber: 40 }),
    ],
  }),
  mediation(SCOLAIRE, 'FONTAINES DE FABLES', {
    workshopStakeholders: [julien('Metteur en scène')],
    workshopDescription: html('Le projet co-construit avec les enseignants a permis de rapprocher la langue de Jean De La Fontaine ‘’ancienne, versifiée et savante’’ bien éloignée de la leur, et les élèves. Ils se sont appropriés deux fables, en ont proposé une interprétation libre et une proposition scénique.', 'Les élèves ont produit deux fables, les ont mises en voix, ont travaillé sur l’idée de décor et ont mis en scène (en musique pour certains).'),
    workshopDestinations: [
      destination({ type: 'élémentaire', place: 'Groupe scolaire des Lacs - Ecole élémentaire', city: 'Aydat', region: '63', dates: '16-30 octobre ; 14 décembre 2021', hours: 9, audience: 'CE2 - CM2 2 classes (56 élèves)' }),
      destination({ type: 'élémentaire', place: 'Coopérative scolaire Rochefort Montage', city: 'Perpezat', region: '63', dates: '6, 20 janvier ; 17 février ; 18 mars 2022', hours: 11, audience: 'Multi niveaux 2 classes (41 élèves)' }),
    ],
  }),
  mediation(SCOLAIRE, 'OPTION THÉÂTRE', {
    workshopStakeholders: [cedric('Comédien, Metteur en scène')],
    workshopDestinations: [
      destination({ ...vinci, dates: '18 janvier, 12, 13 avril, 4, 6, 18 & 20 mai, 3 juin 2022', hours: 24, audience: '1 Classe Terminale (14 élèves)' }),
      destination({ ...vinci, dates: '3 février ; 21 mars ; 26 avril ; 23, 24 mai 2023', hours: 20, audience: '1 Classe Terminale (13 élèves)' }),
      destination({ ...vinci, dates: '26 janvier ; 3, 24 février ; 8 mars ; 5, 12 avril ; 3, 17, 23, 24 mai 2024', hours: 21, audience: '1 Classe Terminale (16 élèves)' }),
      // « 2024 » dans le PDF, probablement une coquille : la suite des années scolaires donne 2025
      destination({ ...vinci, dates: '7, 14 janvier, 12, 21 mars, 4, 18 avril, 23 mai 2025', hours: 21, audience: '1 Classe Terminale (12 élèves)' }),
    ],
  }),
  mediation(SCOLAIRE, 'LE ROI NU (+ SPECTACLE)', {
    workshopStakeholders: [julien('Auteur, Metteur-en-scène'), delphine('Comédienne')],
    workshopDescription: html('Les élèves ont travaillé sur leur adaptation du Roi nu d’Eguéni Schwartz', 'Ils ont présenté leur spectacle mis en scène par Delphine Grept et Julien Rocha au Caméléon lors de la présentation de saison 22/23/', 'durée du spectacle 45 minutes.', 'Thèmes du spectacle : sur fond de contes pour enfants (La princesse au petit pois et Le roi nu), l’auteur fait une critique des montées du fascisme, parle des luttes des classes...', 'Tend au peuple le miroir de son inaction. Paradoxe de critiquer le Roi mais de toujours vouloir un leader pour le gouverner. Aussi puéril et dangereux soit-il.'),
    workshopDestinations: [
      destination({ ...mortaixEJS, type: 'autre', dates: '22 octobre ; 19 novembre ; 10 décembre 2021 ; 11 février ; 15 mars ; 6 mai ; 10, 14 juin 2022', hours: 36, info: '12h en 2021 + 24h en 2022', audience: 'Groupe Atelier Théâtre - 9 à 11 ans (17 participants)' }),
    ],
  }),
  mediation(SCOLAIRE, 'À LA DÉRIVE', {
    workshopStakeholders: [delphine('Comédienne')],
    workshopDestinations: [
      destination({
        ...ecolesMaternelles, dates: '7 mars 2022', hours: 3, audience: '3 classes (75 élèves)',
        description: html('Par la discussion, rappel des enjeux d’être spectateur, des différents aspects de la construction d’un spectacle et des professionnels nécessaires pour le réaliser.', 'Recherche des enjeux du titre À la dérive qui implique un laisser-aller vers l’inconnu... fait-il peur ou réserve-t-il des surprises agréables ?', 'Nous avons cherché ensemble, en vue de comprendre la notion de théâtre d’objet, recherche en commun d’un panel d’objets quotidiens qui pourrait servir à présenter un spectacle autour de la mer : des pinces à linge crabe, un requin couteau à viande, un bateau baignoire, une méduse sac plastique, etc. L’écoute de la chanson A la dérive a conclu l’atelier et a donné l’occasion de prévoir quels instruments les enfants verraient lors du spectacle. nous avons également chanté et prévu une petite chorégraphie à faire depuis son fauteuil de spectateur illustrant les paroles de la chanson.'),
      }),
    ],
  }),
  mediation(SCOLAIRE, 'JOURNAL SECRET DU PETIT POUCET', {
    workshopStakeholders: [delphine('Comédienne')],
    workshopDestinations: [
      destination({
        ...ecolesElementaires, dates: '16 mai 2022', hours: 3, audience: '4 classes CE2 - CM1 - CM2 (100 élèves)',
        description: html('Par la discussion rappel des enjeux d’être spectateur, des différents aspects de la construction d’un spectacle et des professionnels nécessaires pour le réaliser. Parcourir le conte original afin de percevoir les différences apportées par l’éclairage du « journal secret ». La notion de théâtre d’objet, théâtre d’ombre et le mapping, techniques utilisées par la Cie Les ateliers du Capricorne ont été abordés. A la lecture de plusieurs extraits, nous avons discuté du poids des surnoms et des étiquettes qu’on nous colle, de la charte des droits des enfants, des joies et des peines «remarquables».', 'Les élèves ont vu le spectacle dans le cadre de l’EJS à Pont-du-Château lors de séances scolaires le 17 mai 2022.'),
      }),
    ],
  }),
  mediation(SCOLAIRE, 'CLASSE ART DU SPECTACLE', {
    workshopDestinations: [
      destination({ ...dupuy, dates: '18 janvier ; 11 février ; 11 mars 2022', hours: 12, audience: '1 classe 2° (34 élèves)', stakeholders: [julien('Metteur en scène')] }),
      destination({ ...vinci, place: 'Lycée Léonard de Vinci', dates: '3, 24 février ; 21, 24, 28, 31 mars ; 25, 26, 28 avril ; 12, 23, 24 mai 2022', hours: 36, audience: '1 classe 2° (32 élèves)', stakeholders: [julien('Metteur en scène')] }),
      destination({ ...vinci, dates: '3, 24 février ; 21, 24, 28, 31 mars ; 25, 26, 28 avril ; 12, 23, 24 mai 2023', hours: 36, stakeholders: [cedric('Comédien, Metteur en scène')] }),
      destination({ ...vinci, dates: '26 janvier ; 3, 24 février ; 8 mars ; 5, 12 avril ; 3, 17, 23, 24 mai 2024', hours: 36, audience: '1 classe 2° (32 élèves)', stakeholders: [cedric('Comédien, Metteur en scène')] }),
      // « 4, 18 mars » dans le PDF alors que le 18 mars figure déjà dans la liste : lu « 4, 18 avril »
      destination({ ...vinci, dates: '7, 13, 17 janvier ; 18, 21, 25, 28 mars ; 4, 18 avril ; 20, 23 mai 2025', hours: 36, audience: '1 classe 2° (29 élèves)', stakeholders: [cedric('Comédien, Metteur en scène')] }),
    ],
  }),
  mediation(SCOLAIRE, 'THÉÂTRE ET ÉLOQUENCE', {
    workshopStakeholders: [delphine('Comédienne')],
    workshopDestinations: [
      destination({
        ...garcin, dates: '31 janvier ; 21 mars 2022', hours: 12, audience: '3 classes 3° (1/2 groupe) (81 élèves)',
        description: html('Au travers d’exercices de comédien et en improvisant sur la thématique de la différence (prise de conscience des différences et leurs iniquités. L’empathie. Inciter à être ouverts au monde), il a été abordé les questions de communication, de travail en équipe, d’écoute et de cohésion, d’éthique, de respect, d’équité. Chaque élève a progressé individuellement et au sein du groupe ; développer son aisance orale et corporelle ; comprendre la place du non-verbal dans la communication ; gérer ses émotions ; toucher au sensible ; travailler à la confiance en soi en se présentant au public ; connecter avec l’idée du lâcher prise ; explorer son imaginaire ; découvrir son potentiel artistique.'),
      }),
      destination({
        ...garcin, dates: '9 - 16 janvier 2023', hours: 12, audience: '3 classes 3° (1/2 groupe/classe) (78 élèves)',
        description: html('Travailler l’expression orale continue et l’échange argumenté (débat, plaidoyer...). Développer les compétences d’argumentation et d’écoute de l’autre. Donner aux élèves la possibilité et les moyens de s’engager dans leur parole. Connaître et maîtriser les structures et stratégies argumentatives. Développer la mise en voix, en geste et en espace de textes (de la lecture à voix haute à la lecture jouée et au jeu théâtral)'),
      }),
    ],
  }),
  mediation(SCOLAIRE, 'LE SOULIER', {
    workshopStakeholders: [julien('Metteur en scène')],
    workshopDestinations: [
      destination({ ...dupuy, dates: '3, 10 décembre 2021 ; 7, 18, 21 janvier ; 8, 11 février ; 1, 4, 8 mars 2022', hours: 30, info: '6h en 2021 + 24h en 2022', audience: '1 classe Terminale Option théâtre (18 élèves)' }),
    ],
  }),
  mediation(SCOLAIRE, 'LES FABLES DE LA FONTAINE', {
    workshopStakeholders: [delphine('Comédienne')],
    workshopDestinations: [
      destination({ ...garcin, dates: '11 – 25 mars 2022', hours: 12, audience: '2 classes 6° (1/2 groupe) (54 élèves)' }),
      destination({
        ...garcin, dates: '6, 7 avril 2023', hours: 16, audience: '3 classes 6° (1/2 groupe/classe) (64 élèves)',
        description: html('Découvrir les outils du comédien, comment gérer sa voix, son corps, travailler en groupe, comprendre la place du non-verbal dans les rapports entre les personnages, proposer des images physiques. Après un travail sur la compréhension de la fable (qui avait été au préalable apprise et distribuée), les élèves ont proposé au reste de la classe une improvisation sans paroles de la fable qu’ils avaient choisie (travail physique sur la création d’image, de lieux, attention portée aux rapports entre les personnages). Puis après avoir écouté les retours de leurs camarades, professeur et intervenante, ils ont présenté une scène avec leur choix de mise en scène et leur mise en voix de la fable.', 'Chaque saynète a été suivie d’échanges et de retours des spectateurs et des acteurs.'),
      }),
      destination({
        ...volvic, dates: '28 février ; 12, 13 juin 2023', hours: 16, audience: 'Atelier Théâtre - 6e 5e 4e 3e ULIS (51 élèves)',
        stakeholders: [delphine('Comédienne- Metteur-en-scène')],
        description: html('Interventions effectuées pour l’atelier théâtre du collège de Volvic mené par Cristelle Buvat, professeure de français, sont l’occasion d’apporter un regard extérieur professionnel sur la mise en scène de l’enseignante, faciliter les mouvements de groupe, affiner l’interprétation, donner des clés pour les échanges physiques entre les personnages. Les élèves se sont produits au centre culturel La Source, à Volvic le 24 juin 2023 devant parents et amis. L’expérience a été renouvelée les 8 mars, 5 avril et 17 mai 2024 (18h), les 14 février et 16 mai 2025 (12h) et devrait être reconduite en 2026.'),
      }),
    ],
  }),
  mediation(SCOLAIRE, 'L’ODYSSÉE', {
    workshopStakeholders: [delphine('Comédienne')],
    workshopDestinations: [
      destination({
        ...volvic, dates: '20 mai ; 10, 17 juin 2022', hours: 6, audience: 'Atelier Théâtre - 6e 5e 4e 3e ULIS (26 élèves)',
        description: html('Ces interventions effectuées pour l’atelier théâtre du collège de Volvic mené par Cristelle Buvat, professeure de français, ont été l’occasion d’apporter un regard extérieur professionnel sur la mise en scène de Mme Buvat, faciliter les mouvements de groupe, affiner l’interprétation, donner des clés pour les échanges physiques entre les personnages. Les élèves se sont produit au centre culturel La Source, à Volvic le 24 juin 2022 devant parents et amis.'),
      }),
    ],
  }),
  mediation(SCOLAIRE, 'TRISTESSE', {
    workshopStakeholders: [cedric('Metteur en scène')],
    workshopDestinations: [
      destination({ ...vinci, dates: '18 janvier ; 12, 13 avril ; 4, 6, 18, 20 mai ; 3 juin 2022', hours: 30, info: '30h en médiation – 32h pour l’intervenant', audience: 'Classes 2° (17 élèves)' }),
    ],
  }),
  mediation(SCOLAIRE, 'ANTIGONE', {
    workshopStakeholders: [delphine('Comédienne')],
    workshopDestinations: [
      destination({
        type: 'élémentaire', place: 'École élémentaire François Mitterand', city: 'Puy-Guillaume', region: '63', dates: '2, 9 et 16 mars 2023', hours: 8,
        sections: ['Atelier de pratique artistique Théâtre : la mythologie pour enfant', '1 classe CM1'], participantsNumber: 25,
        description: html('Après un travail d’échauffement physique et des exercices de groupe sur l’écoute et la gestion de l’espace, entreprendre des recherches autour de la figure de la résistance « dire non ». Exploration des thématiques du mythe sous un prisme personnel, à travers des improvisations les élèves ont pu traverser les états, les émotions des personnages de la pièce : dire non, ressentir de l’injustice, de l’impuissance, aimer... Interprétation en travail individuel et expérimentation grâce aux outils de l’acteur : créer un état, un personnage, des rangs sociaux, transmettre les émotions du personnage, créer des images, travailler en groupe, être à l’écoute, gérer son corps et l’espace.'),
      }),
    ],
  }),
  mediation(SCOLAIRE, 'JULIETTE ET ROMEO', {
    workshopStakeholders: [julien('Metteur en scène')],
    workshopDestinations: [
      destination({
        ...villon, dates: '29 mars, 5 avril, 10, 25 mai, 19, 20 juin 2023', hours: 30,
        sections: ['Atelier de pratique artistique Théâtre et chants', 'Atelier théâtre tous niveaux confondus'], participantsNumber: 19,
        description: html('Répétitions à partir de l’adaptation par les élèves du texte original Roméo et Juliette de William Shakespeare. Travail d’interprétation et scènes de groupes (chorégraphies des luttes entre les deux familles), travail de narration, de mise en situation, appropriation du texte, diction, travail sur les voix des adolescents/tes.', 'Restitution le 20 juin Cunlhat et 22 juin 2023 Saint Dier d’Auvergne avec la présence sur scène d’un chœur d’enfants pour les chants et d’un groupe de musique.'),
      }),
      destination({ ...villon, dates: '6 décembre 2023 ; 14 janvier, 10 avril, 15, 22 mai 2024', hours: 30, info: 'Reconduction année scolaire 2023-2024 (5h en 2023 + 25h en 2024)', sections: ['Atelier théâtre tous niveaux confondus'], participantsNumber: 22 }),
      destination({ ...villon, dates: '13 novembre & 18 décembre 2024 ; 18 & 19 mars, 14 mai 2025', hours: 25, info: 'Reconduction année scolaire 2024-2025 ; reconduction en 2025 2026', sections: ['Atelier théâtre tous niveaux confondus'], participantsNumber: 25 }),
    ],
  }),
  mediation(SCOLAIRE, 'RICHARD III', {
    workshopStakeholders: [julien('Metteur en scène')],
    workshopDestinations: [
      destination({ ...dupuy, dates: '9 décembre 2022 ; 3, 6, 10, 13, 17, 20, 31 janvier ; 28 février ; 14 mars 2023', hours: 30, info: '9h en 2022 + 21h en 2023', audience: '1 classe Terminale Option théâtre (5 élèves)' }),
    ],
  }),
  mediation(SCOLAIRE, 'ANGELS IN AMERICA - TONY KUSHNER', {
    workshopStakeholders: [julien('Metteur en scène')],
    workshopDestinations: [
      destination({ ...dupuy, dates: '12, 19, 22 décembre 2023 ; 30 janvier ; 13, 16 février ; 8, 22 mars ; 4 avril ; 7, 14, 16, 17 mai 2024', hours: 39, info: '9h en 2023 + 30h en 2024', audience: '1 classe Terminale Option théâtre (21 élèves)' }),
    ],
  }),
  mediation(SCOLAIRE, 'PHÈDRE - RACINE / CHÉREAU', {
    workshopStakeholders: [julien('Metteur en scène')],
    workshopDestinations: [
      destination({ ...dupuy, dates: '24 septembre ; 1er, 15, 18 octobre ; 12, 15, 22, 26 novembre ; 10, 17 décembre 2024 ; 11, 13 février ; 13, 15, 16 mai 2025', hours: 45, info: '30h en 2024 + 15h en 2025', audience: '1 classe Terminale Option théâtre (12 élèves)' }),
      destination({ ...dupuy, dates: '7, 10 octobre ; 14, 18, 21, 25, 28 novembre ; 5, 9, 12, 16 décembre 2025', hours: 33, audience: '1 classe Terminale Option théâtre (13 élèves)' }),
    ],
  }),
  mediation(SCOLAIRE, 'ATELIER D’ÉVEIL THÉÂTRE ET CIRQUE', {
    workshopStakeholders: [delphine('Comédienne, Metteur-en-scène'), person('Mariotte Parot', 'Circassienne'), person('Clément Dubois', 'Scénographe'), person('Julien Lemaire', 'Créateur lumière')],
    workshopDestinations: [
      destination({
        ...ecolesMaternelles, dates: '23, 30 mai ; 1er, 6, 13, 15 et 19 juin 2023', hours: 45, audience: '3 classes GS (75 élèves)',
        description: html('Eveil axé sur la reconnaissance de l’espace et du corps dans l’espace, l’écriture orale, avec une approche du cirque sur la thématique du « Jeu ou Je?»', '+ 3 h de médiation par classe sur les spectacles choisis pour composer leur parcours du spectateur.', 'Présentation le 19 juin 2023'),
      }),
    ],
  }),
  mediation(SCOLAIRE, 'ATELIER INITIATION THÉÂTRALE', {
    workshopStakeholders: [delphine('Comédienne, Metteur-en-scène'), person('Carine Meyer', 'Circassienne'), person('Clément Dubois', 'Scénographe'), cedric('Comédien, Metteur-en-scène')],
    workshopDestinations: [
      destination({
        ...ecolesElementaires, dates: '20, 27 février ; 6, 13, 20 mars ; 3, 24 avril ; 15, 22 mai ; 5 juin 2023', hours: 74, audience: '4 classes CM1 - CM2 (98 élèves)',
        description: html('Initiation théâtrale, écriture et mise en scène de saynètes à partir des mythologies.', '+ 4 h de médiation par classe sur les spectacles choisis pour composer leur parcours du spectateur.', 'Présentation le 5 juin 2023'),
      }),
    ],
  }),

  /* ============================================================
     PUBLIC HORS TEMPS SCOLAIRE
  ============================================================ */

  mediation(HORS, 'ATELIER DU MERCREDI (+ SPECTACLE)', {
    workshopStakeholders: [delphine('Comédienne'), person('Fanny Caron', 'Comédienne'), person('Hélène Cerles', 'Comédienne')],
    workshopDestinations: [
      destination({
        ...caméléon, dates: '22, 29 septembre ; 6, 13, 20 octobre ; 10, 17, 24 novembre ; 1, 8 décembre 2021 ; 5, 12, 19, 26 janvier ; 2, 9 février ; 2, 9, 13, 16, 23, 30 mars ; 4, 6, 11, 18 mai ; 1, 8, 15, 22 juin 2022',
        hours: 64, info: '20h en 2021 + spectacle et 44h en 2022', audience: 'Groupe 9 à 11 ans (11 participants)',
        description: html('Atelier théâtre et mise en scène autour de la thématique : L’effet des réseaux sociaux et des écrans sur nos vies...', 'Après une période d’initiation théâtrale composée de jeux et exercices impliquant la voix, le corps, le travail de groupe tel que l’écoute, les déplacements... les enfants ont improvisé autour de la thématique des écrans et de la virtualité dans leur vie.', 'Le spectacle joué le 22 juin a été composé de ces séances d’improvisations et d’écritures personnelles des élèves. Ils ont pu s’approprier cette thématique avec les questionnements et intérêts de leur âge (rapport familiaux, addiction aux écrans, la personnalité que l’on montre de soi et celle que nous gardons pour soi, qu’est-ce que l’amitié ? Virtuelle ou réelle ? Que faire des nombreuses informations dont nous sommes abreuvés malgré nous...)'),
      }),
    ],
  }),
  mediation(HORS, 'ATELIER DU MERCREDI / THÉÂTRE - CIRQUE (+ SPECTACLE)', {
    workshopStakeholders: [delphine('Comédienne'), julien('Auteur, Metteur-en-scène'), person('Mariotte Parot', 'Circacienne'), person('Carine Meyer', 'Circacienne')],
    workshopDestinations: [
      destination({
        ...caméléon, dates: '9, 16, 23, 30 novembre ; 7, 14 décembre 2022 ; 4, 11, 18, 25 janvier ; 1, 22 février ; 1, 8, 15, 22, 29 mars ; 5, 26 avril ; 3, 10, 24 mai 2023',
        hours: 76, info: '12h en 2022 + 64h en 2023', audience: 'Groupe 8 à 15 ans (12 participants)',
        description: html('Atelier théâtre et mise en scène autour des thématiques portées par la mythologie grecque et particulièrement le mythe d’Hercule. Après une période d’initiation aux enjeux du théâtre et cirque, improvisations autour du mythe et ré appropriation de celui-ci pour composer le spectacle.', 'Présentation le 24 mai 2023'),
      }),
    ],
  }),
  mediation(HORS, 'GROUPE ATELIER THÉÂTRE', {
    workshopStakeholders: [delphine('Comédienne, Metteur-en-scène')],
    workshopDestinations: [
      destination({
        ...mortaixEJS, dates: '21 octobre, 18 novembre, 16 décembre 2022 ; 27 janvier ; 24 février ; 17 mars ; 28 avril ; 24, 25 mai 2023',
        hours: 40, info: '16h en 2022 + 24h en 2023', audience: 'Groupe 9 à 11 ans (18 participants)',
        description: html('Les élèves travaillent sur une adaptation de l’œuvre d’Homère qu’ils présentent au Caméléon en fin de saison 22/23 (durée prévue 45 minutes).'),
      }),
    ],
  }),
  mediation(HORS, 'STAGE ADO', {
    workshopStakeholders: [person('Cédric Jonchière', 'Comédien')],
    workshopDestinations: [
      destination({
        type: 'autre', place: 'Espace Beaufort', partner: '*Ecole du jeune spectateur', dates: '25, 26, 27, 28 avril 2022', hours: 20, audience: 'Groupe 12 à 15 ans (14 participants)',
        description: html('Les rapports familiaux et la barrière entre le monde réel et le monde virtuel.', 'Quartier 3,J.Haley. EPISODE 2 Le Quartier 3 est un jeu vidéos où ton quartier est reproduit numériquement. Tu y trouveras des avatars de tes amis et de tes parents, ce qui ne facilitera pas la distinction entre ce qui est jeu, et ce qui est réel...', 'Dans le cadre de la réflexion sur les écrans/les réseaux, la proposition est de reprendre ou de découvrir l’exploration du Quartier 3 :', 'Deux axes de travail :', '-réalisations collectives autour des scènes proposées par le texte, creusant la questions des rapports familiaux.', '-réalisations individuelles offrant à chacun d’éveiller sa créativité, notamment par le biais des «soluces» : de petits intermèdes permettant de laisser libre cours à son imaginaire en créant la créature de son choix pour créer son personnage.', 'Avec le frottement entre réel et frontières du jeu vidéo (ou du théâtre), c’est surtout le désir dévorant pour l’invention d’autres mondes qui est mis en pratique.'),
      }),
      destination({
        ...caméléon, dates: '23, 24, 25, 26 août 2022', hours: 20, audience: 'Groupe 12 à 15 ans (17 participants)',
        description: html('Aborder le texte visuel en développant des scénarios personnels avec la perspective de réaliser sa propre histoire dans l’espace... En dialogue avec des images de référence-illustrations de Fabienne Cinquin pour les plus jeunes, tableaux de René Magritte pour les plus grands, les participants sont accompagnés dans l’invention d’histoires muettes pour mieux mettre en jeu le corps : ils sont de petits Charlie Chaplin à la recherche de la mécanique ludique de l’image. Comment une action en entraîne une autre, de façon drôle et inattendue, avec l’image cadre comme appui.'),
      }),
    ],
  }),
  mediation(HORS, 'STAGE ADO / LA MYTHOLOGIE', {
    workshopStakeholders: [delphine('Comédienne')],
    workshopDestinations: [
      destination({
        ...caméléon, dates: '25, 26, 27, 28 octobre 2022', hours: 20, audience: 'Groupe 10 à 15 ans (7 participants)',
        description: html('Recherche théâtrale axée sur l’interprétation, l’écriture et l’improvisation autour de la mythologie et du mythe. Les participants explorent la littérature, BD, extraits vidéo, tradition orale, pour tenter de comprendre ce qui constitue un mythe : un héros ? (Ulysse perdu sur les flots?) Une quête ? (une conquête?) Un temps ? (il y a longtemps...) Un lieu ? (où?!) Une figure monstrueuse ? (La méduse, le cyclope, la déesse...) dans l’objectif de créer ses propres mythologies personnelles. Après un temps d’improvisation sur les mythes originaux, puis un travail d’écriture individuelle, chaque participant a mis en scène sa mythologie ; ses douze travaux d’Hercule (vaincre un grand frère qui a toujours raison, trouver sa salle de classe, aller aux USA...). La session s’est finalisée avec cette version de l’Odyssée, chaque participant ayant en charge l’écriture et la mise en scène d’une étape du voyage ; étapes qui ont ensuite été rassemblées et jouées devant le personnel du théâtre.'),
      }),
    ],
  }),
  mediation(HORS, 'STAGE ADO / THÉÂTRE ET CIRQUE', {
    workshopStakeholders: [delphine('Comédienne, Metteur-en-scène'), person('Illouz Bogdan', 'Circassien')],
    workshopDestinations: [
      destination({
        ...caméléon, dates: '22 au 25 août 2023', hours: 40, audience: 'Groupe 12 à 15 ans (17 participants)',
        description: html('Recherche théâtrale axée sur l’interprétation, l’écriture et l’improvisation, avec une approche du cirque sur la thématique de la « Surprise ! ».'),
      }),
    ],
  }),
  mediation(HORS, 'ATELIER DE PRATIQUE ARTISTIQUE - CRÉATION D’UNE OEUVRE THÉÂTRALE', {
    workshopStakeholders: [cedric('Metteur en scène')],
    workshopDestinations: [
      destination({ ...vinci, dates: '3 février ; 21, 24, 28 mars ; 25, 26 avril ; 23, 24 mai 2022', hours: 36, info: 'Texte monté : montage sur la jeunesse.', sections: ['Classes 2° à Terminale'], participantsNumber: 18 }),
      destination({ ...vinci, dates: '3, 24 février ; 21, 24, 28, 31 mars ; 25, 26, 28 avril ; 12, 23, 24 mai 2023', hours: 36, info: 'Texte monté : montage sur le grand âge.', sections: ['Classes 2° à Terminale'], participantsNumber: 17 }),
      destination({ ...vinci, dates: '23 janvier ; 8 mars ; 9, 10 avril ; 14, 15, 21, 22, 24 mai 2024', hours: 36, info: 'Texte monté : L’amour, François Begaudeau.', sections: ['Classes 2° à Terminale'], participantsNumber: 17 }),
      destination({ ...vinci, dates: '7, 14 janvier ; 12, 18, 19, 25, 26 mars ; 2, 16 avril ; 19, 20, 21 mai 2025', hours: 46, info: 'Texte monté : Le poids des fourmis, David Paquet.', sections: ['Classes 2° à Terminale'], participantsNumber: 15 }),
    ],
  }),

  /* ============================================================
     PUBLIC UNIVERSITAIRE
  ============================================================ */

  mediation(UNIVERSITAIRE, 'THÉÂTRE ET COMMUNICATION : LA DIFFÉRENCE (I)', {
    workshopStakeholders: [delphine('Comédienne')],
    workshopDescription: html('Thématique artistique : La différence / les réseaux sociaux / la vie virtuelle', 'Atelier d’improvisation et création de saynètes en lien avec leurs réflexions et questionnements.', 'Ateliers de pratique artistique du théâtre. Le corps, l’espace (les mouvements de plateau). Savoir faire des propositions et les faire grandir.', 'Projet sur la durée pour prendre le temps d’une mise en confiance.', 'L’écoute entre les étudiants est le premier pas du spectateur. Echange autour des métiers du spectacle.', 'La découverte et l’appropriation d’un texte théâtral contemporain'),
    workshopDestinations: [
      destination({ ...polytech, city: 'Clermont-Ferrand', region: '63', dates: '12, 13, 14 janvier 2022', hours: 20, audience: '2 groupes Génie Electrique (41 étudiants)' }),
      destination({ ...polytech, city: 'Clermont-Ferrand', region: '63', dates: '3, 4, 5 octobre 2022', hours: 18, audience: '3 groupes Génie Civil (67 étudiants)' }),
      destination({ ...polytech, city: 'Clermont-Ferrand', region: '63', dates: '26, 28 septembre ; 2 octobre 2023', hours: 18, sections: ['3 groupes Génie Civil (23 / 29 / 26 étudiants)'] }),
      destination({ ...polytech, city: 'Clermont-Ferrand', region: '63', dates: '9, 10, 11 janvier 2024', hours: 20, sections: ['2 groupes Génie Electrique (13 / 15 étudiants)'] }),
      destination({ ...polytech, city: 'Clermont-Ferrand', region: '63', dates: '30 septembre, 1er, 2 octobre 2024', hours: 18, audience: '3 groupes Génie Civil (64 étudiants)' }),
      destination({ ...polytech, city: 'Clermont-Ferrand', region: '63', dates: '8, 9, 10 janvier 2025', hours: 24, audience: '2 groupes Génie Electrique (28 étudiants)' }),
      destination({ ...polytech, city: 'Clermont-Ferrand', region: '63', dates: '12, 22, 23 septembre 2025', hours: 24, audience: '3 groupes Génie Civil (62 étudiants)' }),
      destination({ ...polytech, city: 'Montluçon', region: '03', dates: '23, 24 novembre 2022', hours: 12, audience: '1 groupe Génie Système Production (16 étudiants)' }),
      destination({ ...polytech, city: 'Montluçon', region: '03', dates: '30 novembre ; 1er décembre 2023', hours: 12, sections: ['2 groupes Génie Système Production (14 / 15 étudiants)'] }),
      destination({ ...polytech, city: 'Montluçon', region: '03', dates: '16, 17 novembre 2024', hours: 16, audience: '1 groupe Génie Système Production (16 étudiants)' }),
      destination({ ...polytech, city: 'Montluçon', region: '03', dates: '27, 28 novembre 2024', hours: 16, audience: '1 groupe Génie Système Production (19 étudiants)' }),
      destination({
        type: 'université', place: 'Université Clermont-Auvergne SUC Blaise Pascal', city: 'Clermont-Ferrand', region: '63', dates: '5, 6 mars ; 2, 3 avril ; 14, 15 mai 2022', hours: 48,
        info: 'suite en 2026, les 7, 8, 9 janvier, (24h)', audience: '3 groupes (45 étudiants)',
      }),
    ],
  }),
  mediation(UNIVERSITAIRE, 'THÉÂTRE ET COMMUNICATION : LA DIFFÉRENCE (II)', {
    workshopInfo: 'Proposition pour les étudiants ingénieurs Polytech et week-ends tout public',
    workshopStakeholders: [delphine('Comédienne')],
    workshopDescription: html('Stage de découverte et d’initiation théâtrale pensé pour les débutants (outils du comédien, travail sur la posture et l’oralité).', 'Dans un espace temps serein et bienveillant, propre à l’échange et à la créativité, ce stage propose aux participants de chercher et connaître leurs ressources, d’apprendre à gérer leur stress, de découvrir des techniques de comédien (respiration, ancrage au sol, positionnement de la voix...), puis enfin, de travailler sur les émotions (gestion, personnification) pour finalement aboutir à des improvisations collectives.', 'Ce travail théâtral est guidé par une thématique forte - la différence - invitant à la réflexion et à l’éveil. L’écoute, la rigueur et le ludisme sont des axes directeurs de ces interventions.'),
    workshopDestinations: [
      ...[
        ['19, 20 novembre 2022', 12, 15], ['4, 5 février 2023', null, 12], ['25, 26 février 2023', 24, 13], ['25, 26 novembre 2023', 12, 7],
        ['10, 11 février 2024', 12, 3], ['2, 3 décembre 2024', 16, 11], ['25, 26 janvier 2025', 16, 9], ['15, 16 novembre 2025', 16, 12],
      ].map(([dates, hours, count], index, all) =>
        destination({
          type: 'autre', place: 'SUC - Université Clermont-Auvergne', city: 'Clermont-Ferrand', region: '63', dates, hours, participantsNumber: count,
          info: index === all.length - 1 ? 'suite en 2026, les 7 & 8 février, (16h)' : '',
        })
      ),
    ],
  }),

  /* ============================================================
     PUBLIC AMATEUR
  ============================================================ */

  mediation(AMATEUR, 'WRITTER', {
    workshopStakeholders: [julien('Metteur en scène')],
    workshopDestinations: [
      destination({
        type: 'structure culturelle', place: 'FNCTA CD 63', city: 'Clermont-Ferrand', region: '63', dates: '9 avril ; 11 juin 2022', hours: 13,
        info: 'reconduction du 22 au 26 avril 2026', participantsNumber: 6,
        description: html('Stage de dramaturgie et mise en scène. La Fédération Nationale a demandé à Julien Rocha d’intervenir auprès des metteurs en scène amateurs et amatrices de la fédération. Le but de cette formation est de donner de nouveaux axes de réflexion aux troupes régionales, de faire un état des lieux de la gestion artistique de leur pratique : de prendre confiance en leur regard, de faire des choix esthétiques, dramaturgiques nouveaux, de faire d’autres choix de textes, de réaliser un travail sur la langue, décrypter au moyen de scènes choisies en laboratoire les mouvements principaux de celles-ci, etc. (Textes abordés : grands classiques (Ibsen) à contemporains (Aubert)...)'),
      }),
    ],
  }),

  /* ============================================================
     PUBLIC PROFESSIONNEL
  ============================================================ */

  mediation(PRO, 'STAGE PRÉPARATOIRE AUX CONCOURS DES GRANDES ÉCOLES', {
    workshopDestinations: [
      destination({
        type: 'autre', place: 'Département Théâtre du conservatoire de Nantes à Rayonnement Régional', city: 'Nantes', region: '44', dates: '15, 22, 29 janvier ; 24 novembre 2022', hours: 30,
        sections: ['Elèves-comédiens (24 élèves)'], stakeholders: [cedric('Metteur en scène')],
        description: html('Stage préparatoire aux concours des grandes écoles à destination des étudiants en cycle 3 et COP-Classe Préparatoire de la spécialité Théâtre du CRR de Nantes.'),
      }),
      destination({
        type: 'autre', place: 'Département Art dramatique du CCR Conservatoire Massenet', city: 'Saint-Etienne', region: '42', dates: '19, 20, 21 janvier ; 29, 30 novembre ; 1, 2, 3 décembre 2022', hours: 43,
        sections: ['Elèves-comédiens en Cycle Orientation Professionnelle (16 élèves)'], stakeholders: [cedric('Comédien, Metteur en scène')],
        description: html('Stage préparatoire aux concours d’entrée aux grandes écoles à destination des étudiants du Cycle Orientation Professionnelle - Classe Préparatoire de la spécialité Théâtre du CRR'),
      }),
      destination({ type: 'autre', place: 'Département Art dramatique du CCR Conservatoire Massenet', city: 'Saint-Etienne', region: '42', dates: '13, 14, 15 janvier 2023', hours: 18, sections: ['Etudiants en Cycle Orientation Professionnelle'], participantsNumber: 16 }),
      destination({ type: 'autre', place: 'Département Art dramatique du CCR Conservatoire Massenet', city: 'Saint-Etienne', region: '42', dates: '19, 20, 21, 22, 23 février 2024', hours: 30, sections: ['Etudiants en Cycle Orientation Professionnelle'], participantsNumber: 17 }),
      destination({ type: 'autre', place: 'Département Art dramatique du CCR Conservatoire Massenet', city: 'Saint-Etienne', region: '42', dates: '27, 28, 29, 30 novembre 2024', hours: 24 }),
      destination({ type: 'autre', place: 'Département Art dramatique du CCR Conservatoire Massenet', city: 'Saint-Etienne', region: '42', dates: '25, 26, 27, 28 février 2025 & 1er mars 2025', hours: 30, info: 'reconduction en 2026', sections: ['Etudiants en Cycle Orientation Professionnelle'], participantsNumber: 14 }),
    ],
  }),
  mediation(PRO, 'FORMATION DES ENSEIGNANTS', {
    workshopStakeholders: [julien('Auteur, Metteur en scène et interprète')],
    workshopDestinations: [
      destination({
        type: 'autre', place: 'INSPÉ de l’académie de Lyon', dates: '21 & 27 octobre, 11 décembre 2024 ; 29 janvier, 2 & 9 avril 2025', hours: 18, participantsNumber: 12,
        info: '2 stages de 9h chacun',
        description: html('A la demande de l’INSPÉ de l’académie de Lyon, 2 stages de 9h chacun répartie à chaque fois sur trois matinées autour de l’appréhension à la table puis au plateau du texte théâtral en direction des enseignants.'),
      }),
    ],
  }),
];

/* Textes complémentaires de la page 25 (à saisir dans « TEXTES » du générateur de bilan) */
const notes = [
  {
    title: 'MÉDIATION ET TRANSMISSION POUR LA COMÉDIE DE SAINT-ÉTIENNE – CDN',
    html: html('La Comédie de Saint-Etienne - CDN fait appel jusqu’en juin 2022 à Cédric Veschambre au Lycée Léonard de Vinci de Monistrol-sur-Loire et Julien Rocha au Lycée Simone Weill de Saint-Etienne pour les options théâtre.', 'A partir de septembre 2022 la Compagnie Le Souffleur de Verre prend le relai pour les interventions de Cédric Veschambre au Lycée Léonard de Vinci de Monistrol-sur-Loire'),
  },
  {
    title: '*ECOLE DU JEUNE SPECTATEUR – LE CAMÉLEON – PONT-DU-CHÂTEAU (63)',
    html: html('La compagnie Le Souffleur de Verre est Artiste Associée au Caméléon – Pont du Château (63), scène labellisée pour l’émergence et la création en Auvergne-Rhône-Alpes 2020/2023. Elle a la responsabilité de l’Ecole du Jeune pour laquelle elle a le soutien de la DRAC Auvergne-Rhône-Alpes pôle Actions culturelles et territoriales.', 'La compagnie s’implique sur le territoire de Pont-du-Château, tout au long des saisons, avec des propositions développées pour les jeunes publics.', 'Les thématiques proposées suivent celles des créations de la compagnie pour mettre en cohérence l’école du spectateur et son travail artistique, tout en gardant un lien fort avec les autres spectacles programmés dans la saison culturelle et toujours en dialogue avec l’équipe du Caméléon.'),
  },
];

module.exports = { mediations, notes };
