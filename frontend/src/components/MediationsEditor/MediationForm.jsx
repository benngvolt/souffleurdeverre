import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowDown, faArrowUp, faTrashCan } from '@fortawesome/free-solid-svg-icons';
import DestinationsEditor from './DestinationsEditor';
import TrixField from '../TrixField/TrixField';
import ConfirmBox from '../ConfirmBox/ConfirmBox';
import { Context } from '../../utils/Context';
import { apiFetch } from '../../utils/api';
import { blankDescription, toMediationForm, toMediationPayload } from '../../utils/mediations';
import '../ProjectForm/ProjectForm.scss';
import './MediationsEditor.scss';

/* Ajout / modification d'une médiation. `mediation` vaut null pour un ajout. */
function MediationForm({ mediation, onClose, onSaved }) {
    const { projects, biographies } = useContext(Context);

    const [form, setForm] = useState(() => toMediationForm(mediation));
    const initialJson = useRef(null);
    if (initialJson.current === null) initialJson.current = JSON.stringify(toMediationPayload(form));
    const [saving, setSaving] = useState(false);
    const [errorMessage, setErrorMessage] = useState('');
    const [askLeave, setAskLeave] = useState(false);

    const dirty = JSON.stringify(toMediationPayload(form)) !== initialJson.current;

    // Avertit avant de fermer ou recharger la page avec des modifications non enregistrées
    useEffect(() => {
        if (!dirty) return undefined;
        const warn = (event) => {
            event.preventDefault();
            event.returnValue = '';
        };
        window.addEventListener('beforeunload', warn);
        return () => window.removeEventListener('beforeunload', warn);
    }, [dirty]);

    const sortedProjects = useMemo(
        () => [...(projects || [])].sort((a, b) => a.title.localeCompare(b.title, 'fr')),
        [projects]
    );
    const stakeholderSuggestions = useMemo(
        () => [...new Set((biographies || []).map((bio) => `${bio.name || ''} ${bio.surname || ''}`.trim()).filter(Boolean))],
        [biographies]
    );

    const change = (changes) => {
        setErrorMessage('');
        setForm((previous) => ({ ...previous, ...changes }));
    };

    function toggleProject(id) {
        change({
            relatedProjects: form.relatedProjects.includes(id)
                ? form.relatedProjects.filter((current) => current !== id)
                : [...form.relatedProjects, id],
        });
    }

    const updateDescription = (uid, html) =>
        setForm((previous) => ({
            ...previous,
            workshopDescription: previous.workshopDescription.map((block) => (block.uid === uid ? { ...block, html } : block)),
        }));

    function moveDescription(index, delta) {
        const target = index + delta;
        if (target < 0 || target >= form.workshopDescription.length) return;
        const blocks = [...form.workshopDescription];
        [blocks[index], blocks[target]] = [blocks[target], blocks[index]];
        change({ workshopDescription: blocks });
    }

    function leave() {
        if (dirty) setAskLeave(true);
        else onClose();
    }

    async function submit(event) {
        event.preventDefault();
        if (saving) return;

        const payload = toMediationPayload(form);
        if (!payload.workshopName) {
            setErrorMessage('Le nom de l’atelier est obligatoire.');
            return;
        }

        setSaving(true);
        setErrorMessage('');
        try {
            await apiFetch(mediation ? `/api/mediations/${mediation._id}` : '/api/mediations', {
                method: mediation ? 'PUT' : 'POST',
                auth: true,
                json: payload,
            });
            onSaved();
        } catch (error) {
            console.error(error);
            setErrorMessage(error.payload?.error || "Une erreur s'est produite : vos saisies sont conservées, réessayez.");
            setSaving(false);
        }
    }

    return (
        <form
            className='mediationForm'
            onSubmit={submit}
            noValidate
            // La touche Entrée dans un champ ne doit pas valider tout le formulaire
            onKeyDown={(event) => {
                if (event.key === 'Enter' && event.target.tagName === 'INPUT') event.preventDefault();
            }}
        >
            <button type='button' className='mediationForm_backButton' onClick={leave}>
                &lt; RETOUR À LA LISTE DES MÉDIATIONS
            </button>
            <p className='mediationForm_title'>{mediation ? form.workshopName || 'Médiation' : 'Nouvelle médiation'}</p>

            <section className='mediationForm_section'>
                <div className='mediationForm_field'>
                    <label htmlFor='mediation-name'>NOM DE L'ATELIER*</label>
                    <input
                        id='mediation-name'
                        type='text'
                        maxLength={200}
                        value={form.workshopName}
                        onChange={(event) => change({ workshopName: event.target.value })}
                    />
                </div>
                <div className='mediationForm_field'>
                    <label htmlFor='mediation-info'>INFORMATION SUPPLÉMENTAIRE</label>
                    <input
                        id='mediation-info'
                        type='text'
                        maxLength={2000}
                        value={form.workshopInfo}
                        onChange={(event) => change({ workshopInfo: event.target.value })}
                    />
                </div>
            </section>

            <section className='mediationForm_section'>
                <h3 className='mediationForm_section_title'>AUTOUR DES SPECTACLES</h3>
                {sortedProjects.length === 0 && <p className='mediationForm_hint'>Aucun projet pour le moment.</p>}
                <ul className='mediationForm_projects'>
                    {sortedProjects.map((project) => (
                        <li key={project._id}>
                            <label>
                                <input
                                    type='checkbox'
                                    checked={form.relatedProjects.includes(project._id)}
                                    onChange={() => toggleProject(project._id)}
                                />
                                <span>{project.title}</span>
                            </label>
                        </li>
                    ))}
                </ul>
            </section>

            <section className='mediationForm_section'>
                <h3 className='mediationForm_section_title'>DESTINATIONS</h3>
                <DestinationsEditor
                    destinations={form.workshopDestinations}
                    onChange={(workshopDestinations) => change({ workshopDestinations })}
                    stakeholderSuggestions={stakeholderSuggestions}
                />
            </section>

            <section className='mediationForm_section'>
                <h3 className='mediationForm_section_title'>DESCRIPTION DU PROJET</h3>
                {form.workshopDescription.map((block, index) => (
                    <div key={block.uid} className='mediationForm_description'>
                        <div className='mediationForm_description_header'>
                            <span>Paragraphe {index + 1}</span>
                            <button type='button' className='mediationForm_iconButton' aria-label={`Monter le paragraphe ${index + 1}`} disabled={index === 0} onClick={() => moveDescription(index, -1)}>
                                <FontAwesomeIcon icon={faArrowUp} />
                            </button>
                            <button type='button' className='mediationForm_iconButton' aria-label={`Descendre le paragraphe ${index + 1}`} disabled={index === form.workshopDescription.length - 1} onClick={() => moveDescription(index, 1)}>
                                <FontAwesomeIcon icon={faArrowDown} />
                            </button>
                            <button
                                type='button'
                                className='mediationForm_iconButton'
                                aria-label={`Supprimer le paragraphe ${index + 1}`}
                                onClick={() => change({ workshopDescription: form.workshopDescription.filter((item) => item.uid !== block.uid) })}
                            >
                                <FontAwesomeIcon icon={faTrashCan} />
                            </button>
                        </div>
                        <TrixField
                            id={`mediation-${block.uid}`}
                            value={block.html}
                            className='mediationForm_editor'
                            onChange={(html) => updateDescription(block.uid, html)}
                        />
                    </div>
                ))}
                <button
                    type='button'
                    className='mediationForm_addButton mediationForm_addButton--main'
                    onClick={() => change({ workshopDescription: [...form.workshopDescription, blankDescription()] })}
                >
                    + AJOUTER UN PARAGRAPHE
                </button>
            </section>

            {errorMessage && <p className='mediationForm_error' role='alert'>{errorMessage}</p>}

            <div className='mediationForm_buttons'>
                <button type='submit' disabled={saving}>{saving ? 'ENVOI…' : 'VALIDER'}</button>
                <button type='button' onClick={leave}>ANNULER</button>
            </div>

            <ConfirmBox
                confirmBoxState={askLeave}
                question='Quitter sans enregistrer ? Les modifications seront perdues.'
                affirmativeChoice={onClose}
                negativeChoice={() => setAskLeave(false)}
            />
        </form>
    );
}

export default MediationForm;
