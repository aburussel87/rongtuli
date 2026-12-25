import type { MarkCorner, Watermark } from '@/lib/types';

/** How visitors see an artwork's pictures. The names are the API's. */
export interface PictureSettings {
  displaySize: number;
  displayQuality: number;
  watermark: Watermark;
  markStrength: number;
  markCorner: MarkCorner;
}

/** Limits, the same as in the API. */
export const SIZE = { min: 600, max: 2000 };
export const QUALITY = { min: 40, max: 95 };

const choice = (displaySize: number, displayQuality: number, watermark: Watermark): PictureSettings => ({ displaySize, displayQuality, watermark, markStrength: 100, markCorner: 'BOTTOM_RIGHT' });

export const PRESETS = [
  { name: 'Showcase', note: 'Large and sharp, small signature', settings: choice(2000, 90, 'SIGNATURE') },
  { name: 'Balanced', note: 'Good for most art, small signature', settings: choice(1600, 84, 'SIGNATURE') },
  { name: 'Protected', note: 'Smaller, your name across it', settings: choice(1200, 74, 'CENTRE') },
  { name: 'Maximum', note: 'Small, marked all over', settings: choice(800, 60, 'TILED') },
];
export const DEFAULT_SETTINGS = PRESETS[1].settings;

const KEYS = Object.keys(DEFAULT_SETTINGS) as (keyof PictureSettings)[];

/** Only the picture settings of a larger object, such as the whole form. */
export const settingsOf = (from: PictureSettings): PictureSettings => Object.fromEntries(KEYS.map((k) => [k, from[k]])) as unknown as PictureSettings;

export const presetOf = (s: PictureSettings) => PRESETS.find((p) => KEYS.every((k) => p.settings[k] === s[k]));

export const validSize = (px: number) => px >= SIZE.min && px <= SIZE.max;

const STORE = 'tulio.pictureSettings';

/** The choice made for the last upload, on this device. */
export function lastSettings(): PictureSettings | null {
  try {
    const s = JSON.parse(localStorage.getItem(STORE) ?? 'null') as PictureSettings | null;
    return s && KEYS.every((k) => typeof s[k] === typeof DEFAULT_SETTINGS[k]) && validSize(s.displaySize) ? settingsOf(s) : null;
  } catch {
    return null;
  }
}

export function rememberSettings(s: PictureSettings) {
  try {
    localStorage.setItem(STORE, JSON.stringify(settingsOf(s)));
  } catch {
    // Private window: the next upload starts with the default.
  }
}
