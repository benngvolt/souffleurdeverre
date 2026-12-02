import { FORMAT_IDS, FORMATS } from '../../utils/dossier/pageFormat';

/* Boutons de création d'un dossier (ou d'un bilan) : un par format de page, A4 paysage ou A4 portrait. */
function NewFormatButtons({ label, onNew }) {
  return (
    <div className='dossierNewFormats'>
      {FORMAT_IDS.map((id) => (
        <button key={id} type='button' className='dossierNewFormats_button' onClick={() => onNew(id)}>
          <span className={`dossierNewFormats_icon ${FORMATS[id].portrait ? 'dossierNewFormats_icon--portrait' : ''}`} aria-hidden='true' />
          <span>
            + {label}
            <small>{FORMATS[id].label}</small>
          </span>
        </button>
      ))}
    </div>
  );
}

export default NewFormatButtons;
