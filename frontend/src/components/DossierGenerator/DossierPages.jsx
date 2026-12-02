import React, { useLayoutEffect, useState } from 'react';
import { useDraggable, useDroppable } from '@dnd-kit/core';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faGripVertical } from '@fortawesome/free-solid-svg-icons';
import Paginator from './Paginator';
import PhotoFrame from './PhotoFrame';
import companyPhotoLeft from '../../assets/Julien_Rocha_Julien_Bruhat.webp';
import companyPhotoRight from '../../assets/Cedric_Veschambre_Julien_Bruhat.webp';
import { sanitizeHtml, escapeHtml, groupTeam } from '../../utils/dossier/dossierData';
import { useFormat } from '../../utils/dossier/pageFormat';

/* Pages du dossier artistique (A4 paysage ou portrait : voir utils/dossier/pageFormat.js).
   Les textes viennent des données du projet (ou du site) tant qu'ils ne sont pas modifiés pour le dossier
   (voir dossierOverrides.js) ; la photo de couverture, les pages de la partie 3 et l'ordre des biographies
   sont modifiables directement. */

function Html({ html, className = '', placeholder }) {
  return (
    <div
      className={`dossierText ${className}`}
      data-placeholder={placeholder}
      dangerouslySetInnerHTML={{ __html: sanitizeHtml(html) }}
    />
  );
}

function Spacer() {
  return <div className='dossierSpacer' />;
}

/* Page dont le contenu dépasse : détection en direct (rapport hauteur de colonne / hauteur de page,
   donc indépendant du zoom d'affichage). */
