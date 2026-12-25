/* Copied from frontend/src/lib/use-theme.ts by scripts/sync-shared.ts. Edit it there. */
'use client';
import { useSyncExternalStore } from 'react';
import { DEFAULT_THEME, THEME_KEY, lookOf, parse, type Theme } from './theme';

let current: Theme | undefined;
const listeners = new Set<() => void>();
function read(): Theme {
  if (current) return current;
  try {
    current = parse(localStorage.getItem(THEME_KEY));
  } catch {
    current = DEFAULT_THEME; // The browser blocks storage.
  }
  return current;
}

function show(t: Theme) {
  const { dark, vars } = lookOf(t);
  const root = document.documentElement;
  if (dark) root.dataset.theme = 'dark';
  else delete root.dataset.theme;
  for (const name of [...root.style].filter((n) => /^--(type|main|paint-\d|deep-\d|sec-.+)$/.test(n))) if (!(name in vars)) root.style.removeProperty(name);
  for (const [name, value] of Object.entries(vars)) root.style.setProperty(name, value);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(root).getPropertyValue('--color-page').trim());
  current = t;
  listeners.forEach((l) => l());
}

export function setTheme(change: Partial<Theme>) {
  const theme = { ...read(), ...change };
  try {
    localStorage.setItem(THEME_KEY, JSON.stringify({ theme, look: lookOf(theme) }));
  } catch {
    // Storage is full or blocked: the look still changes for this visit.
  }
  show(theme);
}

/** Once, when the site opens: follow changes made in other tabs. */
export function followTheme() {
  show(read());
  const onStorage = (e: StorageEvent) => e.key === THEME_KEY && show(parse(e.newValue));
  window.addEventListener('storage', onStorage);
  return () => window.removeEventListener('storage', onStorage);
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  return () => void listeners.delete(onChange);
}

export const useTheme = () => useSyncExternalStore(subscribe, read, () => DEFAULT_THEME);
