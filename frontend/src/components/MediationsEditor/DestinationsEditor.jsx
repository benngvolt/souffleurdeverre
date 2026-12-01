import { useState } from 'react';
import EditableItemList from '../EditableItemList/EditableItemList';
import StringListField from './StringListField';
import {
    DESTINATION_TYPES,
    blankDestination,
    destinationSubtitle,
    destinationTitle,
    isBlankDestination,
} from '../../utils/mediations';

// Destinations d'une médiation : résumés par défaut, formulaire complet au clic sur « modifier » ou « ajouter ».
// Les champs écrivent directement dans la liste du parent : « retour à la liste » ne perd aucune saisie.
function DestinationsEditor({ destinations, onChange, stakeholderSuggestions }) {
    const [editing, setEditing] = useState(null); // { uid, isNew } | null

    const destination = editing ? destinations.find((item) => item.uid === editing.uid) : null;

    const update = (changes) => onChange(destinations.map((item) => (item.uid === editing.uid ? { ...item, ...changes } : item)));
    const remove = (uid) => onChange(destinations.filter((item) => item.uid !== uid));

    function add() {
        const created = blankDestination();
        onChange([...destinations, created]);
        setEditing({ uid: created.uid, isNew: true });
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
                    subtitle: destinationSubtitle(item),
                    onEdit: () => setEditing({ uid: item.uid, isNew: false }),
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
                    <label htmlFor='destination-type'>TYPE</label>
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
                {field('hours', "NOMBRE D'HEURES", { type: 'number', min: 0, step: 'any', inputMode: 'decimal' })}
                {field('participantsNumber', "NOMBRE D'ÉLÈVES", { type: 'number', min: 0, step: 1, inputMode: 'numeric' })}
            </div>

            <div className='mediationForm_grid mediationForm_grid--lists'>
                <StringListField
                    id='destination-dates'
                    label='DATES'
                    itemLabel='Date'
                    type='date'
                    values={destination.dates}
                    onChange={(dates) => update({ dates })}
                    addLabel='+ AJOUTER UNE DATE'
                />
                <StringListField
                    id='destination-sections'
                    label='CLASSES'
                    itemLabel='Classe'
                    placeholder='Ex. 6e B'
                    values={destination.sections}
                    onChange={(sections) => update({ sections })}
                    addLabel='+ AJOUTER UNE CLASSE'
                />
                <StringListField
                    id='destination-stakeholders'
                    label='INTERVENANTS'
                    itemLabel='Intervenant'
                    placeholder='Prénom Nom'
                    suggestions={stakeholderSuggestions}
                    values={destination.stakeholders}
                    onChange={(stakeholders) => update({ stakeholders })}
                    addLabel='+ AJOUTER UN INTERVENANT'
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
