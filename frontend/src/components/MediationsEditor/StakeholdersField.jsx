import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faTrashCan } from '@fortawesome/free-solid-svg-icons';
import { blankStakeholder } from '../../utils/mediations';

/* Intervenants : un nom et une fonction par ligne. Les noms de l'équipe (biographies) sont proposés ;
   en choisir un reprend sa fonction si elle n'est pas déjà renseignée. */
function StakeholdersField({ id, label, hint, values, onChange, suggestions }) {
    const listId = `${id}-suggestions`;

    function change(index, patch) {
        onChange(
            values.map((person, i) => {
                if (i !== index) return person;
                const next = { ...person, ...patch };
                if (patch.name !== undefined && !next.role) {
                    const known = suggestions.find((suggestion) => suggestion.name === patch.name);
                    if (known) next.role = known.role;
                }
                return next;
            })
        );
    }

    return (
        <fieldset className='mediationForm_list'>
            <legend>{label}</legend>
            {hint && <p className='mediationForm_hint'>{hint}</p>}
            {values.map((person, index) => (
                <div key={index} className='mediationForm_list_line mediationForm_list_line--person'>
                    <input
                        type='text'
                        value={person.name}
                        maxLength={200}
                        placeholder='Prénom Nom'
                        list={listId}
                        aria-label={`Intervenant ${index + 1} : nom`}
                        onChange={(event) => change(index, { name: event.target.value })}
                    />
                    <input
                        type='text'
                        value={person.role}
                        maxLength={200}
                        placeholder='Fonction (ex. metteur en scène)'
                        aria-label={`Intervenant ${index + 1} : fonction`}
                        onChange={(event) => change(index, { role: event.target.value })}
                    />
                    <button
                        type='button'
                        className='mediationForm_iconButton'
                        aria-label={`Supprimer : intervenant ${index + 1}`}
                        onClick={() => onChange(values.filter((_, i) => i !== index))}
                    >
                        <FontAwesomeIcon icon={faTrashCan} />
                    </button>
                </div>
            ))}
            <datalist id={listId}>
                {suggestions.map((suggestion) => (
                    <option key={suggestion.name} value={suggestion.name} />
                ))}
            </datalist>
            <button type='button' className='mediationForm_addButton' onClick={() => onChange([...values, blankStakeholder()])}>
                + AJOUTER UN INTERVENANT
            </button>
        </fieldset>
    );
}

export default StakeholdersField;
