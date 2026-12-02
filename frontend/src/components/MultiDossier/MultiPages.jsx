import { useEffect, useMemo, useState } from 'react';
import { CoverPage, GenericPage, TextPage, PhotosPage, FlowPages, calendarBlocks } from '../DossierGenerator/DossierPages';
import { cleanCalendar } from '../../utils/dossier/dossierOverrides';

/* Pages d'un dossier artistique multi-projets (A4 paysage). Le dossier de chaque projet reprend ses pages habituelles
   (couverture, infos et distribution, descriptions et photos, calendrier de création) sans les biographies, la
   présentation de la compagnie et la page contact venant une seule fois, à la fin. */

const noop = () => {};

/* Les pages d'un projet, réunies dans un conteneur sans rendu propre : data-multi-start repère sa première page
   (pour le sommaire), data-multi-section regroupe ses miniatures dans l'aperçu. */
export function ProjectPages({ pageKey, data }) {
  const { state, content } = data;
  const overrides = state.overrides || {};
  const coverText = overrides.cover || content.cover;
  const calendarText = overrides.calendar || content.calendarGroups;
  const calendarBlockList = useMemo(
    () => cleanCalendar(calendarText).flatMap((group) => calendarBlocks(group, `calendar-${pageKey}`)),
    [calendarText, pageKey]
  );

  return (
    <div className='multiProject' data-multi-start={pageKey} data-multi-section={pageKey}>
      <CoverPage {...coverText} photo={state.cover} />
      <GenericPage {...state.generic} />
      {state.middle.map((page) =>
        page.type === 'text' ? (
          <TextPage key={page.id} page={page} />
        ) : (
          <PhotosPage key={page.id} page={page} images={content.images} onPanSlot={noop} onChooseSlot={noop} />
        )
      )}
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
