// Indsætter fælles dele (partials/*.html) mellem markører i sidens HTML-filer.
// Brug: node scripts/build.mjs          opdaterer filerne
//       node scripts/build.mjs --check  fejler, hvis en fil ikke er opdateret (til CI)
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const site = fileURLToPath(new URL('..', import.meta.url));
const check = process.argv.includes('--check');

// Finder alle sider: HTML i roden og index.html i undermapper (ikke partials).
const pages = [];
const walk = dir => {
  for (const e of readdirSync(join(site, dir), { withFileTypes: true })) {
    const rel = dir ? `${dir}/${e.name}` : e.name;
    if (e.isDirectory()) { if (!/^\./.test(e.name) && !(dir === '' && /^(partials|scripts|node_modules|fonts|assets|vendor)$/.test(e.name))) walk(rel); }
    else if (dir ? e.name === 'index.html' : e.name.endsWith('.html')) pages.push(rel);
  }
};
walk('');
pages.sort((a, b) => a.split('/').length - b.split('/').length || a.localeCompare(b));

// 404 kan vises på enhver sti, så den bruger rod-relative links.
const rootFor = page => page === '404.html' ? '/' : '../'.repeat(page.split('/').length - 1);
const homeFor = page => page === 'index.html' ? '#top' : (rootFor(page) || './');

let stale = 0;
for (const page of pages) {
  const file = join(site, page);
  const before = readFileSync(file, 'utf8');
  const after = before.replace(/<!-- partial:(\w+) -->[\s\S]*?<!-- \/partial:\1 -->/g, (_, name) => {
    const body = readFileSync(join(site, 'partials', `${name}.html`), 'utf8').trim()
      .replaceAll('{{root}}', rootFor(page)).replaceAll('{{home}}', homeFor(page));
    return `<!-- partial:${name} -->${body}<!-- /partial:${name} -->`;
  });
  if (!/<!-- partial:footer -->[\s\S]*?<!-- \/partial:footer -->/.test(after)) { console.error(`${page}: mangler <!-- partial:footer -->`); stale++; continue; }
  if (after !== before) {
    stale++;
    if (check) console.error(`${page}: ikke opdateret. Kør node scripts/build.mjs`);
    else { writeFileSync(file, after); console.log(`opdateret ${page}`); }
  }
}

// Sitemap: alle committede sider (undtagen 404) skal stå der, og alle poster skal findes.
// Sider, git ikke kender endnu (kladder), springes over.
let tracked = null;
try { tracked = new Set(execFileSync('git', ['ls-files', '.'], { cwd: site, encoding: 'utf8' }).split('\n')); } catch {}
const sitemap = readFileSync(join(site, 'sitemap.xml'), 'utf8');
const locs = [...sitemap.matchAll(/<loc>https:\/\/kroghadvisory\.dk\/([^<]*)<\/loc>/g)].map(m => m[1]);
const urlFor = page => page.replace(/(^|\/)index\.html$/, '$1');
for (const page of pages) {
  if (page === '404.html' || (tracked && !tracked.has(page))) continue;
  if (!locs.includes(urlFor(page))) { console.error(`${page}: mangler i sitemap.xml`); stale++; }
}
for (const loc of locs) {
  const file = loc === '' || loc.endsWith('/') ? `${loc}index.html` : loc;
  if (!pages.includes(file)) { console.error(`sitemap.xml: ${loc || '/'} findes ikke som side`); stale++; }
}
if (check && stale) process.exit(1);
if (check) console.log(`${pages.length} sider er opdaterede`);
