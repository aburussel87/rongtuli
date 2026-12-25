/* Copied from frontend/src/features/settings/appearance-section.tsx by scripts/sync-shared.ts. Edit it there. */
'use client';
import { Check } from '@/components/icons';
import { DEFAULT_THEME, FONTS, type Font, type Theme } from '@/lib/theme';
import { setTheme, useTheme } from '@/lib/use-theme';
import { PaletteEditor } from './palette-editor';
import { SettingsSection } from './settings-section';

const LIGHT = { page: '#f6f5fb', box: '#ffffff', line: '#e6e3f1' };
const DARK = { page: '#08080d', box: '#1a1a25', line: '#33333f' };

/** A tiny picture of the site in one look. */
function Preview({ look, theme }: { look: typeof LIGHT; theme: Pick<Theme, 'main' | 'paints'> }) {
  return (
    <span aria-hidden className="flex h-20 w-full gap-1.5 overflow-hidden rounded-xl p-2" style={{ background: look.page }}>
      <span className="flex w-1/4 flex-col gap-1 rounded-md p-1" style={{ background: look.box }}>
        <i className="h-2 rounded-sm" style={{ background: theme.main }} />
        <i className="h-1.5 rounded-sm" style={{ background: look.line }} />
        <i className="h-1.5 rounded-sm" style={{ background: look.line }} />
      </span>
      <span className="flex flex-1 flex-col gap-1 rounded-md p-1" style={{ background: look.box }}>
        <i className="flex-1 rounded-sm" style={{ background: `linear-gradient(90deg, ${theme.paints.join(', ')})` }} />
        <i className="h-1.5 w-2/3 rounded-sm" style={{ background: look.line }} />
      </span>
    </span>
  );
}

const MODES: { value: Theme['mode']; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'custom', label: 'Custom' },
];

export function AppearanceSection() {
  const theme = useTheme();
  return (
    <SettingsSection title="Appearance" id="appearance">
      <div role="radiogroup" aria-label="Look" className="grid grid-cols-3 gap-2.5 sm:max-w-xl sm:gap-4">
        {MODES.map(({ value, label }) => {
          const on = theme.mode === value;
          const dark = value === 'dark' || (value === 'custom' && theme.base === 'dark');
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setTheme({ mode: value })}
              className={`rounded-2xl p-1.5 text-left ring-2 transition duration-200 active:scale-[.98] ${on ? 'bg-surface ring-primary' : 'ring-line hover:ring-muted/50'}`}
            >
              <Preview look={dark ? DARK : LIGHT} theme={value === 'custom' ? theme : DEFAULT_THEME} />
              <span className="flex h-8 items-center justify-between px-1.5 text-sm font-semibold">
                {label}
                {on && <Check size={16} className="text-primary" />}
              </span>
            </button>
          );
        })}
      </div>

      {theme.mode === 'custom' && <PaletteEditor theme={theme} />}

      <h3 className="mb-2 mt-6 text-sm font-bold">Font</h3>
      <div role="radiogroup" aria-label="Font" className="flex flex-wrap gap-2">
        {(Object.keys(FONTS) as Font[]).map((f) => (
          <button
            key={f}
            type="button"
            role="radio"
            aria-checked={theme.font === f}
            onClick={() => setTheme({ font: f })}
            style={{ fontFamily: `var(--font-${f})` }}
            className={`chip ${theme.font === f ? 'chip-on' : ''}`}
          >
            {FONTS[f]}
          </button>
        ))}
      </div>
      <p className="mt-4 text-xs text-muted">Saved in this browser only. Other people see Tulio in their own look.</p>
    </SettingsSection>
  );
}
