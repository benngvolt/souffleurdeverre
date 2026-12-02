import { apiFetch } from '../api';

/* Photos envoyées depuis le générateur de dossier (dossier simple ou multi-projets) : elles ne dépendent d'aucun projet,
   et sont rangées dans le dossier « dossiers_images » du bucket. */

const UPLOADED_PHOTO_FOLDER = '/dossiers_images/';
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_SIZE = 15 * 1024 * 1024; // même limite que le serveur

export const PHOTO_ACCEPT = ACCEPTED_TYPES.join(',');

// Une photo de ce type est reconnue même si elle ne fait pas partie des photos du projet
export const isUploadedPhoto = (url) => typeof url === 'string' && url.includes(UPLOADED_PHOTO_FOLDER);

// Photos envoyées pendant cette visite : on peut les réutiliser dans un autre emplacement sans les renvoyer
const sessionPhotos = [];
export const listUploadedPhotos = () => [...sessionPhotos];

export async function uploadDossierPhoto(file) {
  if (!ACCEPTED_TYPES.includes(file.type)) throw new Error('Format non pris en charge : utilisez une photo JPEG, PNG, WebP ou GIF.');
  if (file.size > MAX_SIZE) throw new Error('Cette photo dépasse 15 Mo : réduisez-la avant de l’envoyer.');

  const form = new FormData();
  form.append('image', file);

  const { imageUrl } = await apiFetch('/api/dossiers/photo', { method: 'POST', auth: true, body: form });
  if (!sessionPhotos.includes(imageUrl)) sessionPhotos.unshift(imageUrl);
  return imageUrl;
}
