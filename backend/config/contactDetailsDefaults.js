/* Contenu initial des coordonnées de contact (celles de la newsletter) : utilisé tant que rien n'a été
   enregistré depuis le back-office. */

const DEFAULT_CONTACT_DETAILS = [
  {
    title: 'Contact',
    html: '<div><strong>Bertrand Renard</strong></div><div>06 25 75 42 76</div><div>theatrejp.souffleur@gmail.com</div>',
  },
  {
    title: 'Responsable artistique',
    html: '<div><strong>Julien Rocha</strong></div><div>06 61 19 39 35</div><div>julienrocha.souffleurdeverre@gmail.com</div>',
  },
  {
    title: 'Administration de production, réservations pro',
    html: '<div><strong>Cédric Veschambre</strong></div><div>07 86 55 81 26</div><div>ciesouffleur@gmail.com</div><div>ciesouffleur@hotmail.fr</div>',
  },
  {
    title: '',
    html: '<div>Compagnie Le Souffleur de Verre</div><div>36 rue de Blanzat</div><div>63100 Clermont-Ferrand</div><div>souffleurdeverre.fr</div>',
  },
];

module.exports = { DEFAULT_CONTACT_DETAILS };
