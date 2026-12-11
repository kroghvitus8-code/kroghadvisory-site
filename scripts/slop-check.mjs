// Fanger AI-slop i sidens synlige tekst: pyntesymboler, tankestreger,
// stilistiske vendinger, korte "X. Y."-overskrifter, buzzwords, gentagne ord og gentagne links.
// Brug: node scripts/slop-check.mjs           fejler, hvis en grænse overskrides
//       node scripts/slop-check.mjs --report  udskriver kun; fejler aldrig
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const site = fileURLToPath(new URL('..', import.meta.url));
const reportOnly = process.argv.includes('--report');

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

// Pile, stjerner, flueben og emojier. Bruges som pynt i brødtekst.
const SYMBOLS = /[\u2190-\u21ff\u2300-\u23ff\u25a0-\u25ff\u2600-\u27bf\u2b00-\u2bff\u{1f000}-\u{1faff}]/gu;
const DASHES = /[\u2012-\u2015]/g;

const BUZZWORDS = [
  { term: 'sømløs', re: /\bsømløs\w*/gi },
  { term: 'holistisk', re: /\bholistisk\w*/gi },
  { term: 'skræddersyet', re: /\bskræddersy\w*/gi },
  { term: 'rejse', re: /\brejse(n|r|rne)?\b/gi },
  { term: 'potentiale', re: /\bpotentiale\w*/gi },
  { term: 'i en verden hvor', re: /\bi\s+en\s+verden\s+hvor\b/gi },
  { term: 'game changer', re: /\bgame\s*changer\w*/gi },
  { term: 'næste niveau', re: /\bnæste\s+niveau\b/gi },
  { term: 'forankring', re: /\bforankr\w*/gi },
];

const DEFAULT_REPEAT = { workflow: 12, konkret: 8, 'i praksis': 6 };

const blank = s => s.replace(/[^\n]/g, ' ');
const escapeRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function decodeEntities(s) {
  const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
    ndash: '–', mdash: '—', hellip: '…', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”',
    oslash: 'ø', aring: 'å', aelig: 'æ', Oslash: 'Ø', Aring: 'Å', AElig: 'Æ' };
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, (m, body) => {
    if (body[0] === '#') {
      const n = body[1].toLowerCase() === 'x' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return Object.hasOwn(named, body) ? named[body] : m;
  });
}

function lineIndex(text) {
  const starts = [0];
  for (let i = 0; i < text.length; i++) if (text[i] === '\n') starts.push(i + 1);
  return i => {
    let lo = 0, hi = starts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (starts[mid] <= i) lo = mid; else hi = mid - 1;
    }
    return lo + 1;
  };
}

