import { useState } from 'react';
import EditableItemList from '../EditableItemList/EditableItemList';
import StringListField from './StringListField';
import StakeholdersField from './StakeholdersField';
import DatesField from './DatesField';
import TrixField from '../TrixField/TrixField';
import {
    DESTINATION_TYPES,
    blankDestination,
    destinationSubtitle,
    destinationTitle,
    duplicateDestination,
    isBlankDestination,
    participantsWord,
} from '../../utils/mediations';

// Destinations d'une médiation : résumés par défaut, formulaire complet au clic sur « modifier » ou « ajouter ».
// Les champs écrivent directement dans la liste du parent : « retour à la liste » ne perd aucune saisie.
function DestinationsEditor({ destinations, onChange, category, stakeholderSuggestions }) {
    const [editing, setEditing] = useState(null); // { uid, isNew } | null

    const destination = editing ? destinations.find((item) => item.uid === editing.uid) : null;

    const update = (changes) => onChange(destinations.map((item) => (item.uid === editing.uid ? { ...item, ...changes } : item)));
    const remove = (uid) => onChange(destinations.filter((item) => item.uid !== uid));

    function add() {
        const created = blankDestination();
        onChange([...destinations, created]);
        setEditing({ uid: created.uid, isNew: true });
    }

    function duplicate(source) {
        const copy = duplicateDestination(source);
        const index = destinations.findIndex((item) => item.uid === source.uid);
        onChange([...destinations.slice(0, index + 1), copy, ...destinations.slice(index + 1)]);
        setEditing({ uid: copy.uid, isNew: false });
    }

    function close() {
        // Un ajout laissé vide ne crée pas de destination fantôme
        if (editing.isNew && isBlankDestination(destination)) remove(editing.uid);
        setEditing(null);
    }

    if (!destination) {
        return (
            <EditableItemList
                items={destinations.map((item) => ({
                    key: item.uid,
                    title: destinationTitle(item),
                    subtitle: destinationSubtitle(item, category),
                    onEdit: () => setEditing({ uid: item.uid, isNew: false }),
                    onDuplicate: () => duplicate(item),
                    onDelete: () => remove(item.uid),
                }))}
                noun='cette destination'
                emptyText="Aucune destination pour l'instant."
                addLabel='+ AJOUTER UNE DESTINATION'
                addClassName='mediationForm_addButton mediationForm_addButton--main'
                onAdd={add}
            />
        );
    }

    const field = (name, label, props = {}) => (
        <div className='mediationForm_field'>
            <label htmlFor={`destination-${name}`}>{label}</label>
            <input id={`destination-${name}`} type='text' value={destination[name]} onChange={(event) => update({ [name]: event.target.value })} {...props} />
        </div>
    );

    return (
        <div className='mediationForm_destination'>
            <div className='projectForm_itemEditor'>
                <button type='button' className='projectForm_itemEditor_back' onClick={close}>
                    &lt; RETOUR À LA LISTE DES DESTINATIONS
                </button>
                <p className='projectForm_itemEditor_title'>{editing.isNew ? 'NOUVELLE DESTINATION' : 'MODIFIER LA DESTINATION'}</p>
            </div>

            <div className='mediationForm_grid'>
                <div className='mediationForm_field'>
                    <label htmlFor='destination-type'>TYPE DE LIEU</label>
                    <select id='destination-type' value={destination.type} onChange={(event) => update({ type: event.target.value })}>
                        <option value=''></option>
                        {DESTINATION_TYPES.map((type) => (
                            <option key={type} value={type}>{type}</option>
                        ))}
                    </select>
                </div>
                {field('place', "NOM DE L'ÉTABLISSEMENT", { maxLength: 200 })}
                {field('city', 'VILLE', { maxLength: 200 })}
                {field('region', 'NUMÉRO DE DÉPARTEMENT', { maxLength: 10, placeholder: 'Ex. 63' })}
                {field('partner', 'PARTENAIRE / DISPOSITIF', { maxLength: 200, placeholder: 'Ex. partenariat Le Caméléon' })}
                {field('hours', "NOMBRE D'HEURES", { type: 'number', min: 0, step: 'any', inputMode: 'decimal' })}
                <div className='mediationForm_field'>
                    <label htmlFor='destination-participantsNumber'>
                        {`NOMBRE DE ${participantsWord(destination, category).toUpperCase()}`}
                    </label>
                    <input
                        id='destination-participantsNumber'
                        type='number'
                        min={0}
                        step={1}
                        inputMode='numeric'
                        value={destination.participantsNumber}
                        onChange={(event) => update({ participantsNumber: event.target.value })}
                    />
                    <label className='mediationForm_check'>
                        <input
                            type='checkbox'
                            checked={destination.participantsApprox}
                            onChange={(event) => update({ participantsApprox: event.target.checked })}
                        />
                        <span>environ</span>
                    </label>
                </div>
            </div>

            <fieldset className='mediationForm_list'>
                <legend>DATES</legend>
                <DatesField values={destination.dates} onChange={(dates) => update({ dates })} />
            </fieldset>

            <div className='mediationForm_grid mediationForm_grid--lists'>
                <StringListField
                    id='destination-sections'
                    label='CLASSES OU GROUPES'
                    itemLabel='Classe'
                    placeholder='Ex. 1 classe de 3e (24 élèves)'
                    values={destination.sections}
                    onChange={(sections) => update({ sections })}
                    addLabel='+ AJOUTER UNE LIGNE'
                />
                <StakeholdersField
                    id='destination-stakeholders'
                    label='INTERVENANTS DE CETTE DESTINATION'
                    hint="Laissez vide pour reprendre les intervenants de l'atelier."
                    values={destination.stakeholders}
                    onChange={(stakeholders) => update({ stakeholders })}
                    suggestions={stakeholderSuggestions}
                />
            </div>

            <div className='mediationForm_field'>
                <label htmlFor='destination-info'>INFORMATIONS SUPPLÉMENTAIRES</label>
                <textarea
                    id='destination-info'
                    rows={2}
                    maxLength={1000}
                    value={destination.info}
                    placeholder='Ex. + 15 h de temps d’écriture auteur ; reconduction en 2025-2026'
                    onChange={(event) => update({ info: event.target.value })}
                />
            </div>

            <div className='mediationForm_field'>
                <label htmlFor={`destination-description-${destination.uid}`}>DESCRIPTION DE CETTE DESTINATION</label>
                <TrixField
                    id={`destination-description-${destination.uid}`}
                    value={destination.description}
                    className='mediationForm_editor'
                    onChange={(description) => update({ description })}
                />
            </div>

            <div className='projectForm_itemEditor_actions'>
                <button type='button' className='projectForm_itemEditor_actions_done' onClick={close}>
                    TERMINER
                </button>
                <button
                    type='button'
                    className='projectForm_itemEditor_actions_delete'
                    onClick={() => {
                        remove(editing.uid);
                        setEditing(null);
                    }}
                >
                    SUPPRIMER
                </button>
            </div>
        </div>
    );
}

export default DestinationsEditor;
