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

/* Sections du bilan (voir buildBilanSections) -> suite de blocs répartis sur les pages par le Paginator.
   Un titre est toujours gardé avec le bloc qui le suit. */
export function buildBilanBlocks(sections, notes) {
    const blocks = [];
    if (!sections.length) return blocks;

    blocks.push({ key: 'title', keepWithNext: true, node: <h1 className='bilanTitle'>Médiation et transmission</h1> });

    sections.forEach(({ category, groups }, sectionIndex) => {
        if (sectionIndex > 0) blocks.push(spacer(`space-${category}`));
        blocks.push({
            key: `rubric-${category || 'none'}`,
            keepWithNext: true,
            node: <h2 className='bilanRubric'>Médiation et transmission / {category ? categoryLabel(category) : 'Sans rubrique'}</h2>,
        });

        groups.forEach((group, groupIndex) => {
            // pas de blanc entre une rubrique et son premier atelier : le titre reste avec lui
            if (groupIndex > 0) blocks.push(spacer(`space-${category}-${group.key}`));
            blocks.push({ key: `group-${category}-${group.key}`, keepWithNext: true, node: <h3 className='bilanGroup'>{group.name}</h3> });

            group.fiches.forEach((fiche, ficheIndex) => {
                const { mediation, destinations } = fiche;
                const key = `${category}-${group.key}-${mediation._id}`;
                const info = (mediation.workshopInfo || '').trim();
                const people = stakeholdersLine(mediation.workshopStakeholders);
                const description = [].concat(mediation.workshopDescription || []).join('');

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

    (notes || [])
        .filter((note) => note.title.trim() || hasText(note.html))
        .forEach((note, index) => {
            blocks.push(spacer(`note-space-${index}`));
            blocks.push({
                key: `note-${index}`,
                node: (
                    <div className='bilanNote'>
                        {note.title.trim() && <p className='bilanNote_title'>{note.title}</p>}
                        {hasText(note.html) && <Html className='bilanNote_text' html={note.html} />}
                    </div>
                ),
            });
        });

    return blocks;
}

/* ----------------------------------
   Couverture
---------------------------------- */

export function BilanCover({ cover, logos }) {
    return (
        <section className='dossierPage dossierPage--cover dossierPage--bilanCover dossierTypo' data-section='cover'>
            <div className='bilanCover'>
                <div className='dossierCover_logoFrame'>
                    <div className='dossierCover_logo' role='img' aria-label='Le Souffleur de Verre' />
                </div>
                <p className='bilanCover_company'>LE SOUFFLEUR DE VERRE</p>
                {cover.title && <h1 className='bilanCover_title'>{cover.title}</h1>}
                {cover.subtitle && <p className='bilanCover_line'>{cover.subtitle}</p>}
                {cover.period && <p className='bilanCover_line'>{cover.period}</p>}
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
                <section key={`bilan-${pageIndex}`} className='dossierPage dossierPage--flow dossierPage--bilan dossierTypo' data-section='bilan'>
                    <div className='dossierColumn'>
                        {pageBlocks.map((block) => (
                            <div key={block.key} className='dossierBlock'>
                                {block.node}
                            </div>
                        ))}
                    </div>
                </section>
            )}
        />
    );
}
