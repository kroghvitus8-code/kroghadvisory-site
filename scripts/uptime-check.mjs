// Dagligt drifts-tjek af den offentlige side: svar, omdirigeringer, TLS og DNS.
// Brug: node scripts/uptime-check.mjs
//       FORVENTEDE_A=203.0.113.1 node scripts/uptime-check.mjs   (fejlvej)
// Fejler med exit 1, hvis et enkelt tjek ikke er som forventet.
import { connect } from 'node:tls';
import { resolve4, resolveCaa } from 'node:dns/promises';

const HOST = 'kroghadvisory.dk';
const ORIGIN = `https://${HOST}`;
const TIMEOUT_MS = 15000;
const MIN_TLS_DAYS = 21;

// GitHub Pages' fire udgivelsesadresser. Kan overskrives for at afprøve fejlvejen.
const EXPECTED_A = (process.env.FORVENTEDE_A
  ?? '185.199.108.153,185.199.109.153,185.199.110.153,185.199.111.153')
  .split(',').map(s => s.trim()).filter(Boolean).sort();

let failures = 0;

function report(ok, label, detail = '') {
  console.log(`${ok ? 'ok  ' : 'FEJL'} ${label}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures++;
}

async function request(url, method = 'GET') {
  return fetch(url, {
    method,
    redirect: 'manual',
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { 'user-agent': 'kroghadvisory-drift/1.0' },
  });
}

async function checkPage(path, expected) {
  const url = `${ORIGIN}${path}`;
  try {
    const res = await request(url);
    report(res.status === expected, `${path} svarer ${expected}`,
      `fik ${res.status}`);
  } catch (error) {
    report(false, `${path} svarer ${expected}`, `netværksfejl: ${error.message}`);
  }
}

async function checkRedirect(url, target) {
  try {
    const res = await request(url);
    const location = res.headers.get('location') ?? '';
    const pointsAt = location && new URL(location, url).href === target;
    report(res.status === 301 && pointsAt, `${url} → ${target}`,
      `fik ${res.status}${location ? ` ${location}` : ''}`);
  } catch (error) {
    report(false, `${url} → ${target}`, `netværksfejl: ${error.message}`);
  }
}

function certificate() {
  return new Promise((resolve, reject) => {
    const socket = connect({ host: HOST, port: 443, servername: HOST });
    socket.setTimeout(TIMEOUT_MS, () => socket.destroy(new Error('tidsudløb')));
    socket.once('secureConnect', () => {
      const cert = socket.getPeerCertificate();
      socket.end();
      resolve(cert);
    });
    socket.once('error', reject);
  });
}

async function checkTls() {
  try {
    const cert = await certificate();
    const expires = new Date(cert.valid_to);
    const days = (expires.getTime() - Date.now()) / 86400000;
    report(Number.isFinite(days) && days > MIN_TLS_DAYS,
      `TLS udløber om mere end ${MIN_TLS_DAYS} dage`,
      `${expires.toISOString().slice(0, 10)} (${Math.floor(days)} dage)`);
  } catch (error) {
    report(false, `TLS udløber om mere end ${MIN_TLS_DAYS} dage`,
      `kunne ikke hente certifikat: ${error.message}`);
  }
}

async function checkDns() {
  try {
    const found = (await resolve4(HOST)).sort();
    const missing = EXPECTED_A.filter(ip => !found.includes(ip));
    const extra = found.filter(ip => !EXPECTED_A.includes(ip));
    const detail = found.join(', ')
      + (missing.length ? ` — mangler ${missing.join(', ')}` : '')
      + (extra.length ? ` — uventet ${extra.join(', ')}` : '');
    report(missing.length === 0 && extra.length === 0 && found.length > 0,
      `A-poster er GitHub Pages' adresser`, detail);
  } catch (error) {
    report(false, `A-poster er GitHub Pages' adresser`, `DNS-fejl: ${error.message}`);
  }
}

async function checkCaa() {
  try {
    const records = await resolveCaa(HOST);
    const issuers = records.filter(r => r.issue).map(r => r.issue.toLowerCase());
    report(issuers.includes('letsencrypt.org'),
      'CAA tillader letsencrypt.org',
      issuers.length ? issuers.join(', ') : 'ingen issue-poster');
  } catch (error) {
    report(false, 'CAA tillader letsencrypt.org', `DNS-fejl: ${error.message}`);
  }
}

console.log(`Driftstjek af ${HOST}`);

await checkPage('/', 200);
await checkPage('/artikel/', 200);
await checkPage('/privatliv.html', 200);
await checkPage('/findes-ikke', 404);

await checkRedirect(`http://${HOST}/`, `${ORIGIN}/`);
await checkRedirect(`https://www.${HOST}/`, `${ORIGIN}/`);
await checkRedirect('http://kroghadvisory.com/', `${ORIGIN}/`);

await checkTls();
await checkDns();
await checkCaa();

if (failures) {
  console.error(`\n${failures} tjek fejlede.`);
  process.exit(1);
}
console.log('\nAlle tjek er ok.');
