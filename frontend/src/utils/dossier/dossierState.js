import {
  htmlToBlocks,
  splitLeadingItalic,
  sanitizeHtml,
  matchBiographies,
  escapeHtml,
  htmlToText,
  groupProductionRows,
} from './dossierData';
import { isUploadedPhoto } from './dossierUpload';
import { formatOf } from './pageFormat';

/* État de l'éditeur de dossier.

   state = {
     cover:     { imageUrl, x, y },                 // photo de couverture (x, y : cadrage en %)
     middle:    [ page, ... ],                      // partie 3 : pages texte et pages photo
     teamOrder: [ identifiant de biographie, ... ]  // partie 4 : ordre des biographies
   }

   page texte  : { id, type: 'text',   title, html, align: 'top' | 'center' }
   page photo  : { id, type: 'photos', slots: [ { imageUrl, x, y } x 3 ] }       */

// Dispositions d'une page photo : la zone occupée reste la même (même largeur, toute la hauteur)
export const PHOTO_LAYOUTS = {
  'three-bottom': { count: 3, label: '3 photos : deux en haut, une large en bas' },
  'three-left': { count: 3, label: '3 photos : une verticale à gauche, deux carrées à droite' },
  'two-stacked': { count: 2, label: '2 photos horizontales, l’une sur l’autre' },
  'two-columns': { count: 2, label: '2 photos verticales, côte à côte' },
  one: { count: 1, label: '1 photo' },
};
// en A4 portrait, la photo « verticale à gauche » devient une photo large en haut, avec deux photos en dessous
export const layoutLabel = (layout, portrait) =>
  portrait && layout === 'three-left' ? '3 photos : une large en haut, deux en dessous' : PHOTO_LAYOUTS[layout].label;
export const DEFAULT_LAYOUT = 'three-bottom';
export const PHOTOS_PER_PAGE = 3; // nombre de photos par défaut (disposition par défaut)

export function isValidLayout(layout) {
  return Object.prototype.hasOwnProperty.call(PHOTO_LAYOUTS, layout);
}

const PX_PER_MM = 96 / 25.4;
const TEXT_LINE_HEIGHT_PX = 12.2 * (96 / 72);

