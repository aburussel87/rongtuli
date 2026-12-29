import { SIZE } from './picture-settings';

export interface SentPicture {
  blob: Blob;
  width: number;
  height: number;
}

/** Of work whose original is locked, visitors see at most this many pixels, and we get no more. */
export const LOCKED_SIZE = 1200;

const made = new WeakMap<File, Map<string, Promise<SentPicture>>>();

/**
 * What is sent instead of the artist's file: a copy of at most 2000 px (or `side`), made in the browser, so the
 * original never leaves their device. A picture they already prepared goes as it is when it fits.
 */
export function pictureToSend(file: File, asIs: boolean, side = SIZE.max): Promise<SentPicture> {
  const copies = made.get(file) ?? new Map<string, Promise<SentPicture>>();
  made.set(file, copies);
  const name = `${asIs}:${side}`;
  let copy = copies.get(name);
  if (!copy) {
    copy = shrink(file, asIs, side);
    copy.catch(() => copies.delete(name));
    copies.set(name, copy);
  }
  return copy;
}

async function shrink(file: File, asIs: boolean, side: number): Promise<SentPicture> {
  const failed = () => new Error(`${file.name} could not be read. Try saving it again as JPG or PNG.`);
  const img = await createImageBitmap(file).catch(() => {
    throw failed();
  });
  const scale = Math.min(1, side / Math.max(img.width, img.height));
  const [width, height] = [Math.round(img.width * scale), Math.round(img.height * scale)];
  if (asIs && scale === 1) {
    img.close();
    return { blob: file, width, height };
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, width, height);
  img.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.95));
  // Never fall back to the original: we promise not to send it.
  if (!blob) throw failed();
  return { blob, width, height };
}
