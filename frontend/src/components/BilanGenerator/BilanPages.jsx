import React from 'react';
import Paginator from '../DossierGenerator/Paginator';
import { sanitizeHtml } from '../../utils/dossier/dossierData';
import { categoryLabel, formatDateEntries, formatHours, participantsWord, stakeholderText } from '../../utils/mediations';
import { destinationPlace, samePlace } from '../../utils/bilan/bilanData';

/* Pages du bilan artistique (A4 paysage, mêmes polices et même charte que le dossier artistique).
   La mise en page reprend le bilan d'activité de la compagnie : titres à 97 mm du bord, dates alignées à droite
   dans la colonne de gauche, établissement et détails dans la colonne de droite. */

// Colonne de texte : de 31 mm à 284 mm. La hauteur utile va jusqu'au numéro de page.
export const BILAN_FLOW = { widthMm: 253, capacityMm: 189 };

const Html = ({ html, className }) => <div className={className} dangerouslySetInnerHTML={{ __html: sanitizeHtml(html) }} />;
const hasText = (html) => (html || '').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim() !== '';

/* « INTERVENANT·E / Julien Rocha (Auteur, metteur en scène) » */
function stakeholdersLine(people) {
    const named = (people || []).filter((person) => person.name);
    if (!named.length) return '';
    return `${named.length > 1 ? 'INTERVENANTS' : 'INTERVENANT·E'} / ${named.map(stakeholderText).join(', ')}`;
}

/* « 2 classes 4° – 3° (50 élèves) » : classes puis nombre de participants */
function audienceLine(destination, category) {
    const sections = destination.sections.map((section) => section.trim()).filter(Boolean).join(' - ');
    const count = destination.participantsNumber;
    const total =
        count === null || count === undefined || count === ''
            ? ''
            : `(${destination.participantsApprox ? 'environ ' : ''}${count} ${participantsWord(destination, category, Number(count))})`;
    return [sections, total].filter(Boolean).join(' ');
}

const spacer = (key) => ({ key, spacer: true, node: <div className='bilanSpacer' /> });

/* Une destination : dates à gauche, établissement et détails à droite */
function DestinationRow({ destination, category, showPlace }) {
    const dates = formatDateEntries(destination.dates, { nonBreaking: true });
    const hours = formatHours(destination.hours);
    const place = showPlace ? destinationPlace(destination) : '';
    const audience = audienceLine(destination, category);
    const people = stakeholdersLine(destination.stakeholders);

    return (
        <div className='bilanRow'>
            <div className='bilanRow_dates'>
                {(dates || hours) && <p>{[dates, hours && `(${hours})`].filter(Boolean).join(' ')}</p>}
                {destination.info && <p className='bilanRow_info'>{destination.info}</p>}
            </div>
            <div className='bilanRow_body'>
                {place && <p className='bilanRow_place'>{place}</p>}
                {audience && <p className='bilanRow_italic'>{audience}</p>}
                {people && <p className='bilanRow_italic'>{people}</p>}
                {hasText(destination.description) && <Html className='bilanText' html={destination.description} />}
            </div>
        </div>
    );
}

const plural = (count, word) => `${count} ${word}${count > 1 ? 's' : ''}`;

/* Titre d'une partie : toujours en haut d'une nouvelle page. `tocKey` repère sa page pour le sommaire. */
const partTitle = (key, label) => ({
    key: `part-${key}`,
    keepWithNext: true,
    breakBefore: true,
    tocKey: `part:${key}`,
    node: <h1 className='bilanTitle'>{label}</h1>,
});

/* Un spectacle (ou une lecture) : titre, sous-titre, distribution, nombre de représentations, puis une ligne par lieu */
function showBlocks(prefix, items, { counts }) {
    const blocks = [];

    items.forEach((item, index) => {
        if (index > 0) blocks.push(spacer(`${prefix}-space-${item.project._id}`));
        blocks.push({
            key: `${prefix}-${item.project._id}-head`,
            keepWithNext: true,
            node: (
                <div className='bilanEvent'>
                    <p className='bilanEvent_title'>{item.title}</p>
                    {item.subtitle && <p className='bilanEvent_italic'>{item.subtitle}</p>}
                    {item.credits.map((line) => (
                        <p key={line} className='bilanEvent_line'>{line}</p>
                    ))}
                    {counts && <p className='bilanEvent_total'>{plural(item.total, 'représentation')}</p>}
                </div>
            ),
        });
        item.rows.forEach((row) => {
            blocks.push({
                key: `${prefix}-${row.key}`,
                node: (
                    <div className='bilanRow bilanRow--tight'>
                        <div className='bilanRow_dates'><p>{row.dates}</p></div>
                        <div className='bilanRow_body'><p>{[row.place, counts ? plural(row.count, 'représentation') : ''].filter(Boolean).join(' / ')}</p></div>
                    </div>
                ),
            });
        });
    });

    return blocks;
}

