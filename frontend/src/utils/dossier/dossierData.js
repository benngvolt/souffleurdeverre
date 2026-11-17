import DOMPurify from 'dompurify';

/* Fonctions pures qui transforment les données d'un projet (API) en contenu
   prêt à être mis en page dans le générateur de dossier artistique. */

const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

export function slugify(text) {
  return text
    .toString()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/* ----------------------------------
   HTML (éditeur trix) -> blocs
---------------------------------- */

const SANITIZE_OPTIONS = {
  ALLOWED_TAGS: ['div', 'p', 'br', 'strong', 'b', 'em', 'i', 'u', 'a', 'ul', 'ol', 'li', 'h1', 'blockquote', 'span', 'del', 'sup', 'sub'],
  ALLOWED_ATTR: ['href'],
};

export function sanitizeHtml(html) {
  return DOMPurify.sanitize(html || '', SANITIZE_OPTIONS);
}

export function htmlToText(html) {
  const doc = new DOMParser().parseFromString(sanitizeHtml(html), 'text/html');
  return (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
}

/* Découpe un HTML en blocs de premier niveau (un <div> trix = un bloc).
   Les blocs vides sont des "espaceurs" (ligne blanche) : on supprime ceux du début,
   de la fin, et on fusionne les doublons. */
export function htmlToBlocks(html) {
  const clean = sanitizeHtml(html);
  if (!clean.trim()) return [];

  const doc = new DOMParser().parseFromString(`<body>${clean}</body>`, 'text/html');
  const raw = [];

  doc.body.childNodes.forEach((node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      if (node.textContent.trim()) {
        const wrapper = doc.createElement('div');
        wrapper.textContent = node.textContent;
        raw.push({ html: wrapper.outerHTML, spacer: false });
      }
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    raw.push({ html: node.outerHTML, spacer: !node.textContent.trim() });
  });

  const blocks = [];
  raw.forEach((block) => {
    const previous = blocks[blocks.length - 1];
    if (block.spacer && (!previous || previous.spacer)) return;
    blocks.push(block);
  });
  while (blocks.length && blocks[blocks.length - 1].spacer) blocks.pop();

  return blocks;
}

/* Si le premier bloc n'est composé que de texte en italique (ex. « Texte lauréat de
   l'aide à la création... »), on l'extrait : il sert de mention sur la couverture. */
export function splitLeadingItalic(blocks) {
  if (!blocks.length) return { lead: '', blocks };

  const body = new DOMParser().parseFromString(blocks[0].html, 'text/html').body;
  const text = body.textContent.trim();
  if (!text) return { lead: '', blocks };

  const walker = body.ownerDocument.createTreeWalker(body, NodeFilter.SHOW_TEXT);
  let onlyItalic = true;
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (node.textContent.trim() && !node.parentElement.closest('em, i')) {
      onlyItalic = false;
      break;
    }
  }
  if (!onlyItalic) return { lead: '', blocks };

  const rest = blocks.slice(1);
  while (rest.length && rest[0].spacer) rest.shift();
  return { lead: text, blocks: rest };
}

/* ----------------------------------
   Dates
---------------------------------- */

function parseDay(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value || '');
  return match ? { y: Number(match[1]), m: Number(match[2]) - 1, d: Number(match[3]) } : null;
}

export function formatDateRange(start, end, withYear = false) {
  const a = parseDay(start);
  const b = parseDay(end);
  if (!a) return '';

  const fmt = (day, { month = true, year = false } = {}) =>
    `${day.d}${month ? ` ${MONTHS[day.m]}` : ''}${year ? ` ${day.y}` : ''}`;

  if (!b || (a.y === b.y && a.m === b.m && a.d === b.d)) return fmt(a, { year: withYear });
  if (a.y !== b.y) return `${fmt(a, { year: true })} au ${fmt(b, { year: true })}`;
  if (a.m === b.m) return `${a.d} au ${fmt(b, { year: withYear })}`;
  return `${fmt(a, {})} au ${fmt(b, { year: withYear })}`;
}

export function formatCreationDate(value) {
  const match = /^(\d{4})(?:-(\d{2}))?/.exec(value || '');
  if (!match) return value || '';
  return match[2] ? `${MONTHS[Number(match[2]) - 1]} ${match[1]}` : match[1];
}

/* Calendrier de création du dossier : seulement les résidences d'écriture puis de création
   (ni répétitions, ni laboratoires, ni autres), dans cet ordre. */
const CALENDAR_TYPES = ["residences d'ecriture", 'residences de creation'];

function residencyKey(type) {
  return normalizeText(String(type || '').replace(/[’‘]/g, "'"));
}

