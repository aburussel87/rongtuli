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

/** A watermark with the artist's name, or the repeated one of paid previews. */
export interface WatermarkSpec {
  style: 'SIGNATURE' | 'CENTRE' | 'TILED';
  name: string;
  /** Percent of the normal strength. */
  strength?: number;
  /** For the signature. */
  corner?: 'BOTTOM_RIGHT' | 'BOTTOM_LEFT' | 'TOP_RIGHT' | 'TOP_LEFT';
}

export interface PublicImageOptions {
  maxSize?: number;
  /** WebP quality. */
  quality?: number;
  watermark?: boolean | WatermarkSpec;
}

/** The artist's name once: small in the corner, or large and faint across the middle. */
function nameMarkSvg(width: number, height: number, { style, name, strength = 100, corner: at = 'BOTTOM_RIGHT' }: WatermarkSpec): Buffer {
  const power = strength / 100;
  const see = (opacity: number) => Math.min(1, opacity * power).toFixed(3);
  const corner = style === 'SIGNATURE';
  const text = `@${name.replace(/[<>&]/g, '')}${corner ? ' · tulio.bd' : ''}`;
  // Letters are a little over half as wide as they are tall; long names shrink to fit.
  const fit = (share: number) => (width * share) / (text.length * 0.6);
  const size = Math.round(corner ? Math.min(Math.max(14, Math.min(width, height) / 32) * (1 + (power - 1) / 2), fit(0.9)) : Math.min(height / 6, fit(0.8)));
  const [top, left] = [at.startsWith('TOP'), at.endsWith('LEFT')];
  const place = corner
    ? `x="${left ? size : width - size}" y="${top ? size * 1.75 : height - size}" text-anchor="${left ? 'start' : 'end'}" fill-opacity="${see(0.9)}" stroke-opacity="${see(0.45)}" stroke-width="${Math.max(2, size / 10)}"`
    : `x="${width / 2}" y="${height / 2}" dy="0.35em" text-anchor="middle" fill-opacity="${see(0.34)}" stroke-opacity="${see(0.22)}" stroke-width="${Math.max(1, size / 40)}"`;
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
      <text ${place} font-family="Helvetica, Arial, sans-serif" font-weight="700" font-size="${size}"
        fill="#ffffff" stroke="#1f1b3f" paint-order="stroke">${text}</text>
    </svg>`,
  );
}

function watermarkSvg(width: number, height: number, strength = 100): Buffer {
  const see = (opacity: number) => Math.min(1, (opacity * strength) / 100).toFixed(3);
  const fontSize = Math.max(16, Math.round(Math.min(width, height) / 18));
  const text = 'tulio · preview';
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
         font-size="${fontSize}" font-weight="700" fill="#ffffff" fill-opacity="${see(0.28)}"
         stroke="#1f1b3f" stroke-opacity="${see(0.18)}" stroke-width="1">${rows.join('')}</g>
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
  opts: PublicImageOptions = {},
): Promise<ProcessedImage> {
  const maxSize = opts.maxSize ?? 2000;
  let pipeline = sharp(input, { failOn: 'error', limitInputPixels: 100_000_000 })
    .rotate()
    .resize({ width: maxSize, height: maxSize, fit: 'inside', withoutEnlargement: true });

  if (opts.watermark) {
    const { data, info } = await pipeline.toBuffer({ resolveWithObject: true });
    const spec = opts.watermark;
    const named = typeof spec === 'object' ? spec : undefined;
    const mark = named && named.style !== 'TILED' ? nameMarkSvg(info.width, info.height, named) : watermarkSvg(info.width, info.height, named?.strength);
    pipeline = sharp(data).composite([{ input: mark, top: 0, left: 0 }]);
  }

  const { data, info } = await pipeline.webp({ quality: opts.quality ?? 84 }).toBuffer({ resolveWithObject: true });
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