/* Les résidences d'un projet : une ligne par session, avec son type */
function residencyBlocks(items) {
    const blocks = [];

    items.forEach((item, index) => {
        if (index > 0) blocks.push(spacer(`residency-space-${item.project._id}`));
        blocks.push({
            key: `residency-${item.project._id}-head`,
            keepWithNext: true,
            node: (
                <div className='bilanEvent'>
                    <p className='bilanEvent_title'>{item.title}</p>
                </div>
            ),
        });
        item.rows.forEach((row) => {
            blocks.push({
                key: `residency-${row.key}`,
                node: (
                    <div className='bilanRow bilanRow--tight'>
                        <div className='bilanRow_dates'><p>{row.dates}</p></div>
                        <div className='bilanRow_body'><p>{row.text}</p></div>
                    </div>
                ),
            });
        });
    });

    return blocks;
}

/* Sommaire : une ligne par partie, puis les rubriques de la médiation et les textes complémentaires */
function summaryBlocks(entries, numbers) {
    return [
        { key: 'summary-title', keepWithNext: true, node: <h1 className='bilanTitle'>Sommaire</h1> },
        ...entries.map((entry) => ({
            key: `summary-${entry.key}`,
            node: (
                <div className={`bilanToc ${entry.sub ? 'bilanToc--sub' : ''}`}>
                    <p className='bilanToc_page'>{numbers[entry.key] ? `p.${numbers[entry.key]}` : ''}</p>
                    <p className='bilanToc_title'>{entry.label}</p>
                </div>
            ),
        })),
    ];
}

/* Parties du bilan -> suite de blocs répartis sur les pages par le Paginator. Un titre est toujours gardé avec le bloc
   qui le suit ; chaque partie commence sur une nouvelle page.
   - eventParts : spectacles, lectures et résidences (voir buildEventParts) ;
   - sections : médiation et transmission (voir buildBilanSections) ;
   - hiddenParts : parties masquées ; numbers : numéros de page du sommaire (clés « part:… », « rubric:… », « note:… »). */