let idCounter = 0;
export function newPageId(prefix = 'page') {
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter}`;
}

export function emptyPhotoSlot() {
  return { imageUrl: '', x: 50, y: 50 };
}

export function newTextPage(overrides = {}) {
  return { id: newPageId('text'), type: 'text', title: '', html: '', align: 'top', ...overrides };
}

export function newPhotoPage(images = [], layout = DEFAULT_LAYOUT) {
  const slots = Array.from({ length: PHOTO_LAYOUTS[layout].count }, (_, index) =>
    images[index] ? { imageUrl: images[index].imageUrl, x: 50, y: 50 } : emptyPhotoSlot()
  );
  return { id: newPageId('photos'), type: 'photos', layout, slots };
}

/* Changement de disposition d'une page photo.
   - même nombre de photos : les photos restent à leur place ;
   - moins de photos que prévu : les photos présentes sont regroupées au début, les emplacements complétés ;
   - plus de photos présentes que d'emplacements : l'utilisateur doit choisir celles qu'il garde (needsChoice). */
export function planLayoutChange(page, layout) {
  const count = PHOTO_LAYOUTS[layout].count;
  if (count === page.slots.length) return { needsChoice: false, slots: page.slots };

  const filled = page.slots.map((slot, index) => ({ slot, index })).filter(({ slot }) => slot.imageUrl);
  if (filled.length > count) return { needsChoice: true, count, filled };

  const slots = filled.map(({ slot }) => slot);
  while (slots.length < count) slots.push(emptyPhotoSlot());
  return { needsChoice: false, slots };
}

/* ----------------------------------
   Page « Infos et distribution » : contenu par défaut (repris du projet) et lignes modifiables
---------------------------------- */

export function newGenericRow(overrides = {}) {
  return { id: newPageId('row'), label: '', value: '', gap: false, ...overrides };
}

/* Contenu de la page à partir des données du projet : distribution, durée, puis production
   (chaque fonction de production n'est écrite qu'une fois). Sert au départ et au « réinitialiser ». */
export function buildGenericDefaults(project) {
  const artists = project.artistsList || [];

  const rows = [
    ...artists.map((artist) => ({ label: artist.artistFunction || '', value: artist.artistName || '', gap: false })),
    ...(project.duration ? [{ label: 'Durée', value: project.duration, gap: true }] : []),
    ...groupProductionRows(project.productionList).map((row, index) => ({ ...row, gap: index === 0 })),
  ];

  return {
    title: project.title || '',
    tagline: project.moreInfos ? htmlToText(project.moreInfos) : '',
    rows: rows.map((row) => newGenericRow(row)),
  };
}

/* ----------------------------------
   Répartition par défaut du texte sur les pages
---------------------------------- */

async function measureHeights(htmlList, format) {
  if (document.fonts && document.fonts.ready) await document.fonts.ready;

  const holder = document.createElement('div');
  holder.lang = 'fr';
  holder.className = `dossierMeasure dossierTypo ${format.className}`;
  holder.style.width = `${format.textColumnMm}mm`;

  htmlList.forEach((html) => {
    const item = document.createElement('div');
    item.className = 'dossierText';
    item.innerHTML = sanitizeHtml(html);
    holder.appendChild(item);
  });

  document.body.appendChild(holder);
  const heights = [...holder.children].map((child) => child.getBoundingClientRect().height);
  holder.remove();

  return heights;
}

/* Regroupe des morceaux de texte (HTML) sur des pages, sans couper un morceau, sauf s'il est
   plus haut qu'une page (il est alors découpé par paragraphes). Retourne le HTML de chaque page. */
export async function packTextPages(itemsHtml, formatId) {
  const format = formatOf(formatId);
  const items = itemsHtml.filter((html) => html && html.trim());
  if (!items.length) return [];

  const capacity = format.capacityMm * PX_PER_MM;
  const itemHeights = await measureHeights(items, format);

  // 1) un morceau trop haut est découpé en paragraphes
  const units = [];
  items.forEach((html, group) => {
    if (itemHeights[group] <= capacity) {
      units.push({ html, group });
    } else {
      htmlToBlocks(html).forEach((block) => units.push({ html: block.html, group, spacer: block.spacer }));
    }
  });

  // 2) remplissage page par page
  const heights = await measureHeights(units.map((unit) => unit.html), format);
  const pages = [{ units: [], used: 0 }];

  units.forEach((unit, index) => {
    let page = pages[pages.length - 1];
    const previous = page.units[page.units.length - 1];
    const gap = previous && previous.group !== unit.group ? TEXT_LINE_HEIGHT_PX : 0;

    if (page.units.length > 0 && page.used + gap + heights[index] > capacity) {
      page = { units: [], used: 0 };
      pages.push(page);
    }

    if (page.units.length === 0 && unit.spacer) return; // pas de ligne blanche en haut de page

    const extraGap = page.units.length && page.units[page.units.length - 1].group !== unit.group ? TEXT_LINE_HEIGHT_PX : 0;
    page.used += extraGap + heights[index];
    page.units.push(unit);
  });

  const blank = '<div><br></div>';

  return pages
    .filter((page) => page.units.length > 0)
    .map((page) =>
      page.units
        .map((unit, index) => {
          const previous = page.units[index - 1];
          return (previous && previous.group !== unit.group ? blank : '') + unit.html;
        })
        .join('')
    );
}

/* ----------------------------------
   État initial d'un dossier
---------------------------------- */

function chunk(list, size) {
  const result = [];
  for (let i = 0; i < list.length; i += size) result.push(list.slice(i, i + size));
  return result;
}

export function coverImageIndex(project) {
  const images = project.images || [];
  return project.mainImageIndex >= 0 && project.mainImageIndex < images.length ? project.mainImageIndex : 0;
}

/* Partie 3 par défaut : le résumé principal sur la première page, les résumés secondaires à partir de
   la page suivante, puis les photos du spectacle (autres que celle de couverture) par trois. */
export async function buildInitialState(project, biographies, formatId) {
  const images = project.images || [];
  const mainIndex = coverImageIndex(project);
  const mainImage = images[mainIndex];
  const otherImages = images.filter((_, index) => index !== mainIndex);

  // la mention en italique qui ouvre la description va sur la couverture
  const { blocks } = splitLeadingItalic(htmlToBlocks(project.description));
  const descriptionHtml = blocks.map((block) => block.html).join('');

  const secondaryItems = (project.paragraphList || []).map((paragraph) => {
    const title = paragraph.paragraphTitle && paragraph.paragraphTitle.trim();
    const heading = title ? `<div><strong>${escapeHtml(title)}</strong></div><div><br></div>` : '';
    return `${heading}${paragraph.paragraphText || ''}`;
  });

  const descriptionPages = await packTextPages([descriptionHtml], formatId);
  const secondaryPages = await packTextPages(secondaryItems, formatId);

  const middle = [
    ...descriptionPages.map((html, index) =>
      newTextPage({ html, align: descriptionPages.length === 1 && index === 0 ? 'center' : 'top' })
    ),
    ...secondaryPages.map((html) => newTextPage({ html })),
    ...chunk(otherImages, PHOTOS_PER_PAGE).map((group) => newPhotoPage(group)),
  ];

  return {
    cover: { imageUrl: mainImage ? mainImage.imageUrl : '', x: 50, y: 50 },
    generic: buildGenericDefaults(project),
    middle,
    teamOrder: matchBiographies(project, biographies).map((biography) => biography._id),
    overrides: {},
  };
}

/* ----------------------------------
   Actions
---------------------------------- */

function moveItem(list, from, to) {
  if (from < 0 || to < 0 || from >= list.length || to >= list.length || from === to) return list;
  const copy = [...list];
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item);
  return copy;
}

export function dossierReducer(state, action) {
  switch (action.type) {
    case 'init':
      return action.state;

    case 'setCover':
      return { ...state, cover: { ...state.cover, ...action.patch } };

    case 'setGeneric':
      return { ...state, generic: { ...state.generic, ...action.patch } };

    // Textes modifiés pour ce dossier (couverture, équipe, compagnie, calendrier, contact) ; value null = revenir aux données d'origine
    case 'setOverride': {
      const overrides = { ...state.overrides };
      if (action.value === null || action.value === undefined) delete overrides[action.section];
      else overrides[action.section] = action.value;
      return { ...state, overrides };
    }

    case 'addPage': {
      const middle = [...state.middle];
      middle.splice(action.index, 0, action.page);
      return { ...state, middle };
    }

    case 'deletePage':
      return { ...state, middle: state.middle.filter((page) => page.id !== action.id) };

    case 'movePage': {
      const from = state.middle.findIndex((page) => page.id === action.id);
      const to = action.overId ? state.middle.findIndex((page) => page.id === action.overId) : action.index;
      return { ...state, middle: moveItem(state.middle, from, to) };
    }

    case 'updatePage':
      return {
        ...state,
        middle: state.middle.map((page) => (page.id === action.id ? { ...page, ...action.patch } : page)),
      };

    case 'setLayout':
      return {
        ...state,
        middle: state.middle.map((page) => (page.id === action.id ? { ...page, layout: action.layout, slots: action.slots } : page)),
      };

    case 'updateSlot':
      return {
        ...state,
        middle: state.middle.map((page) =>
          page.id === action.pageId
            ? { ...page, slots: page.slots.map((slot, index) => (index === action.slotIndex ? { ...slot, ...action.patch } : slot)) }
            : page
        ),
      };

    case 'moveBio': {
      const from = state.teamOrder.indexOf(action.id);
      const to = state.teamOrder.indexOf(action.overId);
      return { ...state, teamOrder: moveItem(state.teamOrder, from, to) };
    }

    default:
      return state;
  }
}

/* ----------------------------------
   Enregistrement / ouverture d'un brouillon
---------------------------------- */

/* Contenu envoyé au serveur (et comparé pour détecter les modifications non enregistrées) */
export function serializeDraft(state, name) {
  return {
    name,
    cover: { imageUrl: state.cover.imageUrl, x: state.cover.x, y: state.cover.y },
    generic: {
      title: state.generic.title,
      tagline: state.generic.tagline,
      rows: state.generic.rows.map((row) => ({ label: row.label, value: row.value, gap: Boolean(row.gap) })),
    },
    middle: state.middle.map((page) =>
      page.type === 'photos'
        ? {
            pageId: page.id,
            type: 'photos',
            layout: page.layout || DEFAULT_LAYOUT,
            slots: page.slots.map((slot) => ({ imageUrl: slot.imageUrl, x: slot.x, y: slot.y })),
          }
        : { pageId: page.id, type: 'text', title: page.title, html: page.html, align: page.align }
    ),
    teamOrder: state.teamOrder,
    overrides: serializeOverrides(state.overrides || {}),
  };
}

/* Textes modifiés : seules les sections modifiées sont enregistrées (les autres suivent les données du projet / du site) */
function serializeOverrides(overrides) {
  const result = {};

  if (overrides.cover) {
    result.cover = {
      title: overrides.cover.title,
      credits: overrides.cover.credits.map((credit) => ({ label: credit.label, value: credit.value })),
      notes: [...overrides.cover.notes],
    };
  }
  if (overrides.team) {
    result.team = Object.entries(overrides.team).map(([bioId, member]) => ({ bioId, name: member.name, role: member.role, html: member.html }));
  }
  if (overrides.company) {
    result.company = {
      title: overrides.company.title,
      paragraphs: [...overrides.company.paragraphs],
      quote: overrides.company.quote,
      signature: overrides.company.signature,
      photoCredit: overrides.company.photoCredit,
    };
  }
  if (overrides.calendar) {
    result.calendar = overrides.calendar.map((group) => ({
      type: group.type,
      items: group.items.map((item) => ({ dates: item.dates, lines: [...item.lines] })),
    }));
  }
  if (overrides.contact) {
    result.contact = overrides.contact.map((item) => ({ title: item.title, html: item.html }));
  }

  return result;
}

function restoreOverrides(saved) {
  const result = {};
  if (!saved || typeof saved !== 'object') return result;
  const text = (value) => (typeof value === 'string' ? value : '');
  const list = (value) => (Array.isArray(value) ? value : []);

  if (saved.cover) {
    result.cover = {
      title: text(saved.cover.title),
      credits: list(saved.cover.credits).map((credit) => ({ label: text(credit.label), value: text(credit.value) })),
      notes: list(saved.cover.notes).map(text),
    };
  }
  if (saved.team && saved.team.length) {
    result.team = {};
    saved.team.forEach((member) => {
      result.team[member.bioId] = { name: text(member.name), role: text(member.role), html: text(member.html) };
    });
  }
  if (saved.company) {
    result.company = {
      title: text(saved.company.title),
      paragraphs: list(saved.company.paragraphs).map(text),
      quote: text(saved.company.quote),
      signature: text(saved.company.signature),
      photoCredit: text(saved.company.photoCredit),
    };
  }
  if (saved.calendar) {
    result.calendar = list(saved.calendar).map((group) => ({
      type: text(group.type),
      items: list(group.items).map((item) => ({ dates: text(item.dates), lines: list(item.lines).map(text) })),
    }));
  }
  if (saved.contact) {
    result.contact = list(saved.contact).map((item) => ({ id: newPageId('contact'), title: text(item.title), html: text(item.html) }));
  }

  return result;
}

/* État de l'éditeur à partir d'un brouillon enregistré, recalé sur le projet actuel :
   - une photo qui n'est plus dans le projet laisse son emplacement vide (avec un avertissement) ;
   - les biographies qui ne sont plus dans la distribution disparaissent, les nouvelles arrivent à la fin. */
export function buildStateFromDraft(draft, project, biographies) {
  const projectUrls = new Set((project.images || []).map((image) => image.imageUrl));
  let missingPhotos = 0;

  const keepPhoto = (photo) => {
    const imageUrl = photo && photo.imageUrl ? photo.imageUrl : '';
    const x = photo && Number.isFinite(photo.x) ? photo.x : 50;
    const y = photo && Number.isFinite(photo.y) ? photo.y : 50;
    if (imageUrl && !projectUrls.has(imageUrl) && !isUploadedPhoto(imageUrl)) {
      missingPhotos += 1;
      return { imageUrl: '', x: 50, y: 50 };
    }
    return { imageUrl, x, y };
  };

  const cover = keepPhoto(draft.cover);

  const middle = (draft.middle || []).map((page) => {
    if (page.type !== 'photos') {
      return {
        id: page.pageId,
        type: 'text',
        title: page.title || '',
        html: page.html || '',
        align: ['top', 'center', 'bottom'].includes(page.align) ? page.align : 'top',
      };
    }

    // anciens brouillons : pas de disposition enregistrée = trois photos (disposition par défaut)
    const layout = isValidLayout(page.layout) ? page.layout : DEFAULT_LAYOUT;
    const slots = Array.from({ length: PHOTO_LAYOUTS[layout].count }, (_, index) => keepPhoto(page.slots && page.slots[index]));
    return { id: page.pageId, type: 'photos', layout, slots };
  });

  const current = matchBiographies(project, biographies).map((biography) => biography._id);
  const saved = (draft.teamOrder || []).filter((id) => current.includes(id));
  const teamOrder = [...saved, ...current.filter((id) => !saved.includes(id))];

  const warnings = [];
  if (missingPhotos) {
    warnings.push(
      missingPhotos === 1
        ? 'Une photo de ce brouillon n’est plus dans le projet : son emplacement est vide.'
        : `${missingPhotos} photos de ce brouillon ne sont plus dans le projet : leurs emplacements sont vides.`
    );
  }

  // brouillons enregistrés avant que cette page soit modifiable : on reprend les données du projet
  const generic = draft.generic
    ? {
        title: draft.generic.title || '',
        tagline: draft.generic.tagline || '',
        rows: (draft.generic.rows || []).map((row) => newGenericRow({ label: row.label || '', value: row.value || '', gap: Boolean(row.gap) })),
      }
    : buildGenericDefaults(project);

  return { state: { cover, generic, middle, teamOrder, overrides: restoreOverrides(draft.overrides) }, warnings };
}
