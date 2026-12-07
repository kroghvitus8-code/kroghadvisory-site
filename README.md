# kroghadvisory.dk

Statisk hjemmeside for Krogh Advisory. Det er ren HTML uden build, cookies og tracking.

- `index.html`: forsiden med artikler
- `privatliv.html`: privatlivspolitik
- `DESIGN.md`: de designprincipper, som ændringer skal bevare
- `og-image.png`: delingsbillede, genskabes med `sh scripts/make-og.sh`
- `fonts/`: Archivo som woff2 (SIL Open Font License, se `fonts/LICENSE-Archivo.txt`)
- `.github/workflows/check.yml`: HTML-validering og linktjek ved hver push

Koden er MIT-licenseret (se `LICENSE`). Tekster, navn og logo tilhører Krogh Advisory. Fonten Archivo
ligger i `fonts/` under SIL Open Font License.
