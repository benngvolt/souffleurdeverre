/* Page « La compagnie » : texte d'origine (dossier GYNT), modifiable dossier par dossier dans l'éditeur.
   Les crédits et contacts, eux, viennent de la base de données (onglet CRÉDITS ET CONTACT du back-office). */
export const COMPANY_PAGE = {
  title: 'La compagnie',
  paragraphs: [
    'La Compagnie Le Souffleur de Verre a vu le jour en Auvergne en juillet 2003. Sa responsabilité artistique est aujourd’hui assumée par Julien Rocha et la responsabilité administrative et de production par Cédric Veschambre.',
    'Accompagnés des créateurs du plateau (artistes et techniciens), le travail de la compagnie donne une place importante à l’écriture contemporaine et au travail de direction d’acteur. Les créations sont à part égale à destination du public adulte et à destination du jeune public. Le travail artistique est mené en parallèle avec celui du territoire dont des actions auprès des habitants. La compagnie a été en résidence à Cournon d’Auvergne 2004/11, à Monistrol sur Loire 2012/15, associée à la Comédie de Saint-Étienne 2013/16, associée et responsable de l’École du jeune spectateur au Caméléon à Pont-du-Chateau, scène labellisée pour l’émergence et la création en Auvergne-Rhône-Alpes 2020/23 et conventionnée avec la Ville de Clermont-Ferrand pour son projet artistique actuel.',
  ],
  quote: '« Tendre vers un théâtre citoyen. Déployer ainsi des problématiques qui appartiennent au monde et faire du plateau un lieu de l’écrit, un lieu de parole et un lieu de plaisir qui s’adresse à tous. Un théâtre épique où l’acteur est à la fois figures tragicomiques, créateur d’images, porteur de sens. Un théâtre qui cultive le dialogue, l’ouverture sur le débat. Un théâtre pour tous les publics. »',
  signature: 'Julien Rocha & Cédric Veschambre',
  photoCredit: '© Julien Bruhat',
};

/* Mentions fixes de la page contact (valeurs du dossier GYNT), ajoutées après les coordonnées du site.
   Modifiables dossier par dossier comme le reste de la page. */
export const CONTACT_FIXED_BLOCKS = [
  {
    title: 'Crédits',
    html: '<div>Identité visuelle et logo Compagnie Souffleur de Verre © Ben Gibert</div><div>www.bengibert.com</div>',
  },
  {
    title: '',
    html:
      '<div>La Compagnie Le Souffleur de Verre est conventionnée</div><div>avec le Ministère de la Culture/Drac Auvergne-Rhône-Alpes,</div>' +
      '<div>la Région Auvergne-Rhône-Alpes, et la Ville de Clermont-Ferrand.</div>',
  },
];

/* Format de page (A4 paysage). Les dimensions sont reprises dans le SCSS. */
export const PAGE = {
  widthMm: 297,
  heightMm: 210,
};
