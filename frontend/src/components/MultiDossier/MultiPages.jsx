import React, { useEffect, useMemo, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowDown, faArrowUp, faPenToSquare, faTableCells, faTrashCan } from '@fortawesome/free-solid-svg-icons';
import { CoverPage, GenericPage, TextPage, PhotosPage, FlowPages, calendarBlocks } from '../DossierGenerator/DossierPages';
import { AddPageBar, SectionEditBar, SectionLabel } from '../DossierGenerator/DossierEditor';
import { cleanCalendar } from '../../utils/dossier/dossierOverrides';

/* Pages d'un dossier artistique multi-projets (A4 paysage). Le dossier de chaque projet reprend ses pages habituelles
   (couverture, infos et distribution, descriptions et photos, calendrier de création) sans les biographies, la
   présentation de la compagnie et la page contact venant une seule fois, à la fin. Chaque projet se modifie ici
   comme dans le dossier d'un seul projet. */

/* Page de la partie « descriptions et photos » avec sa barre d'outils : modifier, déplacer, supprimer */
function PageFrame({ pid, page, index, count, actions, children }) {
  const label = page.type === 'text' ? 'Page texte' : 'Page photo';

  return (
    <div className='dossierFrame'>
      <div className='dossierFrame_bar'>
        <span className='dossierFrame_label'>
          {label} · {index + 1}/{count}
        </span>
        <div className='dossierFrame_actions'>
          <button type='button' className='dossierFrame_edit' onClick={() => actions.edit(pid, 'page', page.id)}>
            {page.type === 'text' ? (
              <>
                <FontAwesomeIcon icon={faPenToSquare} /> MODIFIER
              </>
            ) : (
              <>
                <FontAwesomeIcon icon={faTableCells} /> DISPOSITION
              </>
            )}
          </button>
          <button type='button' onClick={() => actions.movePage(pid, page.id, -1)} disabled={index === 0} aria-label='Monter la page'>
            <FontAwesomeIcon icon={faArrowUp} />
          </button>
          <button type='button' onClick={() => actions.movePage(pid, page.id, 1)} disabled={index === count - 1} aria-label='Descendre la page'>
            <FontAwesomeIcon icon={faArrowDown} />
          </button>
          <button type='button' onClick={() => actions.askDelete(pid, page.id)} aria-label='Supprimer la page'>
            <FontAwesomeIcon icon={faTrashCan} />
          </button>
        </div>
      </div>
      {children}
    </div>
  );
}

/* Les pages d'un projet, réunies dans un conteneur sans rendu propre : data-multi-start repère sa première page
   (pour le sommaire), data-multi-section regroupe ses miniatures dans l'aperçu.
   `pid` : identifiant du projet ; `actions` : voir MultiDossierEditor. */