export function buildBilanBlocks({ sections, notes, eventParts, hiddenParts = [], numbers = {} }) {
    const shown = (part) => !hiddenParts.includes(part);
    const usedNotes = (notes || []).filter((note) => note.title.trim() || hasText(note.html));
    const mediation = shown('mediation') ? sections : [];

    const parts = [
        shown('shows') && eventParts.shows.length > 0 && { key: 'shows', label: 'Création / diffusion des spectacles' },
        shown('readings') && eventParts.readings.length > 0 && { key: 'readings', label: 'Lectures théâtralisées' },
        shown('residencies') && eventParts.residencies.length > 0 && { key: 'residencies', label: 'Résidences' },
        mediation.length > 0 && { key: 'mediation', label: 'Médiation et transmission' },
    ].filter(Boolean);

    const blocks = [];

    if (shown('summary') && parts.length > 0) {
        const entries = [];
        parts.forEach((part) => {
            entries.push({ key: `part:${part.key}`, label: part.label });
            if (part.key === 'mediation') {
                mediation.forEach(({ category }) => entries.push({ key: `rubric:${category || 'none'}`, label: category ? categoryLabel(category) : 'Sans rubrique', sub: true }));
                usedNotes.forEach((note, index) => entries.push({ key: `note:${index}`, label: note.title.trim() || 'Texte complémentaire', sub: true }));
            }
        });
        blocks.push(...summaryBlocks(entries, numbers));
    }

    if (parts.some((part) => part.key === 'shows')) {
        blocks.push(partTitle('shows', 'Création / diffusion des spectacles'));
        blocks.push(...showBlocks('show', eventParts.shows, { counts: true }));
    }
    if (parts.some((part) => part.key === 'readings')) {
        blocks.push(partTitle('readings', 'Lectures théâtralisées'));
        blocks.push(...showBlocks('reading', eventParts.readings, { counts: false }));
    }
    if (parts.some((part) => part.key === 'residencies')) {
        blocks.push(partTitle('residencies', 'Résidences'));
        blocks.push(...residencyBlocks(eventParts.residencies));
    }

    if (mediation.length > 0) {
        blocks.push(partTitle('mediation', 'Médiation et transmission'));

        mediation.forEach(({ category, groups }, sectionIndex) => {
            if (sectionIndex > 0) blocks.push(spacer(`space-${category}`));
            blocks.push({
                key: `rubric-${category || 'none'}`,
                keepWithNext: true,
                tocKey: `rubric:${category || 'none'}`,
                node: <h2 className='bilanRubric'>Médiation et transmission / {category ? categoryLabel(category) : 'Sans rubrique'}</h2>,
            });

            groups.forEach((group, groupIndex) => {
                // pas de blanc entre une rubrique et son premier atelier : le titre reste avec lui
                if (groupIndex > 0) blocks.push(spacer(`space-${category}-${group.key}`));
                blocks.push({ key: `group-${category}-${group.key}`, keepWithNext: true, node: <h3 className='bilanGroup'>{group.name}</h3> });

                group.fiches.forEach((fiche, ficheIndex) => {
                    const { mediation: fiched, destinations } = fiche;
                    const key = `${category}-${group.key}-${fiched._id}`;
                    const info = (fiched.workshopInfo || '').trim();
                    const people = stakeholdersLine(fiched.workshopStakeholders);
                    const description = [].concat(fiched.workshopDescription || []).join('');

                    if (info || people || hasText(description)) {
                        blocks.push({
                            key: `${key}-head`,
                            keepWithNext: destinations.length > 0,
                            node: (
                                <div className='bilanFiche'>
                                    {info && <p className={group.fiches.length > 1 ? 'bilanFiche_sub' : 'bilanFiche_info'}>{info}</p>}
                                    {people && <p className='bilanFiche_people'>{people}</p>}
                                    {hasText(description) && <Html className='bilanText' html={description} />}
                                </div>
                            ),
                        });
                    }

                    destinations.forEach((destination, index) => {
                        const showPlace = index === 0 || !samePlace(destination, destinations[index - 1]);
                        blocks.push({
                            key: `${key}-destination-${index}`,
                            node: <DestinationRow destination={destination} category={category} showPlace={showPlace} />,
                        });
                    });

                    if (ficheIndex < group.fiches.length - 1) blocks.push(spacer(`${key}-end`));
                });
            });
        });
    }

    usedNotes.forEach((note, index) => {
        blocks.push({ ...spacer(`note-space-${index}`), part: 'notes' });
        blocks.push({
            key: `note-${index}`,
            part: 'notes',
            tocKey: `note:${index}`,
            node: (
                <div className='bilanNote'>
                    {note.title.trim() && <p className='bilanNote_title'>{note.title}</p>}
                    {hasText(note.html) && <Html className='bilanNote_text' html={note.html} />}
                </div>
            ),
        });
    });

    // chaque bloc connaît sa partie : l'aperçu des pages la nomme
    let current = 'summary';
    blocks.forEach((block) => {
        if (block.tocKey && block.tocKey.startsWith('part:')) current = block.tocKey.slice(5);
        if (!block.part) block.part = current;
    });

    return blocks;
}

/* ----------------------------------
   Couverture
---------------------------------- */

export function BilanCover({ cover, logos, compact = false }) {
    return (
        <section className='dossierPage dossierPage--cover dossierPage--bilanCover dossierTypo' data-section='cover'>
            <div className={`bilanCover ${compact ? 'bilanCover--compact' : ''}`}>
                <div className='dossierCover_logoFrame'>
                    <div className='dossierCover_logo' role='img' aria-label='Le Souffleur de Verre' />
                </div>
                <p className='bilanCover_company'>LE SOUFFLEUR DE VERRE</p>
                {cover.title && <h1 className='bilanCover_title'>{cover.title}</h1>}
                {cover.subtitle && <p className='bilanCover_line'>{cover.subtitle}</p>}
                {cover.note && <p className='bilanCover_note'>{cover.note}</p>}
                {logos.length > 0 && (
                    <div className='bilanCover_logos'>
                        {logos.map((logo) => (
                            <img key={logo._id} src={logo.imageUrl} alt={logo.altText || logo.name} />
                        ))}
                    </div>
                )}
            </div>
        </section>
    );
}

/* ----------------------------------
   Pages de texte (répartition automatique)
---------------------------------- */

export function BilanFlowPages({ blocks }) {
    if (!blocks.length) return null;

    return (
        <Paginator
            blocks={blocks}
            widthMm={BILAN_FLOW.widthMm}
            firstCapacityMm={BILAN_FLOW.capacityMm}
            capacityMm={BILAN_FLOW.capacityMm}
            renderPage={(pageBlocks, pageIndex) => (
                <section key={`bilan-${pageIndex}`} className='dossierPage dossierPage--flow dossierPage--bilan dossierTypo' data-section={`bilan-${(pageBlocks[0] && pageBlocks[0].part) || 'mediation'}`}>
                    <div className='dossierColumn'>
                        {pageBlocks.map((block) => (
                            <div key={block.key} className='dossierBlock' data-toc={block.tocKey}>
                                {block.node}
                            </div>
                        ))}
                    </div>
                </section>
            )}
        />
    );
}
