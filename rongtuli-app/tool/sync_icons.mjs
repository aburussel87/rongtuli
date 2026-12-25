// Copies the website's icons (frontend/src/components/icons.tsx) into lib/widgets/icons.g.dart.
// Run after changing an icon:  node tool/sync_icons.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../../', import.meta.url);
const source = readFileSync(new URL('frontend/src/components/icons.tsx', root), 'utf8');
const lower = (name) => name[0].toLowerCase() + name.slice(1);
const dashed = (attr) => attr.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

const icons = [...source.matchAll(/export const (\w+) = \([\s\S]*?<svg[^\n]*>\n([\s\S]*?)\n\s*<\/svg>/g)].map(([, name, body]) => {
  const shapes = body
    .replace(/(\w+)=\{([\d.]+)\}/g, '$1="$2"')
    .replace(/ (\w+)=/g, (_, attr) => ` ${dashed(attr)}=`)
    .replace(/\n\s*/g, '')
    .trim();
  return `  static const ${lower(name)} = TulioIcon('${shapes}');`;
});
if (icons.length < 50) throw new Error(`Only ${icons.length} icons found`);

writeFileSync(
  new URL('../lib/widgets/icons.g.dart', import.meta.url),
  `// Made by tool/sync_icons.mjs from the website's icons. Don't edit.\npart of 'icons.dart';\n\nabstract final class TIcons {\n${icons.join('\n')}\n}\n`,
);
console.log(`${icons.length} icons`);
