// Opretter en ny side med fælles head, header, footer-markører, JSON-LD og sitemap-post.
// Brug: node scripts/new-page.mjs artikel/<slug> "Titel" "Beskrivelse (højst ca. 155 tegn)"
//       node scripts/new-page.mjs <slug> "Titel" "Beskrivelse"      (side direkte under roden)
// Artikler får også en række øverst i artikel/index.html. Kør bagefter: node scripts/build.mjs
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const site = fileURLToPath(new URL('..', import.meta.url));
const [path, title, description] = process.argv.slice(2);
if (!path || !title || !description || !/^(artikel\/)?[a-z0-9-]+$/.test(path)) {
  console.error('Brug: node scripts/new-page.mjs [artikel/]<slug> "Titel" "Beskrivelse"'); process.exit(1);
}
const dir = join(site, path);
if (existsSync(join(dir, 'index.html'))) { console.error(`${path}/index.html findes allerede`); process.exit(1); }
const isArticle = path.startsWith('artikel/');
const root = '../'.repeat(path.split('/').length);
const url = `https://kroghadvisory.dk/${path}/`;
const today = new Date().toISOString().slice(0, 10);
const months = ['januar', 'februar', 'marts', 'april', 'maj', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'december'];
const d = new Date(); const human = `${d.getDate()}. ${months[d.getMonth()]} ${d.getFullYear()}`;
const esc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const org = { '@type': 'ProfessionalService', '@id': 'https://kroghadvisory.dk/#organisation', name: 'Krogh Advisory', url: 'https://kroghadvisory.dk/' };
const ld = { '@context': 'https://schema.org', '@graph': [{ '@type': 'Article', headline: title, description, datePublished: today, inLanguage: 'da',
  image: 'https://kroghadvisory.dk/og-image.png', mainEntityOfPage: url, author: org, publisher: { ...org, logo: 'https://kroghadvisory.dk/logo.png' } }] };

const html = `<!doctype html>
<html lang="da">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="only light">
  <meta name="darkreader-lock">
  <meta name="theme-color" content="#F0F2F4">
  <title>${esc(title)} — Krogh Advisory</title>
  <meta name="description" content="${esc(description)}">
  <link rel="canonical" href="${url}">
  <meta property="og:type" content="article">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${url}">
  <meta property="og:locale" content="da_DK">
  <meta property="og:image" content="https://kroghadvisory.dk/og-image.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${esc(title)}">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="preload" href="${root}fonts/archivo.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="${root}assets/site.css">
  <link rel="stylesheet" href="${root}assets/pages.css">
  <link rel="icon" href="${root}favicon.svg" type="image/svg+xml">
  <script type="application/ld+json">${JSON.stringify(ld)}</script>
</head>
<body id="top">
<a class="skip-link" href="#indhold">Gå til indhold</a>
<header class="site-header article-header wrap"><a href="${root}" class="wordmark" aria-label="Krogh Advisory, forsiden"><span class="brand-mark" aria-hidden="true"></span><span>Krogh Advisory</span></a><a href="${isArticle ? '../' : root}" class="article-back">${isArticle ? 'Indsigter' : 'Forsiden'}</a></header>
<main class="article-page wrap" id="indhold" tabindex="-1">
<div class="article-layout"><article class="article-body"><h1>${esc(title)}</h1><p class="article-deck">${esc(description)}</p>
        <h2>Første afsnit</h2>
        <p>Skriv teksten her.</p>
<div class="article-end"><span>Krogh Advisory · <time datetime="${today}">${human}</time></span><a class="text-link" href="${root}#kontakt">Vend en opgave med os</a></div></article></div></main>
<!-- partial:footer --><!-- /partial:footer -->
<script src="${root}assets/article.js" defer></script>
</body>
</html>
`;
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, 'index.html'), html);

const sitemapFile = join(site, 'sitemap.xml');
const sitemap = readFileSync(sitemapFile, 'utf8');
if (!sitemap.includes(`<loc>${url}</loc>`)) writeFileSync(sitemapFile, sitemap.replace('</urlset>', `  <url><loc>${url}</loc><lastmod>${today}</lastmod></url>\n</urlset>`));

if (isArticle) {
  const indexFile = join(site, 'artikel/index.html');
  const index = readFileSync(indexFile, 'utf8');
  const row = `<a class="article-row" href="${path.slice(8)}/"><h3>${esc(title)}</h3></a>`;
  writeFileSync(indexFile, index.replace('<div class="article-index">', `<div class="article-index">${row}`));
}
console.log(`Oprettet ${path}/index.html og tilføjet til sitemap${isArticle ? ' og artikeloversigten' : ''}.`);
console.log('Næste: node scripts/build.mjs, skriv teksten, lav evt. OG-billede med scripts/make-og.sh.');
