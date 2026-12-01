import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faTrashCan } from '@fortawesome/free-solid-svg-icons';

/* Liste de champs d'une même nature (dates, classes, intervenants) : un champ par ligne,
   avec suppression et bouton d'ajout. */
function StringListField({ id, label, itemLabel, values, onChange, addLabel, type = 'text', placeholder = '', suggestions }) {
    const listId = suggestions ? `${id}-suggestions` : undefined;

    return (
        <fieldset className='mediationForm_list'>
            <legend>{label}</legend>
            {values.map((value, index) => (
                <div key={index} className='mediationForm_list_line'>
                    <input
                        type={type}
                        value={value}
                        maxLength={type === 'text' ? 200 : undefined}
                        placeholder={placeholder}
                        list={listId}
                        aria-label={`${itemLabel} ${index + 1}`}
                        onChange={(event) => onChange(values.map((current, i) => (i === index ? event.target.value : current)))}
                    />
                    <button
                        type='button'
                        className='mediationForm_iconButton'
                        aria-label={`Supprimer : ${itemLabel} ${index + 1}`}
                        onClick={() => onChange(values.filter((_, i) => i !== index))}
                    >
                        <FontAwesomeIcon icon={faTrashCan} />
                    </button>
                </div>
            ))}
            {suggestions && (
                <datalist id={listId}>
                    {suggestions.map((suggestion) => (
                        <option key={suggestion} value={suggestion} />
                    ))}
                </datalist>
            )}
            <button type='button' className='mediationForm_addButton' onClick={() => onChange([...values, ''])}>
                {addLabel}
            </button>
        </fieldset>
    );
}

export default StringListField;
