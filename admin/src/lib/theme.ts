/* Copied from frontend/src/lib/theme.ts by scripts/sync-shared.ts. Edit it there. */
/**
 * The look a visitor picked in Settings, kept in this browser. `globals.css` holds the light and dark
 * colours; a custom look only replaces the few variables below, and everything else follows from them.
 * Reading and changing it is in use-theme.ts.
 */

/** Each section of the navbar has its own colour. */
export const SECTION_PAINTS = {
  feed: '#4a3aff',
  explore: '#d0361a',
  following: '#c2267a',
  saved: '#9a5b00',
  cart: '#0b7a70',
  orders: '#1265cf',
  commissions: '#8a2fc4',
  messages: '#d0304f',
  studio: '#514a85',
  jobs: '#25743c',
};
export type Section = keyof typeof SECTION_PAINTS;
const SECTIONS = Object.keys(SECTION_PAINTS) as Section[];
/** For styles: a section's colour in the current look. */
export const sectionPaint = (s: Section) => `var(--sec-${s}, ${SECTION_PAINTS[s]})`;

export const FONTS = { jakarta: 'Jakarta', inter: 'Inter', outfit: 'Outfit', grotesk: 'Grotesk' };
export type Font = keyof typeof FONTS;

export type Palette = { main: string; paints: string[]; sections: Record<Section, string> };
export type Theme = Palette & { mode: 'light' | 'dark' | 'custom'; base: 'light' | 'dark'; font: Font };

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const luminance = (rgb: number[]) => {
  const [r, g, b] = rgb.map((c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** The same colour, darkened only as far as white text on it needs (contrast 4.5 to 1). */
export function readable(hex: string) {
  let rgb = channels(hex);
  while (1.05 / (luminance(rgb) + 0.05) < 4.5) rgb = rgb.map((c) => Math.floor(c * 0.96));
  return `#${rgb.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

/** A palette from one main colour and five paints: the sections take turns with them. */
const palette = (main: string, ...paints: string[]): Palette => ({
  main,
  paints,
  sections: Object.fromEntries(SECTIONS.map((s, i) => [s, readable([main, ...paints][i % 6])])) as Palette['sections'],
});

export const PALETTES: Record<string, Palette> = {
  Tulio: { main: '#4a3aff', paints: ['#4a3aff', '#b13be0', '#e5578f', '#ef6a3a', '#f6c445'], sections: SECTION_PAINTS },
  Ocean: palette('#0b6bcb', '#0b4fb3', '#0b8fd6', '#12b5b0', '#4fd1a5', '#c8f08f'),
  Sunset: palette('#c9341f', '#7a1f6b', '#c42a63', '#ee5a36', '#f99a3c', '#ffd166'),
  Forest: palette('#1f7a4d', '#14532d', '#1f8a5b', '#6fae3d', '#c9b13a', '#e58a3a'),
  Candy: palette('#c0268f', '#7c3aed', '#c0268f', '#f472b6', '#fb7185', '#5ec8f2'),
  Ink: palette('#3b3752', '#1d1b2c', '#3b3752', '#6b6685', '#a5a0bd', '#dcd8ea'),
};
export const DEFAULT_THEME: Theme = { mode: 'light', base: 'light', font: 'jakarta', ...PALETTES.Tulio };

/** What goes on <html>. */
export function lookOf(t: Theme) {
  const vars: Record<string, string> = {};
  if (t.font !== DEFAULT_THEME.font) vars['--type'] = `var(--font-${t.font})`;
  if (t.mode === 'custom') {
    vars['--main'] = readable(t.main);
    t.paints.forEach((p, i) => (vars[`--paint-${i + 1}`] = p));
    vars['--deep-2'] = readable(t.paints[1]);
    vars['--deep-3'] = readable(t.paints[2]);
    for (const s of SECTIONS) vars[`--sec-${s}`] = readable(t.sections[s]);
  }
  return { dark: (t.mode === 'custom' ? t.base : t.mode) === 'dark', vars };
}

export const THEME_KEY = 'tulio-theme';

/** Runs before the first paint, so a dark page never flashes white. */
export const THEME_SCRIPT = `try{var l=JSON.parse(localStorage.getItem('${THEME_KEY}')).look,r=document.documentElement;if(l.dark)r.dataset.theme='dark';for(var k in l.vars)r.style.setProperty(k,l.vars[k])}catch(e){}`;

const isHex = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
/** Whatever is in storage, a whole theme comes out. */
export function parse(raw: string | null): Theme {
  try {
    const t = (JSON.parse(raw ?? '') as { theme: Theme }).theme;
    const d = DEFAULT_THEME;
    return {
      mode: ['light', 'dark', 'custom'].includes(t.mode) ? t.mode : d.mode,
      base: t.base === 'dark' ? 'dark' : 'light',
      font: t.font in FONTS ? t.font : d.font,
      main: isHex(t.main) ? t.main : d.main,
      paints: d.paints.map((p, i) => (isHex(t.paints?.[i]) ? t.paints[i] : p)),
      sections: Object.fromEntries(SECTIONS.map((s) => [s, isHex(t.sections?.[s]) ? t.sections[s] : d.sections[s]])) as Theme['sections'],
    };
  } catch {
    return DEFAULT_THEME;
  }
}
