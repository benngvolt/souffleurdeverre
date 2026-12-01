/* Dates écrites comme dans le bilan d'activité (« 5, 12, 19 octobre ; 7 décembre 2021 », « 21 au 26 novembre 2021 »)
   -> [{ start: 'AAAA-MM-JJ', end: 'AAAA-MM-JJ' | null }]. L'année écrite en fin de suite s'applique à toutes les dates qui la précèdent. */

const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

const pad = (value) => String(value).padStart(2, '0');

function parseFrenchDates(text) {
  const source = String(text)
    .toLowerCase()
    .replace(/(\d)\s*[-–]\s*(\d)/g, '$1 au $2') // « 16-30 octobre », « 11 – 25 mars »
    .replace(/1er/g, '1');

  const tokens = source.match(/\d+|[a-zéèêûôîç]+/g) || [];
  const days = []; // jours (début de période compris) : { day, month, year, end? }
  const all = []; // tous les jours, fins de période comprises
  let pendingMonth = [];
  let rangeStart = null;
  let expectingEnd = false;

  tokens.forEach((token) => {
    if (/^\d+$/.test(token)) {
      const number = Number(token);

      if (number >= 2000) {
        all.filter((day) => !day.year).forEach((day) => { day.year = number; });
        return;
      }

      const day = { day: number };
      all.push(day);
      pendingMonth.push(day);
      if (expectingEnd) {
        rangeStart.end = day;
        day.isEnd = true;
        expectingEnd = false;
        rangeStart = null;
      } else {
        days.push(day);
      }
      return;
    }

    if (token === 'et') return;

    if (token === 'au') {
      rangeStart = days[days.length - 1];
      expectingEnd = true;
      return;
    }

    const month = MONTHS.indexOf(token);
    if (month === -1) throw new Error(`Mot inattendu dans une date : « ${token} » (${text})`);
    pendingMonth.forEach((day) => { day.month = month + 1; });
    pendingMonth = [];
  });

  const iso = (day) => {
    if (!day.month || !day.year) throw new Error(`Date incomplète (${text})`);
    return `${day.year}-${pad(day.month)}-${pad(day.day)}`;
  };

  return days.map((day) => ({ start: iso(day), end: day.end ? iso(day.end) : null }));
}

module.exports = { parseFrenchDates };
