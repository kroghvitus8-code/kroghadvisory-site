// Tjekker og:image på hver side i sitemap.xml: svarer 200, er PNG på 1200×630
// og vejer under 300 KB. Bredde og højde læses direkte fra PNG-headeren.
// Brug: node scripts/og-check.mjs
// Fejler med exit 1, hvis et billede ikke er som forventet.
const SITEMAP = 'https://kroghadvisory.dk/sitemap.xml';
const WIDTH = 1200;
const HEIGHT = 630;
const MAX_BYTES = 300 * 1024;
const TIMEOUT_MS = 15000;

let failures = 0;

function report(ok, page, detail) {
  console.log(`${ok ? 'ok  ' : 'FEJL'} ${page} — ${detail}`);
  if (!ok) failures++;
}

function attributes(tag) {
  const map = {};
  for (const m of tag.matchAll(/([\w:-]+)\s*=\s*"([^"]*)"/g)) map[m[1].toLowerCase()] = m[2];
  return map;
}

function ogImage(html) {
  for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
    const attrs = attributes(m[0]);
    if ((attrs.property ?? '').toLowerCase() === 'og:image' && attrs.content) return attrs.content;
  }
  return null;
}

// PNG: 8 byte signatur, 4 byte længde, "IHDR", derefter bredde og højde som
// 32-bit heltal. Returnerer null, hvis headeren ikke er en PNG.
function pngSize(bytes) {
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length < 24 || signature.some((b, i) => bytes[i] !== b)) return null;
  if (String.fromCharCode(...bytes.subarray(12, 16)) !== 'IHDR') return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

async function get(url, asBytes = false) {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { 'user-agent': 'kroghadvisory-drift/1.0' },
  });
  if (!res.ok) return { res, body: null };
  const body = asBytes ? new Uint8Array(await res.arrayBuffer()) : await res.text();
  return { res, body };
}

async function checkPage(pageUrl) {
  let imageUrl = '';
  try {
    const { res, body } = await get(pageUrl);
    if (!res.ok) return report(false, pageUrl, `siden svarer ${res.status}`);

    const src = ogImage(body);
    if (!src) return report(false, pageUrl, 'mangler og:image');
    imageUrl = new URL(src, pageUrl).href;

    const image = await get(imageUrl, true);
    if (!image.res.ok) return report(false, pageUrl, `${imageUrl} svarer ${image.res.status}`);
    if (image.res.headers.get('content-type')?.split(';')[0].trim() !== 'image/png') {
      return report(false, pageUrl, `${imageUrl} er ikke PNG`);
    }

    const size = pngSize(image.body);
    if (!size) return report(false, pageUrl, `${imageUrl} har ingen gyldig PNG-header`);
    if (size.width !== WIDTH || size.height !== HEIGHT) {
      return report(false, pageUrl, `${imageUrl} er ${size.width}×${size.height}, ikke ${WIDTH}×${HEIGHT}`);
    }

    const kb = image.body.length / 1024;
    const underLimit = image.body.length < MAX_BYTES;
    report(underLimit, pageUrl,
      `${imageUrl} ${size.width}×${size.height}, ${kb.toFixed(1)} KB${underLimit ? '' : ', over 300 KB'}`);
  } catch (error) {
    report(false, pageUrl, `${imageUrl ? `${imageUrl}: ` : ''}${error.message}`);
  }
}

console.log(`OG-tjek af sider i ${SITEMAP}`);

let pages = [];
try {
  const { res, body } = await get(SITEMAP);
  if (!res.ok) throw new Error(`sitemap svarer ${res.status}`);
  pages = [...body.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map(m => m[1]);
  if (!pages.length) throw new Error('sitemap har ingen <loc>');
} catch (error) {
  report(false, SITEMAP, error.message);
  process.exit(1);
}

for (const pageUrl of pages) await checkPage(pageUrl);

if (failures) {
  console.error(`\n${failures} af ${pages.length} sider fejlede.`);
  process.exit(1);
}
console.log(`\nAlle ${pages.length} sider har et gyldigt OG-billede.`);
