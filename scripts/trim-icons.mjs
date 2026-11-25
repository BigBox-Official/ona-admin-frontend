// Writes public/assets/icons/icons.json: the Lucide icons the portal uses, not the whole 690 KB set.
// Run `npm run icons` after using a new icon (`<iconify name="lucide:…" />` or 'lucide:…' in a .ts file); the build copies the result.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';

const SKIP = new Set(['sdk', 'ona-domain', 'node_modules']);
const used = new Set();
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (['.html', '.ts', '.js'].includes(extname(name))) {
      for (const [, icon] of readFileSync(path, 'utf8').matchAll(/lucide:([a-z0-9-]+)/g)) used.add(icon);
    }
  }
};
walk('src');

const set = JSON.parse(readFileSync('node_modules/@iconify-json/lucide/icons.json', 'utf8'));
const icons = {};
const aliases = {};
const missing = [];
for (const name of [...used].sort()) {
  if (set.icons[name]) icons[name] = set.icons[name];
  else if (set.aliases?.[name]) {
    const parent = set.aliases[name].parent;
    aliases[name] = set.aliases[name];
    icons[parent] = set.icons[parent];
  } else missing.push(name);
}
if (missing.length) { console.error('Not in the Lucide set:', missing.join(', ')); process.exit(1); }

const out = { prefix: set.prefix, icons, ...(Object.keys(aliases).length ? { aliases } : {}), width: set.width, height: set.height };
mkdirSync('public/assets/icons', { recursive: true });
writeFileSync('public/assets/icons/icons.json', JSON.stringify(out));
console.log(`${Object.keys(icons).length} icons written to public/assets/icons/icons.json`);
