// The site and this panel are deployed separately but share one design: these files live in the
// site's code and are copied here, to the same path.
// next.config.ts runs this, so every `next dev` and `next build` starts with the current ones.
// The copies are committed too, for a checkout that holds only admin/.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, watch, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const FROM = resolve('../frontend/src');
const TO = resolve('src');

/** Folders are copied whole: a file that is not in the site's folder is removed from ours. */
const SHARED = [
  'app/fonts.ts',
  'app/globals.css',
  'app/motion.css',
  'components/icons.tsx',
  'components/loader',
  'components/logo',
  'components/motion',
  'components/picture',
  'components/skeleton',
  'components/price-tag.tsx',
  'components/ui',
  // The frame around a page. Its links are our own: components/layout/nav-links.ts.
  'components/layout/account-menu.tsx',
  'components/layout/ambient.tsx',
  'components/layout/count-badge.tsx',
  'components/layout/drawer.tsx',
  'components/layout/nav-list.tsx',
  'components/layout/page-header.tsx',
  'components/layout/side-panel.tsx',
  'components/layout/site-main.tsx',
  'features/disputes/evidence-list.tsx',
  'features/disputes/reasons.ts',
  'features/disputes/types.ts',
  'features/settings/appearance-section.tsx',
  'features/settings/palette-editor.tsx',
  'features/settings/settings-section.tsx',
  'lib/bd-time.ts',
  'lib/money.ts',
  'lib/pricing.ts',
  'lib/theme.ts',
  'lib/toast.tsx',
  'lib/use-theme.ts',
];

const isCode = (name: string) => /\.(tsx?|css)$/.test(name);

function copyFile(path: string) {
  const text = `/* Copied from frontend/src/${path} by scripts/sync-shared.ts. Edit it there. */\n${readFileSync(join(FROM, path), 'utf8')}`;
  const to = join(TO, path);
  if (existsSync(to) && readFileSync(to, 'utf8') === text) return;
  mkdirSync(dirname(to), { recursive: true });
  writeFileSync(to, text);
}

function copyAll() {
  for (const path of SHARED) {
    const from = join(FROM, path);
    if (!existsSync(from)) throw new Error(`frontend/src/${path} is gone: update SHARED in admin/scripts/sync-shared.ts`);
    if (!statSync(from).isDirectory()) {
      copyFile(path);
      continue;
    }
    const files = readdirSync(from).filter(isCode);
    files.forEach((f) => copyFile(join(path, f)));
    if (existsSync(join(TO, path))) for (const f of readdirSync(join(TO, path))) if (!files.includes(f)) rmSync(join(TO, path, f));
  }
}

/** `keep`: go on copying as they are edited. */
export function syncShared({ keep = false } = {}) {
  // Only admin/ was checked out: the committed copies are used.
  if (!existsSync(FROM)) return;
  copyAll();
  if (!keep) return;
  let timer: NodeJS.Timeout | undefined;
  watch(FROM, { recursive: true }, (_event, name) => {
    if (!name || !SHARED.some((path) => name === path || name.startsWith(`${path}/`))) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      try {
        copyAll();
      } catch (error) {
        console.error('Could not copy the shared files:', error);
      }
    }, 100);
  }).unref();
}
