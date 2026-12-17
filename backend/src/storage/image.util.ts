import { BadRequestException } from '@nestjs/common';
import sharp from 'sharp';

export type ImageKind = 'jpeg' | 'png' | 'webp' | 'gif' | 'avif';

/**
 * Identifies an image from its first bytes. Client-sent MIME types and file names are trivially
 * forged, so this is the check that actually decides whether a file is accepted.
 */
export function sniffImage(buf: Buffer): ImageKind | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpeg';
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  if (buf.toString('ascii', 0, 6) === 'GIF87a' || buf.toString('ascii', 0, 6) === 'GIF89a') return 'gif';
  if (buf.toString('ascii', 4, 8) === 'ftyp' && /^(avif|avis)$/.test(buf.toString('ascii', 8, 12))) return 'avif';
  return null;
}

export const ALLOWED_IMAGE_MIME = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];

export function assertImage(file: Express.Multer.File | undefined, allowed: ImageKind[] = ['jpeg', 'png', 'webp']): ImageKind {
  if (!file) throw new BadRequestException('No file was uploaded');
  const kind = sniffImage(file.buffer);
  if (!kind || !allowed.includes(kind)) {
    throw new BadRequestException(`Only ${allowed.map((k) => k.toUpperCase()).join(', ')} images are accepted`);
  }
  return kind;
}

export interface ProcessedImage {
  buffer: Buffer;
  width: number;
  height: number;
  contentType: string;
  ext: string;
}

function watermarkSvg(width: number, height: number): Buffer {
  const fontSize = Math.max(16, Math.round(Math.min(width, height) / 18));
  const text = 'rongtuli · preview';
  const rows: string[] = [];
  const stepY = fontSize * 4;
  const stepX = fontSize * 12;
  for (let y = -height; y < height * 2; y += stepY) {
    for (let x = -width; x < width * 2; x += stepX) {
      rows.push(`<text x="${x}" y="${y}">${text}</text>`);
    }
  }
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
      <g transform="rotate(-30 ${width / 2} ${height / 2})" font-family="Helvetica, Arial, sans-serif"
         font-size="${fontSize}" font-weight="700" fill="#ffffff" fill-opacity="0.28"
         stroke="#1f1b3f" stroke-opacity="0.18" stroke-width="1">${rows.join('')}</g>
    </svg>`,
  );
}

/**
 * Re-encodes an upload for public display: honours EXIF rotation, then drops all metadata
 * (sharp's default), which removes GPS coordinates artists' phones embed. Optional watermark for
 * previews of paid downloads and commission finals.
 */
export async function processPublicImage(
  input: Buffer,
  opts: { maxSize?: number; watermark?: boolean } = {},
): Promise<ProcessedImage> {
  const maxSize = opts.maxSize ?? 2000;
  let pipeline = sharp(input, { failOn: 'error', limitInputPixels: 100_000_000 })
    .rotate()
    .resize({ width: maxSize, height: maxSize, fit: 'inside', withoutEnlargement: true });

  if (opts.watermark) {
    const { data, info } = await pipeline.toBuffer({ resolveWithObject: true });
    pipeline = sharp(data).composite([{ input: watermarkSvg(info.width, info.height), top: 0, left: 0 }]);
  }

  const { data, info } = await pipeline.webp({ quality: 84 }).toBuffer({ resolveWithObject: true });
  return { buffer: data, width: info.width, height: info.height, contentType: 'image/webp', ext: 'webp' };
}

export async function imageSize(input: Buffer): Promise<{ width: number; height: number }> {
  const meta = await sharp(input).metadata();
  return { width: meta.width ?? 0, height: meta.height ?? 0 };
}

export const EXT_FOR: Record<ImageKind, string> = { jpeg: 'jpg', png: 'png', webp: 'webp', gif: 'gif', avif: 'avif' };
export const MIME_FOR: Record<ImageKind, string> = {
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  avif: 'image/avif',
};
