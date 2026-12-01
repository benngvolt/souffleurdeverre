import './ActuSeason.scss';
import React, { useContext, useMemo } from 'react';
import { Context } from '../../utils/Context';
import EventCard from '../../components/EventCard/EventCard';
import Collapse from '../../components/Collapse/Collapse';
import { useDocumentMeta } from '../../utils/useDocumentMeta';
import { SITE_URL } from '../../utils/constants';

function ActuSeason() {
  const months = [
    'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
    'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'
  ];

  const { seasonBuckets, seasonEvents } = useContext(Context);

  useDocumentMeta({
    title: 'Calendrier | Compagnie Le Souffleur de Verre',
    description: 'Le calendrier des dates de tournée et de résidence de la Compagnie Le Souffleur de Verre.',
    canonical: `${SITE_URL}/actualite`,
    ogTitle: 'Calendrier | Compagnie Le Souffleur de Verre',
    ogUrl: `${SITE_URL}/actualite`,
  })

  const googleEventCalendarUrlMount = (eventData) => {
    const eventDate = eventData.startDate;

    const formatDate = (dateStr, timeStr) => {
      const date = dateStr.substring(0, 10).replace(/-/g, '');
      const time = timeStr ? timeStr.replace(':', '') : '1200';
      return `${date}T${time}00`;
    };

    let startTime = '12:00';

    if (eventData.times && eventData.times[0] && eventData.times[0].time) {
      startTime = eventData.times[0].time;
    }

    const startDateFormatted = formatDate(eventDate, startTime);

    const startDateObj = new Date(`${eventDate.substring(0, 10)}T${startTime}`);
    const endDateObj = new Date(startDateObj.getTime() + 2 * 60 * 60 * 1000);

    const endDateFormatted = formatDate(
      endDateObj.toISOString(),
      endDateObj.toISOString().substring(11, 16)
    );

    return `https://www.google.com/calendar/render?action=TEMPLATE&text=Le Souffleur de Verre - ${eventData.project.title}&dates=${startDateFormatted}/${endDateFormatted}&details=${eventData.project.description}&location=${eventData.show.placeName} - ${eventData.show.city}&trp=false&sprop=&sprop=name:`;
  };

  const groupEventsByMonth = (events) => {
    const map = new Map();

    for (const event of events) {
      const [y, m] = event.startDate.split('-');
      const key = `${y}-${m}`;

      if (!map.has(key)) map.set(key, []);
      map.get(key).push(event);
    }

    for (const [key, evts] of map.entries()) {
      evts.sort((a, b) => new Date(a.startDate) - new Date(b.startDate));
      map.set(key, evts);
    }

    const monthKeysSorted = Array.from(map.keys()).sort(
      (a, b) => new Date(`${a}-01`) - new Date(`${b}-01`)
    );

    return monthKeysSorted.map((key) => {
      const [yearStr, monthStr] = key.split('-');
      const monthIndex = Number(monthStr) - 1;

      return {
        key,
        year: yearStr,
        monthIndex,
        monthName: months[monthIndex],
        events: map.get(key),
      };
    });
  };

  const today = useMemo(() => {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    return date;
  }, []);

  // On se base sur la date de FIN : un événement encore en cours (démarré avant aujourd'hui
  // mais pas terminé) reste à l'affiche, il ne bascule pas dans les dates passées.
  const isOver = (event) => {
    const eventEndDate = new Date(event.endDate);
    eventEndDate.setHours(0, 0, 0, 0);
    return eventEndDate < today;
  };

  // Saisons en cours et à venir : toutes leurs dates, y compris celles déjà passées (affichées en gris)
  const seasonsWithMonths = useMemo(() => {
    return (seasonBuckets || []).map((season) => ({
      ...season,
      groupedByMonth: groupEventsByMonth(season.events || []),
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seasonBuckets]);

  // Saisons précédentes, de la plus récente à la plus ancienne
  const pastSeasons = useMemo(() => {
    // une date à cheval sur deux saisons, déjà affichée plus haut, n'est pas répétée ici
    const alreadyShown = new Set((seasonBuckets || []).flatMap((season) => season.events));
    const bySeason = new Map();

    (seasonEvents || [])
      .filter((event) => isOver(event) && !alreadyShown.has(event))
      .forEach((event) => {
        // Saison d'août à juillet, comme pour la saison en cours
        const [year, month] = event.startDate.split('-').map(Number);
        const seasonStartYear = month >= 8 ? year : year - 1;

        if (!bySeason.has(seasonStartYear)) bySeason.set(seasonStartYear, []);
        bySeason.get(seasonStartYear).push(event);
      });

    return Array.from(bySeason.entries())
      .sort(([a], [b]) => b - a)
      .map(([seasonStartYear, events]) => ({
        seasonStartYear,
        label: `SAISON ${seasonStartYear}/${seasonStartYear + 1}`,
        // du mois le plus récent au plus ancien
        groupedByMonth: groupEventsByMonth(events).reverse(),
      }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seasonEvents, seasonBuckets, today]);

  const renderMonthBlock = (season, monthBlock) => (
    <div
      key={`${season.seasonStartYear}-${monthBlock.key}`}
      className={
        // le mois n'est grisé que lorsque toutes ses dates sont passées
        monthBlock.events.every(isOver)
          ? 'actualite_container_yearContainer_monthContainer actualite_container_yearContainer_monthContainer--past'
          : 'actualite_container_yearContainer_monthContainer'
      }
    >
      <p className='actualite_container_yearContainer_monthContainer_month'>
        {monthBlock.monthName} {monthBlock.year}
      </p>

      <div className='actualite_container_yearContainer_monthContainer_events'>
        {monthBlock.events.map((event) => (
          <EventCard
            key={`${event.project._id}-${event.startDate}-${event.endDate}-${event.type}`}
            event={event}
            isPast={isOver(event)}
            months={months}
            googleEventCalendarUrlMount={googleEventCalendarUrlMount}
          />
        ))}
      </div>
    </div>
  );

  return (
    <section className='actualite'>
      <div className='actualite_container'>
        {seasonsWithMonths.length === 0 && (
          <p style={{ marginTop: '1rem' }}>Aucune date programmée.</p>
        )}

        {seasonsWithMonths.map((season) => (
          <div
            key={season.seasonStartYear}
            className='actualite_container_yearContainer'
          >
            <p className='actualite_container_yearContainer_year'>
              {season.label}
            </p>

            {season.groupedByMonth.map((monthBlock) =>
              renderMonthBlock(season, monthBlock)
            )}
          </div>
        ))}

        {pastSeasons.length > 0 && (
          <div className='actualite_container_pastDates'>
            <Collapse title='SAISONS PRÉCÉDENTES' style='light' lazy>
              {pastSeasons.map((season) => (
                <div key={season.seasonStartYear} className='actualite_container_pastDates_season'>
                  <Collapse title={season.label} style='line' lazy>
                    {season.groupedByMonth.map((monthBlock) =>
                      renderMonthBlock(season, monthBlock)
                    )}
                  </Collapse>
                </div>
              ))}
            </Collapse>
          </div>
        )}
      </div>
    </section>
  );
}

export default ActuSeason;