export function EditableProject({ pid, pageKey, index, data, modified, actions }) {
  const { project, state, content } = data;
  const overrides = state.overrides || {};
  const coverText = overrides.cover || content.cover;
  const calendarText = overrides.calendar || content.calendarGroups;
  const calendarBlockList = useMemo(
    () => cleanCalendar(calendarText).flatMap((group) => calendarBlocks(group, `calendar-${pageKey}`)),
    [calendarText, pageKey]
  );

  return (
    <div className='multiProject' data-multi-start={pageKey} data-multi-section={pageKey}>
      <div className='multiProject_header'>
        <SectionLabel number={String(index + 1)} title={project.title} hint={modified ? 'Modifié dans ce dossier multi-projets.' : 'Repris du dossier du projet : modifiable ici, sans toucher au dossier d’origine.'} />
      </div>

      <SectionEditBar label='Couverture' modified={Boolean(overrides.cover)} onEdit={() => actions.edit(pid, 'cover')} />
      <CoverPage
        {...coverText}
        photo={state.cover}
        onPan={(position) => actions.update(pid, { type: 'setCover', patch: position })}
        onChoose={() => actions.pick(pid, { kind: 'cover' })}
      />

      <div className='dossierFrame'>
        <div className='dossierFrame_bar'>
          <span className='dossierFrame_label'>Infos et distribution</span>
          <div className='dossierFrame_actions'>
            <button type='button' className='dossierFrame_edit' onClick={() => actions.edit(pid, 'generic')}>
              <FontAwesomeIcon icon={faPenToSquare} /> MODIFIER
            </button>
          </div>
        </div>
        <GenericPage {...state.generic} />
      </div>

      <AddPageBar index={0} onAdd={(position, type) => actions.addPage(pid, position, type)} />
      {state.middle.map((page, pageIndex) => (
        <React.Fragment key={page.id}>
          <PageFrame pid={pid} page={page} index={pageIndex} count={state.middle.length} actions={actions}>
            {page.type === 'text' ? (
              <TextPage page={page} />
            ) : (
              <PhotosPage
                page={page}
                images={content.images}
                onPanSlot={(pageId, slotIndex, position) => actions.update(pid, { type: 'updateSlot', pageId, slotIndex, patch: position })}
                onChooseSlot={(pageId, slotIndex) => actions.pick(pid, { kind: 'slot', pageId, slotIndex })}
              />
            )}
          </PageFrame>
          <AddPageBar index={pageIndex + 1} onAdd={(position, type) => actions.addPage(pid, position, type)} />
        </React.Fragment>
      ))}

      <SectionEditBar label='Calendrier de création' modified={Boolean(overrides.calendar)} onEdit={() => actions.edit(pid, 'calendar')} />
      <FlowPages title='Calendrier de création' blocks={calendarBlockList} variant='calendar' />
    </div>
  );
}

/* ----------------------------------
   Sommaire (réparti sur plusieurs pages si besoin)
---------------------------------- */

function SummaryRow({ row, number }) {
  return (
    <div className='dossierSummary'>
      <div>
        <p className='dossierSummary_title'>{row.title}</p>
        {row.subtitle && <p className='dossierSummary_subtitle'>{row.subtitle}</p>}
      </div>
      <p className='dossierSummary_page'>{number || ''}</p>
    </div>
  );
}

/* rows : [{ key, title, subtitle }] ; numbers : { [key]: numéro de page } */
export function SummaryPages({ rows, numbers }) {
  const blocks = useMemo(() => rows.map((row) => ({ key: row.key, node: <SummaryRow row={row} number={numbers[row.key]} /> })), [rows, numbers]);

  return (
    <div className='multiSummary' data-multi-section='summary'>
      <FlowPages title='Sommaire' blocks={blocks} variant='summary' section='summary' />
    </div>
  );
}

/* ----------------------------------
   Numéros de page des parties du dossier (pour le sommaire)

   Le numéro d'une partie est le rang de sa première page parmi toutes les pages affichées (couvertures comprises) :
   la répartition du texte sur les pages n'est connue qu'une fois les pages affichées, d'où la lecture dans le DOM.
---------------------------------- */
export function usePageNumbers(containerRef, signature) {
  const [numbers, setNumbers] = useState({});

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    let timer;
    const compute = () => {
      const pages = [...container.querySelectorAll('.dossierPage')];
      const next = {};
      container.querySelectorAll('[data-multi-start]').forEach((part) => {
        const first = part.querySelector('.dossierPage');
        if (first) next[part.dataset.multiStart] = pages.indexOf(first) + 1;
      });
      // repère placé dans le flux d'un texte réparti sur plusieurs pages (bilan artistique) : page où il se trouve
      container.querySelectorAll('[data-toc]').forEach((mark) => {
        const page = mark.closest('.dossierPage');
        if (page) next[mark.dataset.toc] = pages.indexOf(page) + 1;
      });
      setNumbers((previous) => (JSON.stringify(previous) === JSON.stringify(next) ? previous : next));
    };
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(compute, 150);
    };

    compute();
    const observer = new MutationObserver(schedule);
    observer.observe(container, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      clearTimeout(timer);
    };
  }, [containerRef, signature]);

  return numbers;
}
