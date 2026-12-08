// Henter åbne danske udbud fra TED's åbne søge-API og gemmer dem som data/udbud.json,
// som forsidens udbudsværktøj filtrerer i browseren. TED tillader ikke kald direkte
// fra browseren (ingen CORS), derfor hentes data her. Kører dagligt i GitHub Actions.
// Brug: node scripts/udbud-data.mjs           skriver data/udbud.json
//       node scripts/udbud-data.mjs --dry     viser kun en opsummering
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const site = new URL('..', import.meta.url).pathname;
const API = 'https://api.ted.europa.eu/v3/notices/search';
const DAYS = 30;
const FIELDS = ['publication-number', 'publication-date', 'notice-title', 'buyer-name', 'classification-cpv',
  'deadline-receipt-tender-date-lot', 'deadline-receipt-request-date-lot', 'total-value',
  'estimated-value-lot', 'estimated-value-cur-lot', 'place-of-performance-subdiv-lot',
  'place-of-performance-subdiv-proc'];

// Brancher efter hovedkodens CPV-division (de to første cifre).
export const GROUPS = [
  ['bygge', 'Byggeri og anlæg', ['45', '44', '43']],
  ['raadgivning-byg', 'Arkitekt- og ingeniørrådgivning', ['71']],
  ['it', 'IT, software og telefoni', ['72', '48', '30', '32', '64']],
  ['drift', 'Rengøring, affald og ejendomsdrift', ['90', '50', '77']],
  ['sundhed', 'Sundhed, laboratorie og medicinsk udstyr', ['33', '85', '38']],
  ['transport', 'Transport og køretøjer', ['60', '34', '63']],
  ['konsulent', 'Konsulent, jura, økonomi og kommunikation', ['79', '66', '73', '75']],
  ['undervisning', 'Undervisning og kurser', ['80']],
  ['mad', 'Fødevarer og kantine', ['15', '55']],
  ['energi', 'Energi og forsyning', ['09', '65', '31']],
  ['udstyr', 'Møbler, tryk, tøj og udstyr', ['39', '18', '37', '22']],
];
const REGIONS = { DK01: 'Hovedstaden', DK02: 'Sjælland', DK03: 'Syddanmark', DK04: 'Midtjylland', DK05: 'Nordjylland' };

const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`;

async function search(query) {
  const out = [];
  for (let page = 1; page <= 20; page++) {
    const res = await fetch(API, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, fields: FIELDS, limit: 100, page }),
    });
    if (!res.ok) throw new Error(`TED svarede ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const data = await res.json();
    out.push(...(data.notices ?? []));
    if (!data.notices?.length || out.length >= data.totalNoticeCount) break;
  }
  return out;
}

const first = v => (Array.isArray(v) ? v[0] : v);
const lang = o => (o && typeof o === 'object' && !Array.isArray(o) ? first(o.dan ?? o.eng ?? Object.values(o)[0]) : first(o));

function title(n) {
  const t = String(lang(n['notice-title']) ?? '');
  const parts = t.split(' – ');
  const clean = parts.length >= 3 ? parts.slice(2).join(' – ') : t;
  return clean.length > 140 ? `${clean.slice(0, 140).replace(/\s+\S*$/, '')} …` : clean;
}

function value(n) {
  if (first(n['estimated-value-cur-lot']) && first(n['estimated-value-cur-lot']) !== 'DKK') return null;
  const v = Number(n['total-value']) || (n['estimated-value-lot'] ?? []).reduce((s, x) => s + Number(x), 0);
  return v > 0 ? Math.round(v) : null;
}

export async function collect(today = new Date()) {
  const since = new Date(today.getTime() - DAYS * 864e5);
  const notices = await search(`buyer-country=DNK AND notice-type=cn-standard AND publication-date>=${ymd(since)}`);
  const todayStr = today.toISOString().slice(0, 10);
  const items = [];
  for (const n of notices) {
    const dates = [...(n['deadline-receipt-request-date-lot'] ?? []), ...(n['deadline-receipt-tender-date-lot'] ?? [])]
      .map(s => String(s).slice(0, 10)).filter(s => s >= todayStr).sort();
    if (!dates.length) continue;
    const cpv = first(n['classification-cpv']) ?? '';
    const group = GROUPS.find(([, , codes]) => codes.includes(cpv.slice(0, 2)))?.[0] ?? 'andet';
    const nuts = String(first(n['place-of-performance-subdiv-lot'] ?? n['place-of-performance-subdiv-proc']) ?? '');
    items.push({
      id: n['publication-number'], t: title(n), b: String(lang(n['buyer-name']) ?? ''),
      d: dates[0], v: value(n), g: group, r: REGIONS[nuts.slice(0, 4)] ?? '',
    });
  }
  items.sort((a, b) => a.d.localeCompare(b.d) || a.id.localeCompare(b.id));
  return {
    hentet: todayStr, kilde: 'TED, Den Europæiske Unions Tidende (ted.europa.eu)', dage: DAYS,
    bekendtgoerelser: notices.length,
    grupper: [...GROUPS.map(([id, navn]) => ({ id, navn })), { id: 'andet', navn: 'Andre brancher' }],
    udbud: items,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const data = await collect();
  if (!data.udbud.length) { console.error('Ingen åbne udbud fundet. Filen er ikke ændret.'); process.exit(1); }
  const counts = Object.fromEntries(data.grupper.map(g => [g.id, data.udbud.filter(u => u.g === g.id).length]));
  console.log(`${data.bekendtgoerelser} bekendtgørelser, ${data.udbud.length} åbne udbud.`, counts);
  if (!process.argv.includes('--dry')) {
    mkdirSync(join(site, 'data'), { recursive: true });
    writeFileSync(join(site, 'data/udbud.json'), JSON.stringify(data));
    console.log('Skrev data/udbud.json');
  }
}
