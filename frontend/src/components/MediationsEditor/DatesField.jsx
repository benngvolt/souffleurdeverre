import { useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faChevronLeft, faChevronRight, faXmark } from '@fortawesome/free-solid-svg-icons';
import { formatDateEntries, sortDateEntries } from '../../utils/mediations';

const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const WEEKDAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

const pad = (value) => String(value).padStart(2, '0');
const toIso = (year, month, day) => `${year}-${pad(month)}-${pad(day)}`;
const entryKey = (entry) => `${entry.start}|${entry.end}`;

/* Dates d'une destination : on clique les jours dans le calendrier (un jour isolé), ou on ajoute une période
   « du… au… ». Chaque date ou période devient une pastille, supprimable. */
function DatesField({ values, onChange }) {
    const [view, setView] = useState(() => {
        const reference = values.length ? values[values.length - 1].start : toIso(new Date().getFullYear(), new Date().getMonth() + 1, 1);
        const [year, month] = reference.split('-').map(Number);
        return { year, month };
    });
    const [rangeStart, setRangeStart] = useState('');
    const [rangeEnd, setRangeEnd] = useState('');
    const [rangeError, setRangeError] = useState('');

    const singles = new Set(values.filter((entry) => !entry.end).map((entry) => entry.start));
    const insideRange = (iso) => values.some((entry) => entry.end && entry.start <= iso && iso <= entry.end);

    const firstWeekday = (new Date(Date.UTC(view.year, view.month - 1, 1)).getUTCDay() + 6) % 7; // lundi = 0
    const dayCount = new Date(Date.UTC(view.year, view.month, 0)).getUTCDate();
    const currentYear = new Date().getFullYear();
    const years = [];
    for (let year = Math.min(currentYear - 12, view.year); year <= Math.max(currentYear + 3, view.year); year += 1) years.push(year);

    function move(delta) {
        setView(({ year, month }) => {
            const next = month - 1 + delta;
            return { year: year + Math.floor(next / 12), month: ((next % 12) + 12) % 12 + 1 };
        });
    }

    function toggleDay(iso) {
        if (singles.has(iso)) onChange(values.filter((entry) => !(entry.start === iso && !entry.end)));
        else if (!insideRange(iso)) onChange(sortDateEntries([...values, { start: iso, end: '' }]));
    }

    function addRange() {
        if (!rangeStart || !rangeEnd) {
            setRangeError('Indiquez le premier et le dernier jour.');
            return;
        }
        if (rangeEnd < rangeStart) {
            setRangeError('Le dernier jour ne peut pas précéder le premier.');
            return;
        }
        const entry = { start: rangeStart, end: rangeEnd === rangeStart ? '' : rangeEnd };
        if (!values.some((current) => entryKey(current) === entryKey(entry))) onChange(sortDateEntries([...values, entry]));
        setRangeStart('');
        setRangeEnd('');
        setRangeError('');
        const [year, month] = rangeStart.split('-').map(Number);
        setView({ year, month });
    }

    return (
        <div className='mediationDates'>
            {values.length > 0 ? (
                <ul className='mediationDates_chips'>
                    {values.map((entry) => (
                        <li key={entryKey(entry)} className='mediationDates_chip'>
                            <span>{formatDateEntries([entry])}</span>
                            <button
                                type='button'
                                aria-label={`Supprimer la date : ${formatDateEntries([entry])}`}
                                onClick={() => onChange(values.filter((current) => entryKey(current) !== entryKey(entry)))}
                            >
                                <FontAwesomeIcon icon={faXmark} />
                            </button>
                        </li>
                    ))}
                </ul>
            ) : (
                <p className='mediationForm_hint'>Aucune date : cliquez les jours dans le calendrier.</p>
            )}

            <div className='mediationDates_calendar'>
                <div className='mediationDates_calendar_header'>
                    <button type='button' className='mediationForm_iconButton' aria-label='Mois précédent' onClick={() => move(-1)}>
                        <FontAwesomeIcon icon={faChevronLeft} />
                    </button>
                    <select aria-label='Mois' value={view.month} onChange={(event) => setView({ ...view, month: Number(event.target.value) })}>
                        {MONTHS.map((name, index) => (
                            <option key={name} value={index + 1}>{name}</option>
                        ))}
                    </select>
                    <select aria-label='Année' value={view.year} onChange={(event) => setView({ ...view, year: Number(event.target.value) })}>
                        {years.map((year) => (
                            <option key={year} value={year}>{year}</option>
                        ))}
                    </select>
                    <button type='button' className='mediationForm_iconButton' aria-label='Mois suivant' onClick={() => move(1)}>
                        <FontAwesomeIcon icon={faChevronRight} />
                    </button>
                </div>
                <div className='mediationDates_calendar_grid' role='grid'>
                    {WEEKDAYS.map((weekday, index) => (
                        <span key={`${weekday}${index}`} className='mediationDates_calendar_weekday'>{weekday}</span>
                    ))}
                    {Array.from({ length: firstWeekday }, (_, index) => (
                        <span key={`empty-${index}`} />
                    ))}
                    {Array.from({ length: dayCount }, (_, index) => {
                        const day = index + 1;
                        const iso = toIso(view.year, view.month, day);
                        const selected = singles.has(iso);
                        const inRange = insideRange(iso);
                        return (
                            <button
                                key={iso}
                                type='button'
                                className={`mediationDates_calendar_day ${selected ? 'mediationDates_calendar_day--selected' : ''} ${inRange ? 'mediationDates_calendar_day--range' : ''}`}
                                aria-pressed={selected}
                                aria-label={formatDateEntries([{ start: iso, end: '' }])}
                                onClick={() => toggleDay(iso)}
                            >
                                {day}
                            </button>
                        );
                    })}
                </div>
            </div>

            <div className='mediationDates_range'>
                <span>Période :</span>
                <label>
                    du
                    <input type='date' value={rangeStart} onChange={(event) => { setRangeStart(event.target.value); setRangeError(''); }} />
                </label>
                <label>
                    au
                    <input type='date' value={rangeEnd} onChange={(event) => { setRangeEnd(event.target.value); setRangeError(''); }} />
                </label>
                <button type='button' className='mediationForm_addButton' onClick={addRange}>+ AJOUTER LA PÉRIODE</button>
            </div>
            {rangeError && <p className='mediationDates_error' role='alert'>{rangeError}</p>}
        </div>
    );
}

export default DatesField;
