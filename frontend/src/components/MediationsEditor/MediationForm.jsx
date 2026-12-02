import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import DestinationsEditor from './DestinationsEditor';
import StakeholdersField from './StakeholdersField';
import TrixField from '../TrixField/TrixField';
import ConfirmBox from '../ConfirmBox/ConfirmBox';
import { Context } from '../../utils/Context';
import { apiFetch } from '../../utils/api';
import { CATEGORIES, categoryLabel, toMediationForm, toMediationPayload } from '../../utils/mediations';
import '../ProjectForm/ProjectForm.scss';
import './MediationsEditor.scss';

/* Ajout / modification d'une médiation. `mediation` vaut null pour un ajout. */
function MediationForm({ mediation, onClose, onSaved }) {
    const { biographies } = useContext(Context);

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

    // Noms de l'équipe proposés pour les intervenants, avec la fonction indiquée dans leur biographie
    const stakeholderSuggestions = useMemo(() => {
        const known = new Map();
        (biographies || []).forEach((bio) => {
            const name = `${bio.name || ''} ${bio.surname || ''}`.trim();
            if (name && !known.has(name)) known.set(name, { name, role: bio.role || '' });
        });
        return [...known.values()];
    }, [biographies]);

    const change = (changes) => {
        setErrorMessage('');
        setForm((previous) => ({ ...previous, ...changes }));
    };

    function leave() {
        if (dirty) setAskLeave(true);
        else onClose();
    }

    async function submit(event) {
        event.preventDefault();
        if (saving) return;

        const payload = toMediationPayload(form);
        if (!payload.category) {
            setErrorMessage('Choisissez la rubrique de la médiation.');
            return;
        }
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
                &lt; RETOUR À LA LISTE DES ATELIERS ET MÉDIATIONS
            </button>
            <p className='mediationForm_title'>{mediation ? form.workshopName || 'Atelier' : 'Nouvel atelier ou médiation'}</p>

            <section className='mediationForm_section'>
                <div className='mediationForm_field'>
                    <label htmlFor='mediation-category'>RUBRIQUE*</label>
                    <select id='mediation-category' value={form.category} onChange={(event) => change({ category: event.target.value })}>
                        <option value=''></option>
                        {CATEGORIES.map((category) => (
                            <option key={category} value={category}>{categoryLabel(category)}</option>
                        ))}
                    </select>
                </div>
                <div className='mediationForm_field'>
                    <label htmlFor='mediation-name'>NOM DE L'ATELIER*</label>
                    <input
                        id='mediation-name'
                        type='text'
                        maxLength={200}
                        value={form.workshopName}
                        onChange={(event) => change({ workshopName: event.target.value })}
                    />
                    <p className='mediationForm_hint'>
                        Titre dans le bilan. Pour un atelier autour d'un spectacle, saisissez le nom du spectacle : les fiches
                        portant le même nom sont regroupées sous un seul titre.
                    </p>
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
                    <p className='mediationForm_hint'>
                        Affichée sous le titre. Quand plusieurs fiches portent le même nom, elle les distingue (ex. « Résidence d'écriture »).
                    </p>
                </div>
            </section>

            <section className='mediationForm_section'>
                <StakeholdersField
                    id='mediation-stakeholders'
                    label='INTERVENANTS DE L’ATELIER'
                    hint='Repris par toutes les destinations qui n’ont pas leurs propres intervenants.'
                    values={form.workshopStakeholders}
                    onChange={(workshopStakeholders) => change({ workshopStakeholders })}
                    suggestions={stakeholderSuggestions}
                />
            </section>

            <section className='mediationForm_section'>
                <h3 className='mediationForm_section_title'>DESTINATIONS</h3>
                <DestinationsEditor
                    destinations={form.workshopDestinations}
                    onChange={(workshopDestinations) => change({ workshopDestinations })}
                    category={form.category}
                    stakeholderSuggestions={stakeholderSuggestions}
                />
            </section>

            <section className='mediationForm_section'>
                <h3 className='mediationForm_section_title'>DESCRIPTION DE L’ATELIER</h3>
                <TrixField
                    id='mediation-description'
                    value={form.workshopDescription}
                    className='mediationForm_editor'
                    onChange={(workshopDescription) => change({ workshopDescription })}
                />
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
