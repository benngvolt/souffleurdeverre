/* Contenu initial des crédits et contact : repris de l'ancienne modale Contact du site et de la page Contact du
   dossier artistique. Utilisé tant que rien n'a été enregistré depuis le back-office. */

const DEFAULT_CREDITS = [
  {
    title: 'Responsable artistique',
    html: '<div><strong>Julien Rocha</strong></div><div><br></div><div>06 61 19 39 35</div><div>julien.rocha63@gmail.com</div>',
    showOnSite: true,
    showInDossier: true,
  },
  {
    title: 'Administration de production',
    html: '<div><strong>Cédric Veschambre</strong></div><div><br></div><div>07 86 55 81 26</div>',
    showOnSite: true,
    showInDossier: true,
  },
  {
    title: 'Fiche technique et administration',
    html: '<div>ciesouffleur@hotmail.com</div><div><br></div><div>Compagnie Le Souffleur de Verre</div><div>36 rue de Blanzat</div><div>63100 Clermont-Ferrand</div>',
    showOnSite: true,
    showInDossier: true,
  },
  {
    title: '',
    html: '<div>souffleurdeverre.fr</div>',
    showOnSite: false,
    showInDossier: true,
  },
  {
    title: 'Crédit',
    html: '<div>Identité visuelle et logo Compagnie Souffleur de Verre © Ben Gibert</div><div><a href="https://www.bengibert.com">www.bengibert.com</a></div>',
    showOnSite: true,
    showInDossier: true,
  },
  {
    title: '',
    html: '<div>La Compagnie Le Souffleur de Verre est conventionnée</div><div>avec le Ministère de la Culture/Drac Auvergne-Rhône-Alpes,</div><div>la Région Auvergne-Rhône-Alpes, et la Ville de Clermont-Ferrand.</div>',
    showOnSite: false,
    showInDossier: true,
  },
];

module.exports = { DEFAULT_CREDITS };
