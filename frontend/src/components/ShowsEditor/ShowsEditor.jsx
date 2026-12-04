import { useEffect, useRef, useState } from 'react';
import ConfirmBox from '../ConfirmBox/ConfirmBox';
import DateInputSwitch from '../DateInputSwitch/DateInputSwitch';
import EditableItemList from '../EditableItemList/EditableItemList';
import {
    AUDIENCES,
    audienceTotal,
    blankShow,
    blankShowDate,
    performancesCount,
    getShowSortDate,
    isBlankShow,
    sortByDate,
    summarizeShowDates,
    withOriginalIndex,
} from '../../utils/projectItems';

// Champ numérique (nombre de personnes) des blocs violets
function NumberField({ label, id, value, onChange }) {
    return (
        <>
            <label htmlFor={id}>{label}</label>
            <input
                type='number'
                id={id}
                min='0'
                step='1'
                inputMode='numeric'
                value={value ?? ''}
                onChange={(e) => onChange(e.target.value)}
            />
        </>
    );
}

// Représentations d'un projet : liste de résumés par défaut, formulaire complet (lieu, dates,
// horaires) au clic sur "modifier" ou "ajouter". Les champs écrivent directement dans la liste
// du parent : "retour à la liste" ne perd jamais de saisie.
// En bas du formulaire : ENREGISTRER (enregistre le projet, via `onSave`, puis revient à la liste) et
// ANNULER (après confirmation, remet le lieu dans l'état où il était à l'ouverture et revient à la liste).
function ShowsEditor({ showsList, setShowsList, resetSignal, onSave }) {
    const [editing, setEditing] = useState(null); // { index, isNew } | null
    const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
    const startShowRef = useRef(null); // le lieu tel qu'il était à l'ouverture du formulaire (null pour un ajout)

    useEffect(() => {
        setEditing(null);
        setCancelConfirmOpen(false);
    }, [resetSignal]);

    function openEditor(index, isNew) {
        startShowRef.current = isNew ? null : structuredClone(showsList[index]);
        setEditing({ index, isNew });
    }

    // Copie profonde du lieu modifié : on ne mute jamais l'état React (ni les instantanés Valider/Annuler)
    function updateShow(index, mutate) {
        setShowsList((previous) =>
            previous.map((show, i) => {
                if (i !== index) return show;
                const copy = structuredClone(show);
                mutate(copy);
                return copy;
            })
        );
    }

    function removeShow(index) {
        setShowsList((previous) => previous.filter((_, i) => i !== index));
    }

    function handleAdd() {
        openEditor(showsList.length, true);
        setShowsList((previous) => [...previous, blankShow()]);
    }

    function closeEditor() {
        // Un ajout laissé vide ne doit pas créer de lieu fantôme.
        if (editing?.isNew && isBlankShow(showsList[editing.index])) {
            removeShow(editing.index);
        }
        setEditing(null);
    }

    // ANNULER confirmé : un ajout disparaît, un lieu modifié retrouve ses valeurs d'origine
    function cancelEditing() {
        if (!editing) return;
        const { index, isNew } = editing;
        if (isNew) {
            removeShow(index);
        } else if (startShowRef.current) {
            const original = startShowRef.current;
            setShowsList((previous) => previous.map((show, i) => (i === index ? structuredClone(original) : show)));
        }
        setEditing(null);
    }

    const addDate = (index) => updateShow(index, (show) => {
        show.dates = [...(show.dates || []), blankShowDate()];
    });
    const removeDate = (index, dateIndex) => updateShow(index, (show) => {
        show.dates = (show.dates || []).filter((_, i) => i !== dateIndex);
    });
    const addTime = (index, dateIndex) => updateShow(index, (show) => {
        const date = show.dates[dateIndex];
        date.times = [...(date.times || []), { time: '', timeInfos: '' }];
    });
    const removeTime = (index, dateIndex, timeIndex) => updateShow(index, (show) => {
        const date = show.dates[dateIndex];
        date.times = (date.times || []).filter((_, i) => i !== timeIndex);
    });

    /* ---------------------- FORMULAIRE COMPLET ---------------------- */
    const show = editing ? showsList[editing.index] : null;

    if (editing && show) {
        const index = editing.index;

        return (
            <div className='projectForm_projectShowsList'>
                <div className='projectForm_itemEditor'>
                    <button type='button' className='projectForm_itemEditor_back' onClick={closeEditor}>
                        &lt; RETOUR À LA LISTE DES REPRÉSENTATIONS
                    </button>
                    <p className='projectForm_itemEditor_title'>
                        {editing.isNew ? 'NOUVEAU LIEU DE REPRÉSENTATION' : 'MODIFIER LE LIEU DE REPRÉSENTATION'}
                    </p>
                </div>

                <div className='projectForm_projectShowsList_container'>
                    <div>
                        <div className='projectForm_projectShowsList_container_infos'>
                            <div>
                                <label htmlFor={`inputProjectShowPlaceName${index}`}>LIEU DE REPRÉSENTATION</label>
                                <input
                                    type='text'
                                    id={`inputProjectShowPlaceName${index}`}
                                    value={show.placeName || ''}
                                    onChange={(e) => updateShow(index, (copy) => { copy.placeName = e.target.value; })}
                                />
                            </div>
                            <div>
                                <label htmlFor={`inputProjectShowAddress${index}`}>ADRESSE DU LIEU (RUE ET NUMÉRO)</label>
                                <input
                                    type='text'
                                    id={`inputProjectShowAddress${index}`}
                                    value={show.address || ''}
                                    onChange={(e) => updateShow(index, (copy) => { copy.address = e.target.value; })}
                                />
                            </div>
                            <div>
                                <label htmlFor={`inputProjectShowZipCode${index}`}>CODE POSTAL</label>
                                <input
                                    type='text'
                                    id={`inputProjectShowZipCode${index}`}
                                    value={show.zipCode || ''}
                                    onChange={(e) => updateShow(index, (copy) => { copy.zipCode = e.target.value; })}
                                />
                            </div>
                            <div>
                                <label htmlFor={`inputProjectShowCity${index}`}>COMMUNE DE REPRÉSENTATION:</label>
                                <input
                                    type='text'
                                    id={`inputProjectShowCity${index}`}
                                    value={show.city || ''}
                                    onChange={(e) => updateShow(index, (copy) => { copy.city = e.target.value; })}
                                />
                            </div>
                            <div>
                                <label htmlFor={`inputProjectShowCountry${index}`}>PAYS</label>
                                <input
                                    type='text'
                                    id={`inputProjectShowCountry${index}`}
                                    value={show.country ?? 'FRANCE'}
                                    onChange={(e) => updateShow(index, (copy) => { copy.country = e.target.value; })}
                                />
                            </div>
                            <div>
                                <label htmlFor={`inputProjectShowPlaceLink${index}`}>LIEN VERS LE LIEU</label>
                                <input
                                    type='text'
                                    id={`inputProjectShowPlaceLink${index}`}
                                    value={show.placeLink || ''}
                                    onChange={(e) => updateShow(index, (copy) => { copy.placeLink = e.target.value; })}
                                />
                            </div>
                            <div className='showsViolet showsViolet--place'>
                                <label className='showsViolet_switch' htmlFor={`inputProjectShowIsTheatre${index}`}>
                                    <input
                                        type='checkbox'
                                        role='switch'
                                        id={`inputProjectShowIsTheatre${index}`}
                                        checked={show.isTheatre !== false}
                                        onChange={(e) => updateShow(index, (copy) => { copy.isTheatre = e.target.checked; })}
                                    />
                                    <span className='showsViolet_track' aria-hidden='true' />
                                    <span>LIEU DE SPECTACLE</span>
                                </label>
                                <p className='showsViolet_hint'>
                                    {show.isTheatre !== false ? 'Théâtre, salle de spectacle...' : 'Autre lieu (lycée, salle polyvalente...)'}
                                </p>
                            </div>
                            <div>
                                <label htmlFor={`inputProjectShowInfos${index}`}>INFOS+</label>
                                <input
                                    type='text'
                                    id={`inputProjectShowInfos${index}`}
                                    value={show.moreInfos || ''}
                                    onChange={(e) => updateShow(index, (copy) => { copy.moreInfos = e.target.value; })}
                                />
                            </div>
                        </div>

                        <div className='projectForm_projectShowsList_container_dates'>
                            <label>DATES DE REPRÉSENTATION:</label>
                            <div className='projectForm_projectShowsList_container_dates_gridDisplay'>
                                {show.dates?.map((date, dateIndex) => (
                                    <div className='projectForm_projectShowsList_container_dates_gridDisplay_singleDay' key={dateIndex}>
                                        <DateInputSwitch
                                            dateIndex={dateIndex}
                                            index={index}
                                            date={date}
                                            showsList={showsList}
                                            setShowsList={setShowsList}
                                        />

                                        <div className='projectForm_projectShowsList_container_dates_gridDisplay_singleDay_times'>
                                            {date.times?.map((time, timeIndex) => (
                                                <div className='projectForm_projectShowsList_container_dates_gridDisplay_singleDay_times_timeContainer' key={timeIndex}>
                                                    <input
                                                        className='projectForm_projectShowsList_container_dates_gridDisplay_singleDay_times_timeContainer_singleTime'
                                                        type='time'
                                                        value={time.time || ''}
                                                        onChange={(e) => updateShow(index, (copy) => {
                                                            copy.dates[dateIndex].times[timeIndex].time = e.target.value;
                                                        })}
                                                    />
                                                    <label>INFOS SUPP.:</label>
                                                    <input
                                                        className='projectForm_projectShowsList_container_dates_gridDisplay_singleDay_times_timeContainer_moreInfosInput'
                                                        type='text'
                                                        value={time.timeInfos || ''}
                                                        onChange={(e) => updateShow(index, (copy) => {
                                                            copy.dates[dateIndex].times[timeIndex].timeInfos = e.target.value;
                                                        })}
                                                    />
                                                    <button
                                                        className='projectForm_projectShowsList_container_dates_gridDisplay_singleDay_times_timeContainer_supprButton'
                                                        type='button'
                                                        onClick={() => removeTime(index, dateIndex, timeIndex)}
                                                    >
                                                        SUPPR HORAIRE
                                                    </button>
                                                </div>
                                            ))}
                                            <button
                                                className='projectForm_projectShowsList_container_dates_gridDisplay_singleDay_times_addButton'
                                                type='button'
                                                onClick={() => addTime(index, dateIndex)}
                                            >
                                                +HORAIRE
                                            </button>
                                        </div>
                                        <div className='showsViolet showsViolet--audience'>
                                            <p className='showsViolet_count'>
                                                NOMBRE DE REPRÉSENTATIONS : <strong>{performancesCount(date)}</strong>
                                                <span>(calculé d’après les horaires)</span>
                                            </p>
                                            <label htmlFor={`inputProjectShowAudience${index}-${dateIndex}`}>PUBLIC CONCERNÉ</label>
                                            <select
                                                id={`inputProjectShowAudience${index}-${dateIndex}`}
                                                value={date.audience || ''}
                                                onChange={(e) => updateShow(index, (copy) => { copy.dates[dateIndex].audience = e.target.value; })}
                                            >
                                                <option value=''></option>
                                                {AUDIENCES.map((audience) => (
                                                    <option key={audience} value={audience}>{audience}</option>
                                                ))}
                                            </select>

                                            {date.audience === 'tout public' && (
                                                <>
                                                    <p className='showsViolet_group'>BILLETTERIE</p>
                                                    <NumberField
                                                        label='PAYANTS'
                                                        id={`inputProjectShowPaid${index}-${dateIndex}`}
                                                        value={date.billetterie?.paid}
                                                        onChange={(value) => updateShow(index, (copy) => {
                                                            copy.dates[dateIndex].billetterie = { ...(copy.dates[dateIndex].billetterie || {}), paid: value };
                                                        })}
                                                    />
                                                    <NumberField
                                                        label='EXONÉRÉS / INVITÉS'
                                                        id={`inputProjectShowExonere${index}-${dateIndex}`}
                                                        value={date.billetterie?.exonere}
                                                        onChange={(value) => updateShow(index, (copy) => {
                                                            copy.dates[dateIndex].billetterie = { ...(copy.dates[dateIndex].billetterie || {}), exonere: value };
                                                        })}
                                                    />
                                                    <p className='showsViolet_total'>TOTAL PUBLIC : {audienceTotal(date.billetterie?.paid, date.billetterie?.exonere)}</p>
                                                </>
                                            )}

                                            {date.audience === 'scolaire' && (
                                                <>
                                                    <p className='showsViolet_group'>JAUGE</p>
                                                    <NumberField
                                                        label='NOMBRE D’ÉLÈVES'
                                                        id={`inputProjectShowStudents${index}-${dateIndex}`}
                                                        value={date.jauge?.students}
                                                        onChange={(value) => updateShow(index, (copy) => {
                                                            copy.dates[dateIndex].jauge = { ...(copy.dates[dateIndex].jauge || {}), students: value };
                                                        })}
                                                    />
                                                    <NumberField
                                                        label='NOMBRE D’ACCOMPAGNATEURS'
                                                        id={`inputProjectShowCompanions${index}-${dateIndex}`}
                                                        value={date.jauge?.companions}
                                                        onChange={(value) => updateShow(index, (copy) => {
                                                            copy.dates[dateIndex].jauge = { ...(copy.dates[dateIndex].jauge || {}), companions: value };
                                                        })}
                                                    />
                                                    <NumberField
                                                        label='EXONÉRÉS'
                                                        id={`inputProjectShowJaugeExonere${index}-${dateIndex}`}
                                                        value={date.jauge?.exonere}
                                                        onChange={(value) => updateShow(index, (copy) => {
                                                            copy.dates[dateIndex].jauge = { ...(copy.dates[dateIndex].jauge || {}), exonere: value };
                                                        })}
                                                    />
                                                    <p className='showsViolet_total'>TOTAL PUBLIC : {audienceTotal(date.jauge?.students, date.jauge?.companions)}</p>
                                                </>
                                            )}
                                        </div>
                                        <button
                                            className='projectForm_projectShowsList_container_dates_gridDisplay_singleDay_supprButton'
                                            type='button'
                                            onClick={() => removeDate(index, dateIndex)}
                                        >
                                            SUPPRIMER DATE
                                        </button>
                                    </div>
                                ))}
                                <button
                                    className='projectForm_projectShowsList_container_dates_gridDisplay_addButton'
                                    type='button'
                                    onClick={() => addDate(index)}
                                >
                                    +AJOUTER UNE DATE
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                <div className='projectForm_itemEditor_actions'>
                    <button type='button' className='projectForm_itemEditor_actions_done' onClick={onSave}>
                        ENREGISTRER
                    </button>
                    <button type='button' className='projectForm_itemEditor_actions_cancel' onClick={() => setCancelConfirmOpen(true)}>
                        ANNULER
                    </button>
                </div>

                <ConfirmBox
                    confirmBoxState={cancelConfirmOpen}
                    question='Quitter sans enregistrer ? Les modifications de ce lieu seront perdues.'
                    affirmativeChoice={cancelEditing}
                    negativeChoice={() => setCancelConfirmOpen(false)}
                />
            </div>
        );
    }

    /* ------------------------- LISTE (par défaut) ------------------------- */
    const items = sortByDate(withOriginalIndex(showsList), getShowSortDate).map(({ item, index }) => ({
        key: index,
        title: [item.city, item.placeName].filter(Boolean).join(' — ') || 'Lieu sans nom',
        subtitle: summarizeShowDates(item.dates) || 'Dates à définir',
        onEdit: () => openEditor(index, false),
        onDelete: () => removeShow(index),
    }));

    return (
        <div className='projectForm_projectShowsList'>
            <EditableItemList
                items={items}
                noun='ce lieu de représentation'
                emptyText="Aucun lieu de représentation pour l'instant."
                addLabel='+ AJOUTER UN LIEU'
                addClassName='projectForm_projectShowsList_addButton'
                onAdd={handleAdd}
            />
        </div>
    );
}

export default ShowsEditor;
