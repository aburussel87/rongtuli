import { SIZE } from './picture-settings';

export interface SentPicture {
  blob: Blob;
  width: number;
  height: number;
}

const made = new Map<boolean, WeakMap<File, Promise<SentPicture>>>([[true, new WeakMap()], [false, new WeakMap()]]);

/**
 * What is sent instead of the artist's file: a copy of at most 2000 px, made in the browser, so the
 * original never leaves their device. A picture they already prepared goes as it is when it fits.
 */
export function pictureToSend(file: File, asIs: boolean): Promise<SentPicture> {
  const cache = made.get(asIs)!;
  let copy = cache.get(file);
  if (!copy) {
    copy = shrink(file, asIs);
    copy.catch(() => cache.delete(file));
    cache.set(file, copy);
  }
  return copy;
}

async function shrink(file: File, asIs: boolean): Promise<SentPicture> {
  const failed = () => new Error(`${file.name} could not be read. Try saving it again as JPG or PNG.`);
  const img = await createImageBitmap(file).catch(() => {
    throw failed();
  });
  const scale = Math.min(1, SIZE.max / Math.max(img.width, img.height));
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
