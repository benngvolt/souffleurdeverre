import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faUpload, faXmark } from '@fortawesome/free-solid-svg-icons';
import { PHOTO_ACCEPT, listUploadedPhotos, uploadDossierPhoto } from '../../utils/dossier/dossierUpload';

/* Modale de choix d'une photo : celles du projet, celles envoyées pendant cette visite, ou une nouvelle photo
   envoyée depuis l'ordinateur (elle est alors placée directement dans l'emplacement). */
function PhotoPicker({ images, currentUrl, onSelect, onClear, onClose }) {
  const fileInput = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  async function handleFile(event) {
    const file = event.target.files && event.target.files[0];
    event.target.value = ''; // permet de renvoyer la même photo
    if (!file || uploading) return;

    setUploading(true);
    setUploadError('');
    try {
      onSelect(await uploadDossierPhoto(file));
    } catch (error) {
      console.error(error);
      setUploadError(error.payload?.error || error.message || 'L’envoi a échoué : réessayez.');
      setUploading(false);
    }
  }

  const projectUrls = new Set(images.map((image) => image.imageUrl));
  const uploaded = listUploadedPhotos().filter((url) => !projectUrls.has(url));

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return createPortal(
    <div className='dossierPicker' role='dialog' aria-modal='true' aria-label='Choisir une photo' onClick={onClose}>
      <div className='dossierPicker_box dossierPicker_box--photos' onClick={(event) => event.stopPropagation()}>
        <div className='dossierPicker_header'>
          <p className='dossierPicker_title'>CHOISIR UNE PHOTO</p>
          <button type='button' className='dossierPicker_close' onClick={onClose} aria-label='Fermer'>
            <FontAwesomeIcon icon={faXmark} />
          </button>
        </div>

        <div className='dossierPicker_uploadRow'>
          <button type='button' className='dossierPicker_upload' onClick={() => fileInput.current.click()} disabled={uploading}>
            <FontAwesomeIcon icon={faUpload} /> {uploading ? 'ENVOI EN COURS…' : 'ENVOYER UNE PHOTO'}
          </button>
          <input ref={fileInput} type='file' accept={PHOTO_ACCEPT} hidden onChange={handleFile} aria-label='Envoyer une photo' />
          {uploadError && <p className='dossierPicker_uploadError' role='alert'>{uploadError}</p>}
        </div>

        {images.length === 0 && uploaded.length === 0 && <p className='dossierPicker_empty'>Ce projet n’a pas encore de photo : envoyez-en une.</p>}

        <ul className='dossierPicker_photos'>
          {images.map((image, index) => (
            <li key={`${image.imageUrl}-${index}`}>
              <button
                type='button'
                className={image.imageUrl === currentUrl ? 'dossierPicker_photo dossierPicker_photo--current' : 'dossierPicker_photo'}
                onClick={() => onSelect(image.imageUrl)}
                aria-label={`Photo ${index + 1}`}
              >
                <img src={image.imageUrl} alt='' loading='lazy' />
              </button>
            </li>
          ))}
        </ul>

        {uploaded.length > 0 && (
          <>
            <p className='dossierPicker_subtitle'>Photos envoyées</p>
            <ul className='dossierPicker_photos'>
              {uploaded.map((url, index) => (
                <li key={url}>
                  <button
                    type='button'
                    className={url === currentUrl ? 'dossierPicker_photo dossierPicker_photo--current' : 'dossierPicker_photo'}
                    onClick={() => onSelect(url)}
                    aria-label={`Photo envoyée ${index + 1}`}
                  >
                    <img src={url} alt='' loading='lazy' />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}

        {onClear && currentUrl && (
          <button type='button' className='dossierPicker_clear' onClick={onClear}>
            RETIRER LA PHOTO
          </button>
        )}
      </div>
    </div>,
    document.body
  );
}

export default PhotoPicker;
