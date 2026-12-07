# kroghadvisory.dk

Statisk hjemmeside for Krogh Advisory. Det er ren HTML uden cookies og tracking.

- `index.html`: forsiden
- `artikel/<slug>/index.html`: artikler med eget delingsbillede
- `assets/site.css` og `assets/article.js`: fælles stil og script til artikelsider
- `privatliv.html`: privatlivspolitik
- `partials/footer.html`: fælles footer. Ret den her, og kør `node scripts/build.mjs`. CI fejler, hvis en side ikke er opdateret
- `DESIGN.md`: de designprincipper, som ændringer skal bevare
- `og-image.png`: delingsbillede, genskabes med `sh scripts/make-og.sh` (artikler: `sh scripts/make-og.sh artikel/<slug>/og-image.png "Titel" "Undertekst" "Indsigter / Emne"`)
- `fonts/`: Archivo som woff2 (SIL Open Font License, se `fonts/LICENSE-Archivo.txt`)
- `.github/workflows/check.yml`: HTML-validering og linktjek ved hver push

Koden er MIT-licenseret (se `LICENSE`). Tekster, navn og logo tilhører Krogh Advisory. Fonten Archivo
ligger i `fonts/` under SIL Open Font License.