function analyse(page, repeatTerms) {
  const html = readFileSync(join(site, page), 'utf8');
  // Behold linjeskift, så linjenumre passer med kildefilen.
  const body = html
    .replace(/<!--[\s\S]*?-->/g, blank)
    .replace(/<head\b[\s\S]*?<\/head>/gi, blank)
    .replace(/<script\b[\s\S]*?<\/script>/gi, blank)
    .replace(/<style\b[\s\S]*?<\/style>/gi, blank)
    .replace(/<svg\b[\s\S]*?<\/svg>/gi, blank);
  const text = decodeEntities(body.replace(/<[^>]+>/g, blank));
  const lineOf = lineIndex(text);

  const hits = re => [...text.matchAll(re)].map(m => ({ line: lineOf(m.index), value: m[0] }));
  const results = [];
  const add = (id, label, count, extra = {}) => results.push({ id, label, count, ...extra });

  const symbols = hits(SYMBOLS);
  add('symbols', 'pile og pyntesymboler/emoji', symbols.length, { hits: symbols });

  // Tankestreger i interval (2–3, 2025–2026) er ikke stilistik.
  const dashes = [...text.matchAll(DASHES)]
    .filter(m => !(/\d/.test(text[m.index - 1] ?? '') && /\d/.test(text[m.index + 1] ?? '')))
    .map(m => ({ line: lineOf(m.index), value: m[0] }));
  add('dashes', 'tankestreger i brødtekst', dashes.length, { hits: dashes });

  const ladOs = hits(/\blad\s+os\b/gi);
  add('ladOs', '"Lad os …"', ladOs.length, { hits: ladOs });

  const ikkeMen = hits(/\bikke\b[^.!?\n]{1,60}?,\s*men\b/gi);
  add('ikkeMenY', '"ikke X, men Y"', ikkeMen.length, { hits: ikkeMen });

  const detHandler = hits(/det\s+handler\s+ikke\s+om\b[^.!?\n]{0,120}?\bdet\s+handler\s+om\b/gi);
  add('detHandlerIkkeOm', '"Det handler ikke om … det handler om"', detHandler.length, { hits: detHandler });

  const buzzHits = [];
  const buzzDetail = [];
  for (const { term, re } of BUZZWORDS) {
    const found = hits(re);
    if (found.length) buzzDetail.push(`${term} ×${found.length}`);
    buzzHits.push(...found);
  }
  add('buzzwords', 'buzzwords', buzzHits.length, { hits: buzzHits, note: buzzDetail.join(', ') });

  for (const term of repeatTerms) {
    const re = new RegExp(`\\b${escapeRe(term)}${term.includes(' ') ? '' : '\\w*'}\\b`, 'gi');
    const found = hits(re);
    results.push({ id: `repeat:${term}`, label: `gentaget: "${term}"`, count: found.length,
      hits: found, limitKey: `repeat.${term}` });
  }

  // Overskrifter bygget af korte sætninger: "Små skridt. Tæt på virkeligheden."
  const staccato = [];
  for (const m of body.matchAll(/<h([1-4])\b[^>]*>([\s\S]*?)<\/h\1>/gi)) {
    const t = decodeEntities(m[2].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
    const parts = t.split(/(?<=[.!?])\s+/).filter(Boolean);
    if (parts.length >= 2 && parts.every(x => x.split(' ').length <= 5)) staccato.push({ line: lineOf(m.index), value: t });
  }
  add('staccatoHeadings', 'overskrifter med korte sætninger ("X. Y.")', staccato.length, { hits: staccato });

  // Links med samme destination eller samme tekst.
  const links = [];
  for (const m of body.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) {
    const href = /\bhref\s*=\s*"([^"]*)"/i.exec(m[1])?.[1];
    if (href === undefined) continue;
    const label = decodeEntities(m[2].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
    links.push({ line: lineOf(m.index), href: href.trim(), label });
  }
  const groups = (key, normalise) => {
    const map = new Map();
    for (const link of links) {
      const k = normalise(link[key]);
      if (!k) continue;
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(link);
    }
    return [...map.entries()].filter(([, list]) => list.length > 1)
      .map(([k, list]) => ({ key: k, count: list.length, lines: list.map(l => l.line) }));
  };
  const sameHref = groups('href', s => s);
  const sameLabel = groups('label', s => s.toLowerCase());
  const duplicateLinks = sameHref.reduce((n, g) => n + g.count - 1, 0)
    + sameLabel.reduce((n, g) => n + g.count - 1, 0);
  add('duplicateLinks', 'links med samme destination/tekst', duplicateLinks, {
    note: [...sameHref.map(g => `${g.key} ×${g.count}`), ...sameLabel.map(g => `"${g.key}" ×${g.count}`)]
      .slice(0, 6).join(', '),
    hits: [...sameHref, ...sameLabel].flatMap(g => g.lines.map(line => ({ line, value: g.key }))),
  });

  return { results };
}

function loadConfig() {
  const file = join(site, 'slop.config.json');
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    if (reportOnly) { console.warn(`Advarsel: kunne ikke læse slop.config.json (${error.message})`); return {}; }
    console.error(`Kan ikke læse slop.config.json: ${error.message}`);
    process.exit(1);
  }
}

const config = loadConfig();
const limits = config.limits ?? {};
const REQUIRED = ['symbols', 'dashes', 'ladOs', 'ikkeMenY', 'detHandlerIkkeOm', 'buzzwords', 'duplicateLinks'];
const missing = REQUIRED.filter(k => typeof limits[k] !== 'number');
if (!limits.repeat || typeof limits.repeat !== 'object' || !Object.keys(limits.repeat).length) missing.push('repeat');
if (missing.length) {
  const message = `slop.config.json mangler grænser for: ${missing.join(', ')}`;
  if (!reportOnly) { console.error(message); process.exit(1); }
  console.warn(`Advarsel: ${message}`);
}
const repeatTerms = Object.keys(limits.repeat ?? DEFAULT_REPEAT);

let failures = 0;
console.log(`AI-slop-tjek af ${pages.length} sider${reportOnly ? ' (rapport, fejler ikke)' : ''}`);

for (const page of pages) {
  const { results } = analyse(page, repeatTerms);
  console.log(`\n${page}`);
  for (const r of results) {
    const limit = r.limitKey
      ? limits.repeat?.[r.limitKey.split('.').slice(1).join('.')]
      : limits[r.id];
    const over = limit !== undefined && r.count > limit;
    if (over && !reportOnly) failures++;
    const status = limit === undefined ? 'ingen grænse' : over ? `OVER grænse ${limit}` : `grænse ${limit}`;
    if (r.count === 0 && !reportOnly) continue;
    const lines = [...new Set(r.hits.map(h => h.line))];
    const where = lines.length ? `linje ${lines.slice(0, 8).join(', ')}${lines.length > 8 ? ' …' : ''}` : '';
    const note = r.note ? ` — ${r.note}` : '';
    console.log(`  ${over ? 'FEJL' : 'ok  '} ${r.label}: ${r.count} (${status})${note}${where ? ` — ${where}` : ''}`);
  }
}

if (reportOnly) {
  console.log('\nRapporttilstand: ingen grænser håndhæves.');
  process.exit(0);
}
if (failures) {
  console.error(`\n${failures} mønster over grænsen. Ret teksten, eller stram slop.config.json.`);
  process.exit(1);
}
console.log('\nIngen mønstre over grænsen.');
