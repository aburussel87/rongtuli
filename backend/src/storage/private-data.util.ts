import sharp from 'sharp';
import type { ImageKind } from './image.util';

/**
 * Removes the hidden data cameras and editors put in a photo (place, device, names) while keeping the
 * picture itself and its colour profile. JPEG and PNG pixels are not touched, so nothing is lost;
 * only a photo stored sideways has to be saved again, because its rotation is hidden data too.
 */
export async function removePrivateData(input: Buffer, kind: ImageKind): Promise<Buffer> {
  const meta = await sharp(input).metadata();
  const upright = (meta.orientation ?? 1) === 1;
  if (kind === 'jpeg' && upright) {
    const clean = stripJpeg(input);
    if (clean) return clean;
  }
  if (kind === 'png' && upright) {
    const clean = stripPng(input);
    if (clean) return clean;
  }
  const image = sharp(input, { limitInputPixels: 100_000_000 }).rotate().keepIccProfile();
  if (kind === 'jpeg') return image.jpeg({ quality: 97, chromaSubsampling: '4:4:4' }).toBuffer();
  if (kind === 'png') return image.png().toBuffer();
  return meta.exif || meta.xmp || meta.iptc || !upright ? image.webp({ quality: 97 }).toBuffer() : input;
}

/** Keeps APP0 (JFIF), the colour profile in APP2, and APP14 (Adobe colours); drops other APPn and comments. */
function stripJpeg(b: Buffer): Buffer | null {
  const keep: Buffer[] = [b.subarray(0, 2)];
  let i = 2;
  while (i + 2 <= b.length) {
    if (b[i] !== 0xff) return null;
    const marker = b[i + 1];
    if (marker === 0xff) {
      i++;
      continue;
    }
    if (marker === 0xd9) return Buffer.concat([...keep, b.subarray(i, i + 2)]);
    if (i + 4 > b.length) return null;
    let end = i + 2 + b.readUInt16BE(i + 2);
    if (end > b.length) return null;
    // Picture data follows a start-of-scan until the next real marker (FF 00 and FF D0–D7 are part of it).
    if (marker === 0xda) while (end + 1 < b.length && !(b[end] === 0xff && b[end + 1] !== 0 && b[end + 1] !== 0xff && !(b[end + 1] >= 0xd0 && b[end + 1] <= 0xd7))) end++;
    const isApp = marker >= 0xe0 && marker <= 0xef;
    const isProfile = marker === 0xe2 && b.toString('latin1', i + 4, i + 15) === 'ICC_PROFILE';
    if ((!isApp && marker !== 0xfe) || marker === 0xe0 || marker === 0xee || isProfile) keep.push(b.subarray(i, end));
    i = end;
  }
  return null; // no end marker: let sharp deal with it
}

const PNG_PRIVATE = new Set(['eXIf', 'tEXt', 'iTXt', 'zTXt', 'tIME']);

function stripPng(b: Buffer): Buffer | null {
  const keep: Buffer[] = [b.subarray(0, 8)];
  let i = 8;
  while (i + 12 <= b.length) {
    const type = b.toString('latin1', i + 4, i + 8);
    const end = i + 12 + b.readUInt32BE(i);
    if (end > b.length) return null;
    if (!PNG_PRIVATE.has(type)) keep.push(b.subarray(i, end));
    // Anything after the end marker isn't part of the picture.
    if (type === 'IEND') return Buffer.concat(keep);
    i = end;
  }
  return null;
}
