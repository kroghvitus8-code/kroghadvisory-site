---
version: alpha
name: Krogh Advisory
description: Nøgtern, teknisk tegning. Lys papirflade, blæk, én blå accent og Archivo i fire faste snit.
colors:
  primary: "#0040FF"
  paper: "#F0F2F4"
  ink: "#0D0F12"
  blue: "#0040FF"
  muted: "#626870"
  line: "#CBD0D6"
typography:
  display:
    fontFamily: Archivo
    fontSize: 100px
    fontWeight: 780
    lineHeight: 0.78
    letterSpacing: -0.012em
    fontVariation: "'wdth' 62, 'wght' 780"
  heading-lg:
    fontFamily: Archivo
    fontSize: 68px
    fontWeight: 530
    lineHeight: 1.02
    letterSpacing: -0.02em
    fontVariation: "'wdth' 82, 'wght' 530"
  heading-md:
    fontFamily: Archivo
    fontSize: 46px
    fontWeight: 530
    lineHeight: 1.02
    letterSpacing: -0.02em
    fontVariation: "'wdth' 82, 'wght' 530"
  medium:
    fontFamily: Archivo
    fontSize: 19px
    fontWeight: 620
    lineHeight: 1.5
    letterSpacing: -0.005em
    fontVariation: "'wdth' 94, 'wght' 620"
  lede:
    fontFamily: Archivo
    fontSize: 26px
    fontWeight: 400
    lineHeight: 1.42
    letterSpacing: -0.005em
    fontVariation: "'wdth' 100, 'wght' 400"
  body:
    fontFamily: Archivo
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.75
    fontVariation: "'wdth' 100, 'wght' 400"
  label:
    fontFamily: Archivo
    fontSize: 11px
    fontWeight: 400
    lineHeight: 1.4
    letterSpacing: 0.065em
    fontVariation: "'wdth' 100, 'wght' 400"
rounded:
  none: 0px
spacing:
  gutter-sm: 19px
  gutter-md: 24px
  gutter-lg: 64px
  grid: 120px
  hairline: 1px
components:
  text-link:
    textColor: "{colors.blue}"
    typography: "{typography.body}"
  body-link:
    textColor: "{colors.ink}"
  label:
    textColor: "{colors.muted}"
    typography: "{typography.label}"
  hairline:
    backgroundColor: "{colors.line}"
  button:
    textColor: "{colors.primary}"
  page:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
---

# Designprincipper for kroghadvisory.dk

Looket er fastlagt i brandpakken (`docs/brand/`). Forbedringer skal bevare det.
Tokens ovenfor er de normative værdier; teksten forklarer, hvordan de bruges.

## Overview

En nøgtern, teknisk tegning: lys papirflade, hårlinjer, et konstruktionsgitter og
plus-symbolet som mærke. Ingen skygger, ingen runde hjørner, ingen gradienter.
Siden har kun en lys version, og tvungen mørk tilstand er slået fra.

## Colors

- **Papir (#F0F2F4):** baggrund overalt.
- **Blæk (#0D0F12):** al brødtekst og alle overskrifter.
- **Blå (#0040FF, primary):** den eneste accent. Bruges til handlinger (tekstlinks, knapper),
  fokus og hover, ikke til pynt eller brødtekst.
- **Dæmpet (#626870):** kun metadata, etiketter og datoer. Aldrig brødtekst.
- **Linje (#CBD0D6):** hårlinjer og gitter. Aldrig tekst.

## Typography

Én font, Archivo (variabel, OFL), i præcis fire snit. Brug ikke andre kombinationer
af bredde og vægt.

| Snit | wdth / wght | Bruges til |
|---|---|---|
| Display | 62 / 780 | Kun hero-titlen på forsiden (skaleres af JS til bredden). |
| Heading | 82 / 530 | h1–h3, sektionsoverskrifter, FAQ-spørgsmål. |
| Medium | 94 / 620 | h4, logo, `strong`. |
| Text | 100 / 400 | Brødtekst, ingress, etiketter, datoer. |

Små etiketter står i versaler med spærring som på en tegning. Det er bevidst, og
design-lint-regler mod "eyebrows" og spærrede versaler gælder ikke. Overskrifter
balanceres (`text-wrap: balance`), og brødtekst holdes under ca. 62 tegn pr. linje.

## Layout

Konstruktionsgitter på 120 px med hårlinjer på 1 px. Forsidens sektioner deler en
venstrespalte på 41,667 % og en højrespalte på 58,333 %. Sidemargin (`--gutter`)
er 19–24 px på mobil og op til 64 px på store skærme. Touch-mål er mindst 44 px på
mobil.

## Tone

Nøgtern og konkret. Skriv ingen procenter, kundenavne eller løfter om resultater.
Eksempler markeres som illustrative.

## Teknik

Statisk HTML uden cookies og tracking. Kun open source-værktøjer.

## Regler for agenter

- **Ret den regel, der styrer.** Find den vindende regel (Chrome DevTools MCP
  `get_css_styles`, eller DevTools) og ret den. Læg aldrig en ny "runde" eller blok
  nederst, der overskriver ældre regler.
- **Ét sted pr. ting.** Hver selektor findes én gang pr. lag og kontekst. Grundregler
  står først; derefter én `@media`-blok pr. brudpunkt nederst i laget (bredest først:
  1100, 760, 600, 520, 380), så reduceret bevægelse, tvungne farver og print. Læg nye
  mobilregler i den eksisterende blok. `npm run lint:css` skal være uden dubletter.
- **Ingen `!important`.** CSS'en er i to lag: `@layer base` og `@layer overrides`.
  Brug specificitet i `base`; `overrides` er kun til det, der skal slå alt andet.
  Eneste undtagelse er print-reglen for hero-titlen, der skal slå JS' inline-størrelse.
- **Kun tokens.** Brug farverne og de fire snit ovenfor. Ingen nye farver eller snit.
- **Nye sider oprettes med** `node scripts/new-page.mjs` (head, JSON-LD, footer,
  sitemap og artikeloversigt følger med).
- **Tekst og budskab ændres kun efter aftale** med Vitus eller Marius.

## Tjek før udgivelse

Kør i `tests/site/` (uden for det udgivne site):

- `npm test`: skærmbilleder af alle sider (Chrome og Safari, 390 og 1440 px),
  axe, konsolfejl og vandret scroll. Efter en tilsigtet ændring: `npm run update`,
  og se diffen igennem.
- `npm run lint:css`: Stylelint.

I `site/`: `node scripts/build.mjs --check` (footer og sitemap) og
`node scripts/slop-check.mjs`. `scripts/publish-site.sh` kører de to sidste igen på
det committede indhold, før den udgiver. CI kører HTML-validering og linktjek.
