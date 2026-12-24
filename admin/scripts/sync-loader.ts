// The site and this panel are deployed separately but share one loader, kept in the site's code.
// next.config.ts runs this, so every `next dev` and `next build` starts with the current loader.
// The copy is committed too, for a checkout that holds only admin/.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, watch, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const FROM = resolve('../frontend/src/components/loader');
const TO = resolve('src/components/loader');
const NOTE = '/* Copied from frontend/src/components/loader by scripts/sync-loader.ts. Edit it there. */\n';

function copy() {
  const files = readdirSync(FROM).filter((f) => /\.(tsx?|css)$/.test(f));
  if (!files.length) return;
  mkdirSync(TO, { recursive: true });
  for (const file of files) {
    const text = NOTE + readFileSync(join(FROM, file), 'utf8');
    const to = join(TO, file);
    if (!existsSync(to) || readFileSync(to, 'utf8') !== text) writeFileSync(to, text);
  }
  for (const file of readdirSync(TO)) if (!files.includes(file)) rmSync(join(TO, file));
}

/** `keep`: go on copying as the loader is edited. */
export function syncLoader({ keep = false } = {}) {
  if (!existsSync(FROM)) return;
  copy();
  if (!keep) return;
  let timer: NodeJS.Timeout | undefined;
  watch(FROM, () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      try {
        copy();
      } catch (error) {
        console.error('Could not copy the loader:', error);
      }
    }, 100);
  }).unref();
}
