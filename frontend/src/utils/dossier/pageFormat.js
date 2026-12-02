import { createContext, useContext, useEffect } from 'react';

/* Formats de page des dossiers et du bilan : A4 paysage (297 x 210 mm, le format historique) ou A4 portrait (210 x 297 mm).
   Les identifiants sont ceux du backend (backend/config/pageFormat.js) ; ils servent aussi au nom du fichier PDF.

   Toutes les valeurs qui dépendent de l'orientation sont réunies ici : dimensions de la page, largeur et hauteur
   utile des colonnes de texte, nombre de biographies par page... La mise en page (positions, tailles) est dans le SCSS
   (classe .formatPortrait, voir PagePortrait.scss). */
export const LANDSCAPE = 'A4-RVB';
export const PORTRAIT = 'A4-RVB-V';

export const FORMATS = {
  [LANDSCAPE]: {
    id: LANDSCAPE,
    portrait: false,
    label: 'A4 paysage',
    widthMm: 297,
    heightMm: 210,
    className: '',
    // colonne de texte (pages de texte, sommaire d'un multi-projets) et hauteur utile avec / sans titre
    textColumnMm: 187,
    capacityMm: 189,
    titledCapacityMm: 166,
    calendarWidthMm: 162,
    bilanWidthMm: 253,
    // page « Infos et distribution » : hauteur de la distribution
    genericCreditsCapacityMm: 123,
    // équipe : biographies par page (première page, suivantes) et hauteur utile (première page / suivantes)
    teamFirstCount: 2,
    teamCount: 3,
    teamFirstCapacityMm: 127,
    teamCapacityMm: 189,
    companyTextCapacityMm: 76,
    contactCapacityMm: 200,
  },
  [PORTRAIT]: {
    id: PORTRAIT,
    portrait: true,
    label: 'A4 portrait',
    widthMm: 210,
    heightMm: 297,
    className: 'formatPortrait',
    textColumnMm: 162,
    capacityMm: 276,
    titledCapacityMm: 253,
    calendarWidthMm: 162,
    bilanWidthMm: 170,
    genericCreditsCapacityMm: 220,
    teamFirstCount: 3,
    teamCount: 3,
    teamFirstCapacityMm: 242,
    teamCapacityMm: 276,
    companyTextCapacityMm: 138,
    contactCapacityMm: 275,
  },
};

export const FORMAT_IDS = [LANDSCAPE, PORTRAIT];

/* Format d'un brouillon (les anciens n'en ont pas : paysage) */
export const formatOf = (id) => FORMATS[id] || FORMATS[LANDSCAPE];

export const FormatContext = createContext(FORMATS[LANDSCAPE]);
export const useFormat = () => useContext(FormatContext);

/* Taille de la page à l'impression : la règle @page du SCSS est celle du paysage ; en portrait on la remplace
   le temps que l'éditeur est ouvert. */
export function usePrintPageSize(format) {
  useEffect(() => {
    if (!format.portrait) return undefined;
    const style = document.createElement('style');
    style.setAttribute('data-print-page-size', format.id);
    style.textContent = `@page { size: ${format.widthMm}mm ${format.heightMm}mm; margin: 0; }`;
    document.head.appendChild(style);
    return () => style.remove();
  }, [format]);
}

/* Largeur d'une page en pixels CSS (pour ajuster le zoom à l'écran) */
export const pageWidthPx = (format) => (format.widthMm * 96) / 25.4;
