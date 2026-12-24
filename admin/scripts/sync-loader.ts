// The site and this panel are deployed separately but share the loader and the artwork picture,
// kept in the site's code.
// next.config.ts runs this, so every `next dev` and `next build` starts with the current ones.
// The copy is committed too, for a checkout that holds only admin/.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, watch, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const SHARED = ['loader', 'picture'];

function copy(name: string) {
  const FROM = resolve('../frontend/src/components', name);
  const TO = resolve('src/components', name);
  const NOTE = `/* Copied from frontend/src/components/${name} by scripts/sync-loader.ts. Edit it there. */\n`;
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

/** `keep`: go on copying as they are edited. */
export function syncLoader({ keep = false } = {}) {
  for (const name of SHARED) {
    const from = resolve('../frontend/src/components', name);
    if (!existsSync(from)) continue;
    copy(name);
    if (!keep) continue;
    let timer: NodeJS.Timeout | undefined;
    watch(from, () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        try {
          copy(name);
        } catch (error) {
          console.error(`Could not copy ${name}:`, error);
        }
      }, 100);
    }).unref();
  }
}