function useOverflowFlag(pageRef, columnRef, capacityMm, dependencies) {
  const { heightMm } = useFormat();
  const [overflowing, setOverflowing] = useState(false);

  useLayoutEffect(() => {
    const column = columnRef.current;
    const page = pageRef.current;
    if (!column || !page || typeof ResizeObserver === 'undefined') return undefined;

    const check = () => {
      const pageHeight = page.getBoundingClientRect().height;
      if (!pageHeight) return;
      const columnMm = (column.getBoundingClientRect().height / pageHeight) * heightMm;
      setOverflowing(columnMm > capacityMm + 0.5);
    };

    const observer = new ResizeObserver(check);
    observer.observe(column);
    check();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(check);

    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [capacityMm, heightMm, ...dependencies]);

  return overflowing;
}

/* ----------------------------------
   1. Couverture
---------------------------------- */

export function CoverPage({ title, credits, notes, photo, onPan, onChoose }) {
  return (
    <section className='dossierPage dossierPage--cover dossierTypo' data-section='cover'>
      <div className='dossierCover_panel'>
        <div className='dossierCover_content'>
          <div className='dossierCover_logoFrame'>
            <div className='dossierCover_logo' role='img' aria-label='Le Souffleur de Verre' />
          </div>
          <p className='dossierCover_company'>LE SOUFFLEUR DE VERRE</p>
          <h1 className='dossierCover_title'>{title}</h1>

          {credits.map((credit, index) => (
            <p key={index} className='dossierCover_credit'>
              <strong>{credit.label.toLowerCase()}</strong>
              <br />
              {credit.value}
            </p>
          ))}

          {notes.map((note, index) => (
            <p key={index} className='dossierCover_note'>{note}</p>
          ))}
        </div>
      </div>

      <PhotoFrame
        className='dossierCover_photo'
        imageUrl={photo.imageUrl}
        x={photo.x}
        y={photo.y}
        onPan={onPan}
        onChoose={onChoose}
      />
    </section>
  );
}

/* ----------------------------------
   2. Infos et distribution
---------------------------------- */

export function GenericPage({ title, tagline, rows }) {
  const format = useFormat();
  const pageRef = React.useRef(null);
  const creditsRef = React.useRef(null);
  const overflowing = useOverflowFlag(pageRef, creditsRef, format.genericCreditsCapacityMm, [rows, title, tagline]);

  return (
    <section
      ref={pageRef}
      className={`dossierPage dossierPage--generic ${overflowing ? 'dossierPage--overflow' : ''} dossierTypo`}
      data-section='generic'
      data-overflow-message='Cette page déborde : supprimez des lignes ou raccourcissez les textes.'
    >
      <h1 className='dossierGlowTitle'>{title}</h1>
      {tagline && <p className='dossierGeneric_tagline'>{tagline}</p>}

      <div ref={creditsRef} className='dossierCredits'>
        {rows.map((row, index) => (
          <React.Fragment key={row.id || index}>
            <p className={`dossierCredits_label ${row.gap ? 'dossierCredits_label--gap' : ''}`}>{row.label}</p>
            <p className={`dossierCredits_value ${row.gap ? 'dossierCredits_value--gap' : ''}`}>{row.value}</p>
          </React.Fragment>
        ))}
      </div>
    </section>
  );
}

/* ----------------------------------
   3. Pages texte et pages photo (modifiables)
---------------------------------- */

export function TextPage({ page }) {
  const format = useFormat();
  const pageRef = React.useRef(null);
  const columnRef = React.useRef(null);
  const title = page.title.trim();
  const align = ['top', 'center', 'bottom'].includes(page.align) ? page.align : 'top';
  const overflowing = useOverflowFlag(pageRef, columnRef, title ? format.titledCapacityMm : format.capacityMm, [page.html, title]);

  return (
    <section
      ref={pageRef}
      className={`dossierPage dossierPage--flow dossierPage--text dossierPage--align-${align} ${overflowing ? 'dossierPage--overflow' : ''} dossierTypo`}
      data-section='middle'
      data-page-id={page.id}
      data-overflow-message='Le texte déborde de la page : raccourcissez-le ou ajoutez une page.'
    >
      {title && <h2 className='dossierTitle'>{title}</h2>}
      <div ref={columnRef} className='dossierColumn'>
        <Html html={page.html} placeholder='Page vide : cliquez sur MODIFIER pour saisir le texte.' />
      </div>
    </section>
  );
}

export function PhotosPage({ page, images, onPanSlot, onChooseSlot }) {
  const credits = [
    ...new Set(
      page.slots
        .map((slot) => (images.find((image) => image.imageUrl === slot.imageUrl) || {}).photograph)
        .filter(Boolean)
    ),
  ];

  return (
    <section className='dossierPage dossierPage--photos dossierPage--noNumber dossierTypo' data-section='middle' data-page-id={page.id}>
      <div className={`dossierPhotos dossierPhotos--${page.layout || 'three-bottom'}`}>
        {page.slots.map((slot, index) => (
          <PhotoFrame
            key={index}
            className='dossierPhotos_item'
            imageUrl={slot.imageUrl}
            x={slot.x}
            y={slot.y}
            onPan={(position) => onPanSlot(page.id, index, position)}
            onChoose={() => onChooseSlot(page.id, index)}
          />
        ))}
      </div>
      {credits.length > 0 && <p className='dossierPhotos_credit'>© {credits.join(' / ')}</p>}
    </section>
  );
}

/* ----------------------------------
   4. L'équipe : 3 biographies par page (voir groupTeam), déplaçables
   Seule la biographie COURTE écrite pour le dossier est utilisée ; sans elle, le champ reste vide
   (avec le portrait et le nom).
---------------------------------- */

function TeamRow({ member }) {
  const id = `bio:${member._id}`;
  const { setNodeRef: setDropRef, isOver } = useDroppable({ id });
  const { attributes, listeners, setNodeRef: setDragRef, isDragging } = useDraggable({ id });

  const name = member.name;
  const role = member.role ? `, ${member.role}` : '';
  const text = member.html && member.html.trim() ? member.html : '';

  return (
    <div
      ref={(node) => {
        setDropRef(node);
        setDragRef(node);
      }}
      className={`dossierTeamRow ${isOver ? 'dossierTeamRow--over' : ''} ${isDragging ? 'dossierTeamRow--dragging' : ''}`}
    >
      <button type='button' className='dossierDragHandle dossierDragHandle--team' aria-label={`Déplacer ${name}`} {...listeners} {...attributes}>
        <FontAwesomeIcon icon={faGripVertical} />
      </button>
      <div className='dossierTeamRow_photo'>
        {member.imageUrl && <img src={member.imageUrl} alt='' />}
      </div>
      <div className='dossierTeamRow_text'>
        <Html html={`<strong>${escapeHtml(name)}</strong>${escapeHtml(role)}.`} />
        <Spacer />
        <Html html={text} placeholder='Biographie courte à saisir (onglet BIOGRAPHIES)…' />
      </div>
    </div>
  );
}

function TeamPage({ title, members }) {
  const format = useFormat();
  const pageRef = React.useRef(null);
  const columnRef = React.useRef(null);
  const overflowing = useOverflowFlag(pageRef, columnRef, title ? format.teamFirstCapacityMm : format.teamCapacityMm, [members, title]);

  return (
    <section
      ref={pageRef}
      className={`dossierPage dossierPage--flow dossierPage--team ${overflowing ? 'dossierPage--overflow' : ''} dossierTypo`}
      data-section='team'
      data-overflow-message='Cette page déborde : raccourcir une biographie.'
    >
      {title && <h2 className='dossierTitle'>{title}</h2>}
      <div ref={columnRef} className='dossierColumn'>
        {members.map((member) => (
          <TeamRow key={member._id} member={member} />
        ))}
      </div>
    </section>
  );
}

/* members : [{ _id, name, role, html, imageUrl }] (déjà modifiés pour ce dossier le cas échéant) */
export function TeamPages({ title, members }) {
  const format = useFormat();
  const sizes = groupTeam(members.length, format.teamFirstCount, format.teamCount);
  let cursor = 0;

  return sizes.map((size, pageIndex) => {
    const group = members.slice(cursor, cursor + size);
    cursor += size;
    return <TeamPage key={`team-${pageIndex}`} title={pageIndex === 0 ? title : null} members={group} />;
  });
}

/* ----------------------------------
   Calendrier de création (répartition automatique)
---------------------------------- */

function FlowPage({ title, showTitle, variant, section = 'calendar', children }) {
  return (
    <section className={`dossierPage dossierPage--flow dossierPage--${variant} dossierTypo`} data-section={section}>
      {showTitle && <h2 className='dossierTitle'>{title}</h2>}
      <div className='dossierColumn'>{children}</div>
    </section>
  );
}

/* Largeur de la colonne : celle du calendrier, ou (sommaire d'un multi-projets) celle des pages de texte */
const flowWidthMm = (format, variant) => (variant === 'summary' ? format.textColumnMm : format.calendarWidthMm);

export function FlowPages({ title, blocks, variant = 'calendar', section }) {
  const format = useFormat();
  if (!blocks.length) return null;

  return (
    <Paginator
      blocks={blocks}
      widthMm={flowWidthMm(format, variant)}
      firstCapacityMm={title ? format.titledCapacityMm : format.capacityMm}
      capacityMm={format.capacityMm}
      renderPage={(pageBlocks, pageIndex) => (
        <FlowPage key={`${variant}-${title || 'sans-titre'}-${pageIndex}`} title={title} showTitle={Boolean(title) && pageIndex === 0} variant={variant} section={section}>
          {pageBlocks.map((block) => (
            <div key={block.key} className='dossierBlock'>
              {block.node}
            </div>
          ))}
        </FlowPage>
      )}
    />
  );
}

/* Un groupe (type de résidence...) devient une suite de blocs : un titre, puis une ligne
   par date. Ainsi une longue liste se répartit sur plusieurs pages, et un titre n'est jamais seul en bas de page. */
export function calendarBlocks(group, prefix = 'calendar') {
  const last = group.items.length - 1;

  return [
    {
      key: `${prefix}-${group.type}-heading`,
      keepWithNext: true,
      node: (
        <div className='dossierCalendar dossierCalendar--heading'>
          <p className='dossierCalendar_heading'>{group.type}</p>
        </div>
      ),
    },
    ...group.items.map((item, index) => ({
      key: `${prefix}-${group.type}-${index}`,
      node: (
        <div className={`dossierCalendar ${index === last ? 'dossierCalendar--last' : ''}`}>
          <p className='dossierCalendar_dates'>{item.dates}</p>
          <p className='dossierCalendar_place'>
            {item.lines.map((line, lineIndex) => (
              <React.Fragment key={lineIndex}>
                {lineIndex > 0 && <br />}
                {line}
              </React.Fragment>
            ))}
          </p>
        </div>
      ),
    })),
  ];
}

/* ----------------------------------
   5. La compagnie (page fixe)
---------------------------------- */

export function CompanyPage({ page }) {
  const format = useFormat();
  const pageRef = React.useRef(null);
  const textRef = React.useRef(null);
  const overflowing = useOverflowFlag(pageRef, textRef, format.companyTextCapacityMm, [page]);

  return (
    <section
      ref={pageRef}
      className={`dossierPage dossierPage--company dossierPage--noNumber ${overflowing ? 'dossierPage--overflow' : ''} dossierTypo`}
      data-section='company'
      data-overflow-message='Cette page déborde : raccourcissez les textes.'
    >
      <h2 className='dossierTitle'>{page.title}</h2>

      <div ref={textRef} className='dossierCompany_text'>
        {page.paragraphs.map((paragraph, index) => (
          <p key={index} className='dossierText'>{paragraph}</p>
        ))}
        <p className='dossierText dossierCompany_quote'>{page.quote}</p>
        <p className='dossierCompany_signature'>{page.signature}</p>
      </div>

      <p className='dossierCompany_credit'>{page.photoCredit}</p>
      <div className='dossierCompany_photos'>
        <img src={companyPhotoLeft} alt='' />
        <img src={companyPhotoRight} alt='' />
      </div>
    </section>
  );
}

/* ----------------------------------
   6. Infos de la compagnie et logos (page fixe)
---------------------------------- */

/* items : [{ title, html }], les crédits du site (toujours à jour) ou le texte modifié pour ce dossier */
export function ContactPage({ items, logos }) {
  const format = useFormat();
  const pageRef = React.useRef(null);
  const columnRef = React.useRef(null);
  const overflowing = useOverflowFlag(pageRef, columnRef, format.contactCapacityMm, [items, logos]);

  return (
    <section
      ref={pageRef}
      className={`dossierPage dossierPage--contact ${overflowing ? 'dossierPage--overflow' : ''} dossierTypo`}
      data-section='contact'
      data-overflow-message='Cette page déborde : supprimez des blocs ou raccourcissez les textes.'
    >
      <div ref={columnRef} className='dossierContact'>
        {items.map((item, index) => (
          <div key={item.id || index} className='dossierContact_group'>
            {item.title && <p className='dossierContact_role'>{item.title}</p>}
            <div className='dossierContact_html' dangerouslySetInnerHTML={{ __html: sanitizeHtml(item.html) }} />
          </div>
        ))}

        {logos.length > 0 && (
          <div className='dossierContact_logos'>
            {logos.map((logo) => (
              <img key={logo._id} src={logo.imageUrl} alt={logo.altText || logo.name} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
