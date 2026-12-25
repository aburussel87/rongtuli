/* Copied from frontend/src/features/settings/palette-editor.tsx by scripts/sync-shared.ts. Edit it there. */
'use client';
import { SECTION_LABELS } from '@/components/layout/nav-links';
import { DEFAULT_THEME, PALETTES, type Palette, type Section, type Theme } from '@/lib/theme';
import { setTheme } from '@/lib/use-theme';

function ColourWell({ label, value, onChange, hideLabel = false }: { label: string; value: string; onChange: (hex: string) => void; hideLabel?: boolean }) {
  return (
    <label className="flex min-w-0 cursor-pointer items-center gap-2.5 text-sm">
      <span className="relative size-9 shrink-0 rounded-xl shadow-[var(--shadow-inset)] ring-2 ring-surface transition hover:scale-110 has-focus-visible:ring-primary" style={{ background: value }}>
        <input type="color" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
      </span>
      {!hideLabel && <span className="truncate">{label}</span>}
    </label>
  );
}

/** Colours of a custom look. Every change shows on the whole site straight away. */
export function PaletteEditor({ theme }: { theme: Theme }) {
  const same = (p: Palette) => p.main === theme.main && p.paints.join() === theme.paints.join() && JSON.stringify(p.sections) === JSON.stringify(theme.sections);
  return (
    <div className="mt-5 animate-[rise_0.25s_ease-out] space-y-6 rounded-2xl bg-surface p-4 ring-1 ring-line sm:p-5">
      <div>
        <h3 className="mb-2 text-sm font-bold">Start from</h3>
        <div className="flex flex-wrap gap-2">
          {Object.entries(PALETTES).map(([name, p]) => (
            <button key={name} type="button" aria-pressed={same(p)} onClick={() => setTheme(p)} className={`chip gap-2 pl-2 ${same(p) ? 'ring-2 ring-primary' : ''}`}>
              <span aria-hidden className="h-5 w-8 rounded-full" style={{ background: `linear-gradient(90deg, ${p.paints.join(', ')})` }} />
              {name}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <div>
          <h3 className="mb-2 text-sm font-bold">Background</h3>
          <div className="inline-flex rounded-full bg-page p-1 ring-1 ring-line">
            {(['light', 'dark'] as const).map((base) => (
              <button
                key={base}
                type="button"
                aria-pressed={theme.base === base}
                onClick={() => setTheme({ base })}
                className={`h-8 rounded-full px-4 text-[13px] font-semibold capitalize transition ${theme.base === base ? 'bg-ink text-white' : 'text-muted hover:text-ink'}`}
              >
                {base}
              </button>
            ))}
          </div>
        </div>
        <div>
          <h3 className="mb-2 text-sm font-bold">Main colour</h3>
          <ColourWell label="Buttons and links" value={theme.main} onChange={(main) => setTheme({ main })} />
        </div>
      </div>

      <div>
        <h3 className="text-sm font-bold">Gradient</h3>
        <p className="mb-3 text-xs text-muted">Covers, moving paint, the background glow and buttons under the mouse.</p>
        <span aria-hidden className="mb-3 block h-10 rounded-xl" style={{ background: `linear-gradient(90deg, ${theme.paints.join(', ')})` }} />
        <div className="flex justify-between gap-2 px-1">
          {theme.paints.map((paint, i) => (
            <ColourWell key={i} hideLabel label={`Gradient colour ${i + 1}`} value={paint} onChange={(hex) => setTheme({ paints: theme.paints.map((p, j) => (j === i ? hex : p)) })} />
          ))}
        </div>
      </div>

      <div>
        <h3 className="mb-3 text-sm font-bold">Sections</h3>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {(Object.keys(SECTION_LABELS) as Section[]).map((s) => (
            <ColourWell key={s} label={SECTION_LABELS[s]} value={theme.sections[s]} onChange={(hex) => setTheme({ sections: { ...theme.sections, [s]: hex } })} />
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <p className="min-w-0 flex-1 basis-56 text-xs text-muted">Very pale colours are darkened a little where white text sits on them, so it stays readable.</p>
        <button type="button" className="btn btn-soft btn-sm" onClick={() => setTheme({ ...PALETTES.Tulio, base: DEFAULT_THEME.base })}>
          Reset colours
        </button>
      </div>
    </div>
  );
}
