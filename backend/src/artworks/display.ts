import type { Artwork } from '@prisma/client';
import type { PublicImageOptions } from '../storage/image.util';

/** What visitors see of a paid download, at best, whatever the artist chose for the rest. */
const PAID_PREVIEW = { size: 1200, quality: 84, mark: 'TILED' } as const;

/** Nothing larger is ever shown, so nothing larger is kept: the artist's original stays with them. */
export const MAX_SIDE = 2000;

export type DisplaySettings = Pick<Artwork, 'displayAsIs' | 'displaySize' | 'displayQuality' | 'watermark' | 'markStrength' | 'markCorner'>;

/** How the public copy of a picture is made. */
export interface Display {
  /** Prepared by the artist: no added mark or visible compression. */
  asIs: boolean;
  size: number;
  quality: number;
  mark: Artwork['watermark'];
  /** Percent of the mark's normal strength. */
  strength: number;
  corner: Artwork['markCorner'];
  /** Name in the mark. */
  name: string;
}

export function displayOf(a: DisplaySettings, name: string, paid: boolean): Display {
  if (a.displayAsIs) return { asIs: true, size: paid ? PAID_PREVIEW.size : MAX_SIDE, quality: 95, mark: 'NONE', strength: 100, corner: 'BOTTOM_RIGHT', name };
  return {
    asIs: false,
    size: paid ? Math.min(a.displaySize, PAID_PREVIEW.size) : a.displaySize,
    quality: paid ? Math.min(a.displayQuality, PAID_PREVIEW.quality) : a.displayQuality,
    mark: paid ? PAID_PREVIEW.mark : a.watermark,
    strength: paid ? Math.max(a.markStrength, 100) : a.markStrength,
    corner: a.markCorner,
    name,
  };
}

/**
 * Names a public copy, so it is only made again when something about it changed. Normal quality,
 * strength and corner are left out: copies made before those settings existed keep their name.
 */
export function renditionOf(d: Display): string {
  if (d.asIs) return `${d.size}:AS_IS`;
  const parts: (string | number)[] = [d.size, d.mark];
  if (d.mark === 'SIGNATURE' || d.mark === 'CENTRE') parts.push(d.name);
  if (d.quality !== 84) parts.push(`q${d.quality}`);
  if (d.mark !== 'NONE' && d.strength !== 100) parts.push(`s${d.strength}`);
  if (d.mark === 'SIGNATURE' && d.corner !== 'BOTTOM_RIGHT') parts.push(d.corner.split('_').map((w) => w[0]).join(''));
  return parts.join(':');
}

export const imageOptions = (d: Display): PublicImageOptions => ({
  maxSize: d.size,
  quality: d.quality,
  watermark: d.mark === 'NONE' ? undefined : { style: d.mark, name: d.name, strength: d.strength, corner: d.corner },
});