export function calendarGroups(residenciesList = []) {
  const kept = (residenciesList || []).filter((residency) => CALENDAR_TYPES.includes(residencyKey(residency.residencyType)));

  return groupResidencies(kept).sort(
    (a, b) => CALENDAR_TYPES.indexOf(residencyKey(a.type)) - CALENDAR_TYPES.indexOf(residencyKey(b.type))
  );
}

/* Résidences regroupées par type, triées par date. L'année n'est affichée que si
   le groupe s'étend sur plusieurs années. */
export function groupResidencies(list = []) {
  const sorted = [...list]
    .filter((residency) => residency.startDates)
    .sort((a, b) => a.startDates.localeCompare(b.startDates));

  const groups = [];
  const byType = new Map();

  sorted.forEach((residency) => {
    const type = residency.residencyType || 'Résidences';
    if (!byType.has(type)) {
      const group = { type, items: [] };
      byType.set(type, group);
      groups.push(group);
    }
    byType.get(type).items.push(residency);
  });

  return groups.map((group) => {
    const years = new Set(
      group.items.flatMap((r) => [r.startDates.slice(0, 4), (r.endDates || r.startDates).slice(0, 4)])
    );
    const withYear = years.size > 1;

    return {
      type: group.type,
      items: group.items.map((r) => ({
        dates: formatDateRange(r.startDates, r.endDates, withYear),
        lines: [
          r.moreInfos ? htmlToText(r.moreInfos) : '',
          [r.placeName, r.city].filter(Boolean).join(', '),
        ].filter(Boolean),
      })),
    };
  });
}

/* ----------------------------------
   Production : chaque fonction n'est écrite qu'une fois
---------------------------------- */

/* Lignes de la production pour la page « Infos et distribution » : toutes les entrées d'une même fonction
   (Soutien, Co-production...) sont regroupées sous UN SEUL intitulé, même si elles ne se suivent pas dans la
   fiche du projet. Les fonctions sont classées dans l'ordre de leur première apparition ; une ligne par nom.
   Retourne [{ label, value }], avec label vide sur les lignes qui suivent la première d'un groupe. */
export function groupProductionRows(productionList = []) {
  const groups = [];
  const byFunction = new Map();

  (productionList || []).forEach((item) => {
    const label = String((item && item.productionFunction) || '').trim();
    const value = String((item && item.productionName) || '').trim();
    if (!label && !value) return;

    const key = normalizeText(label);
    if (!byFunction.has(key)) {
      const group = { label, values: [] };
      byFunction.set(key, group);
      groups.push(group);
    }
    if (value) byFunction.get(key).values.push(value);
  });

  return groups.flatMap((group) => {
    const values = group.values.length ? group.values : [''];
    return values.map((value, index) => ({ label: index === 0 ? group.label : '', value }));
  });
}

/* ----------------------------------
   Équipe : biographies citées dans la distribution
---------------------------------- */

export function matchBiographies(project, biographies = []) {
  const haystack = normalizeText(
    [...(project.artistsList || []).map((a) => a.artistName), ...(project.productionList || []).map((p) => p.productionName)].join(' ; ')
  );

  return biographies
    .map((biography) => {
      const fullName = normalizeText(`${biography.name} ${biography.surname}`);
      const index = fullName ? haystack.indexOf(fullName) : -1;
      return { biography, index };
    })
    .filter((entry) => entry.index >= 0)
    .sort((a, b) => a.index - b.index)
    .map((entry) => entry.biography);
}

export function firstItem(value) {
  return String(value || '').split(',')[0].trim();
}

export function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/* Répartition des biographies sur les pages « équipe » : 3 par page, la première page
   en portant 2 (elle porte aussi le titre). Si la dernière page n'aurait qu'une seule
   biographie, on en reprend une sur la page précédente pour en avoir au moins deux.
   Retourne le nombre de biographies de chaque page, ex. 12 personnes -> [2, 3, 3, 2, 2]. */
export function groupTeam(count, firstPageSize = 2, pageSize = 3) {
  if (count <= 0) return [];

  const sizes = [Math.min(firstPageSize, count)];
  let remaining = count - sizes[0];

  while (remaining > 0) {
    const take = Math.min(pageSize, remaining);
    sizes.push(take);
    remaining -= take;
  }

  const last = sizes.length - 1;
  if (last >= 1 && sizes[last] === 1 && sizes[last - 1] > 2) {
    sizes[last - 1] -= 1;
    sizes[last] = 2;
  }

  return sizes;
}

/* Nombre de caractères du texte d'un contenu HTML (éditeur trix), espaces compris.
   Les balises et les retours à la ligne ne comptent pas. Doit rester équivalent à
   plainTextLength() du backend (backend/config/dossierBiography.js). */
export function countPlainCharacters(html) {
  const doc = new DOMParser().parseFromString(`<body>${html || ''}</body>`, 'text/html');
  return (doc.body.textContent || '').replace(/[\r\n]/g, '').length;
}
