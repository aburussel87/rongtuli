/** What the API accepts for every image upload (it checks the bytes too). */
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const IMAGE_ACCEPT = IMAGE_TYPES.join(',');
export const MAX_IMAGE_MB = 25;
/** Pictures of an artwork next to its main one. */
export const MAX_SUPPORTING = 4;
