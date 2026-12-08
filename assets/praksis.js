'use strict';
// "Prøv det selv" (#praksis): udbudsliste, prompts og udkast til AI-politik.
// Alt kører i browseren. Udbud hentes fra data/udbud.json, som GitHub Actions opdaterer hver morgen fra TED.
(() => {
  const root = document.getElementById('praksis');
  if (!root || !root.querySelector('.pv-stage')) return;
  const $ = sel => root.querySelector(sel);
  const $$ = sel => [...root.querySelectorAll(sel)];
  const MONTHS = ['jan.', 'feb.', 'mar.', 'apr.', 'maj', 'jun.', 'jul.', 'aug.', 'sep.', 'okt.', 'nov.', 'dec.'];
  const LONG = ['januar', 'februar', 'marts', 'april', 'maj', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'december'];
  const pad = n => String(n).padStart(2, '0');
  const now = new Date();
  const TODAY = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const parse = iso => new Date(`${iso}T00:00:00`);
  const shortDate = iso => { const d = parse(iso); return `${d.getDate()}. ${MONTHS[d.getMonth()]}`; };
  const longDate = iso => { const d = parse(iso); return `${d.getDate()}. ${LONG[d.getMonth()]} ${d.getFullYear()}`; };
  const daysLeft = iso => Math.round((parse(iso) - parse(TODAY)) / 864e5);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = v => {
    if (!v) return 'Værdi ikke angivet';
    if (v >= 1e6) return `ca. ${(Math.round(v / 1e5) / 10).toLocaleString('da-DK')} mio. kr.`;
    return `ca. ${(Math.round(v / 1e3) * 1e3).toLocaleString('da-DK')} kr.`;
  };
  const joinDa = items => items.length < 2 ? (items[0] || '') : `${items.slice(0, -1).join(', ')} og ${items[items.length - 1]}`;

  /* Skift mellem værktøjer */
  const tabs = $$('[data-tool]');
  const activate = (tab, focus) => {
    const key = tab.dataset.tool;
    tabs.forEach(t => { const on = t === tab; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; });
    $$('[data-intro]').forEach(el => { el.hidden = el.dataset.intro !== key; });
    $$('[data-panel]').forEach(el => { el.hidden = el.dataset.panel !== key; });
    if (focus) tab.focus();
  };
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => activate(tab));
    tab.addEventListener('keydown', e => {
      const keys = { ArrowRight: (i + 1) % tabs.length, ArrowDown: (i + 1) % tabs.length, ArrowLeft: (i - 1 + tabs.length) % tabs.length, ArrowUp: (i - 1 + tabs.length) % tabs.length, Home: 0, End: tabs.length - 1 };
      if (!(e.key in keys)) return;
      e.preventDefault();
      activate(tabs[keys[e.key]], true);
    });
  });

  /* Udbud */
  const list = $('[data-list]');
  const more = $('[data-more]');
  const live = $('[data-live]');
  const branche = $('[data-branche]');
  const state = { branche: '', region: '', q: '', shown: 5 };
  fetch(list.dataset.src || 'data/udbud.json', { cache: 'no-cache' })
    .then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
    .then(data => {
      const all = data.udbud.filter(u => u.d >= TODAY);
      const names = new Map(data.grupper.map(g => [g.id, g.navn]));
      const counts = {};
      all.forEach(u => { counts[u.g] = (counts[u.g] || 0) + 1; });
      branche.innerHTML = '<option value="">Alle brancher</option>' + data.grupper.filter(g => counts[g.id])
        .map(g => `<option value="${esc(g.id)}">${esc(g.navn)} (${counts[g.id]})</option>`).join('');
      const note = $('[data-tool="udbud"] .pv-switch-note');
      if (note) note.textContent = `${all.length} åbne i dag`;
      const render = () => {
        const q = state.q.trim().toLowerCase();
        const hits = all.filter(u => (!state.branche || u.g === state.branche) && (!state.region || u.r === state.region)
          && (!q || `${u.t} ${u.b}`.toLowerCase().includes(q)));
        const dueToday = hits.filter(u => u.d === TODAY).length;
        live.innerHTML = `Hentet ${esc(longDate(data.hentet))} · <strong>${hits.length} ${hits.length === 1 ? 'åbent udbud' : 'åbne udbud'}</strong>`
          + (dueToday ? ` · ${dueToday} ${dueToday === 1 ? 'frist' : 'frister'} i dag` : '');
        if (!hits.length) {
          list.innerHTML = '<li class="pv-empty">Ingen åbne udbud passer på jeres valg. Prøv en bredere søgning.</li>';
          more.hidden = true;
          return;
        }
        list.innerHTML = hits.slice(0, state.shown).map((u, i) => {
          const n = daysLeft(u.d);
          const label = n <= 0 ? 'I dag' : n === 1 ? 'I morgen' : shortDate(u.d);
          const meta = [u.b, names.get(u.g), u.r].filter(Boolean).join(' · ');
          return `<li class="pv-row${i === 0 ? ' pv-first' : ''}"><a href="https://ted.europa.eu/da/notice/-/detail/${encodeURIComponent(u.id)}" rel="noopener">`
            + `<span class="pv-date"><span>${label}</span>${n > 1 ? `<span>om ${n} dage</span>` : ''}</span>`
            + `<span><span class="pv-udbud-title">${esc(u.t)}</span><span class="pv-meta">${esc(meta)}</span></span>`
            + `<span class="pv-value">${esc(money(u.v))}</span></a></li>`;
        }).join('');
        more.hidden = hits.length <= state.shown;
      };
      const reset = key => e => { state[key] = e.target.value; state.shown = 5; render(); };
      branche.addEventListener('change', reset('branche'));
      $('[data-region]').addEventListener('change', reset('region'));
      $('[data-q]').addEventListener('input', reset('q'));
      more.addEventListener('click', () => { state.shown += 5; render(); });
      render();
    })
    .catch(() => {
      live.textContent = 'Udbudslisten kunne ikke hentes lige nu.';
      list.innerHTML = '<li class="pv-empty">Se alle danske udbud på <a href="https://ted.europa.eu/da/">ted.europa.eu</a>.</li>';
    });

  /* Prompts */
  const PROMPTS = {
    referat: { short: 'Mødereferat', title: 'Mødereferat til aktionsliste', checks: ['At alle beslutninger og ansvarlige findes i noterne.', 'At fristerne er rigtige, og at AI ikke har foreslået datoer, som ikke blev aftalt.', 'At navne og roller er korrekte.', 'At der ikke står fortrolige oplysninger i referatet, hvis det skal deles bredere.'], prompt: [
      'Du er assistent for [navn], [rolle] i [virksomhed]. Nedenfor er mine noter fra et møde om [emne] den [dato].', '', 'Noter:', '[indsæt noter]', '',
      'Lav et referat på dansk til deltagerne. Brug kun oplysninger fra noterne. Hvis en beslutning, et ansvar eller en frist er uklar, skriv "skal afklares" i stedet for at gætte.', '',
      'Format:', '1. Mødets formål i to linjer.', '2. Beslutninger som punktopstilling med hvem der besluttede.', '3. Aktionsliste som tabel med kolonnerne Handling, Ansvarlig, Frist og Afhængighed.', '4. Åbne spørgsmål som punktopstilling.', '5. Næste møde med dato og emne, hvis det fremgår.', '',
      'Skriv kort og konkret. Gengiv ikke hele samtalen. Marker med [usikker] de steder, hvor noterne ikke giver et sikkert svar.'] },
    kunde: { short: 'Kundesvar', title: 'Svar på en kundehenvendelse', checks: ['At svaret kun indeholder priser, frister og vilkår, som er aftalt.', 'At tonen passer til kunden og til den konkrete sag.', 'At den interne note ikke kommer med i det afsendte svar.', 'At modtager og emnefelt er rigtige.'], prompt: [
      'Du hjælper [navn], [rolle] i [virksomhed], med at svare en kunde.', '', 'Kundens henvendelse:', '[indsæt mail eller besked]', '', 'Det må svaret bygge på:', '[fakta om sagen, aftaler, priser eller frister]', '',
      'Skriv et svar på dansk i samme tone som vores øvrige korrespondance. Lov ikke mere, end det aftalte dækker. Hvis oplysningerne ikke er nok til at svare sikkert, skriv "skal afklares" og foreslå det spørgsmål, vi skal stille internt.', '',
      'Format:', '1. Emnefelt.', '2. Svar på højst 180 ord: først en kort anerkendelse af henvendelsen, derefter svar og næste skridt.', '3. En intern note med de antagelser, du har brugt, og hvad der mangler.', '',
      'Undlad at opfinde priser, frister eller navne. Marker usikkerhed med [usikker] i stedet for at gætte.'] },
    tilbud: { short: 'Tilbudstjek', title: 'Sammenhold kundens krav med jeres tilbud', checks: ['At hvert svar om opfyldelse er tjekket mod tilbuddets faktiske ordlyd.', 'At ingen krav er sprunget over, og at bilag og forbehold er nævnt.', 'At uklarheder er afklaret med den, der ejer tilbuddet, før det sendes.', 'At citater og sidetal stemmer med dokumentet.'], prompt: [
      'Du gennemgår et udbud for [virksomhed] og skal finde ud af, om vores tilbud opfylder kundens krav.', '', 'Kundens krav:', '[indsæt krav eller uddrag af udbudsmaterialet]', '', 'Vores tilbud:', '[indsæt tilbudstekst eller uddrag]', '',
      'Sammenhold kravene et for et. Brug kun det, der står i de to tekster. Hvis et krav ikke er besvaret, eller hvis ordlyden er tvetydig, skal det fremgå, i stedet for at du antager, at kravet er opfyldt.', '',
      'Format:', '1. Tabel med kolonnerne Krav, Hvor i tilbuddet det besvares, Status (opfyldt, delvist opfyldt, ikke besvaret, uklart).', '2. Korte bemærkninger til de krav, der ikke er opfyldt eller er uklare.', '3. Spørgsmål, vi skal afklare internt, før tilbuddet sendes.', '',
      'Skriv på dansk. Citér korte passager som dokumentation, og marker med [usikker], hvor teksten ikke giver et entydigt svar.'] },
    opsummering: { short: 'Opsummering', title: 'Opsummér et langt dokument med kildehenvisninger', checks: ['At hvert punkt kan findes på den angivne side eller i det angivne afsnit.', 'At hovedpointen svarer til dokumentets egen konklusion.', 'At forbehold og undtagelser ikke er skåret væk.', 'At teksten ikke indeholder antagelser, der ikke står i kilden.'], prompt: [
      'Du opsummerer et dokument for [navn], [rolle] i [virksomhed]. Dokumentet skal bruges til [formål].', '', 'Dokument:', '[indsæt tekst eller uddrag]', '',
      'Opsummeringen skal kunne læses på to minutter og gøre det muligt at slå op i originalen. Skriv på dansk, og henvis til side eller afsnit for hvert hovedpunkt. Hvis dokumentet ikke besvarer et spørgsmål, eller hvis to afsnit siger forskellige ting, skal du skrive det.', '',
      'Format:', '1. Hovedpointe i tre linjer.', '2. Fem til syv punkter med de vigtigste oplysninger. Hvert punkt afsluttes med (side [nummer] eller afsnit [nummer]).', '3. Beslutninger eller frister, som læseren skal forholde sig til.', '4. Spørgsmål, som dokumentet ikke svarer på, eller hvor dokumentet er internt uenigt.', '',
      'Gengiv ikke hele dokumentet, og tilføj ikke viden udefra. Marker med [usikker], hvor kildegrundlaget er tyndt.'] },
  };
  let task = 'referat';
  const taskList = $('[data-tasks]');
  taskList.innerHTML = Object.entries(PROMPTS).map(([k, p]) => `<button class="pv-task" type="button" aria-pressed="${k === task}" data-task="${k}">${esc(p.short)}</button>`).join('');
  const renderPrompt = () => {
    const p = PROMPTS[task];
    $('[data-prompt-title]').textContent = p.title;
    $('[data-prompt-text]').textContent = p.prompt.join('\n');
    $('[data-prompt-checks]').innerHTML = p.checks.map(c => `<li>${esc(c)}</li>`).join('');
    $$('[data-task]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.task === task)));
  };
  taskList.addEventListener('click', e => { const b = e.target.closest('[data-task]'); if (b) { task = b.dataset.task; renderPrompt(); } });
  renderPrompt();

  /* Udkast til AI-politik */
  const TOOLS = ['Microsoft 365 Copilot', 'ChatGPT Business/Enterprise', 'Claude Team', 'Gemini i Google Workspace'];
  const toolsBox = $('[data-tools]');
  toolsBox.insertAdjacentHTML('beforeend', TOOLS.map(t => `<label class="pv-check"><input type="checkbox" value="${esc(t)}"${t === 'Microsoft 365 Copilot' ? ' checked' : ''}><span class="pv-check-box" aria-hidden="true"></span><span>${esc(t)}</span></label>`).join(''));
  const field = name => $(`[data-${name}]`);
  let expanded = false;
  const policy = () => {
    const ts = [...toolsBox.querySelectorAll('input:checked')].map(i => i.value);
    if (field('other').value.trim()) ts.push(field('other').value.trim());
    const s = field('sensitive').value.trim().replace(/\s+/g, ' ') || 'kundekontrakter, lønsedler og personaleoplysninger';
    const o = field('owner').value.trim() || '[navn eller rolle]';
    return {
      company: field('company').value.trim() || '[virksomhedens navn]', owner: o,
      points: [
        ['Formål', ['Vi bruger AI til udvalgte opgaver og kontrollerer resultatet. Den, der bruger resultatet, har ansvaret for det.']],
        ['Godkendte værktøjer', [`${ts.length ? joinDa(ts) : '[godkendte værktøjer]'}. Private og gratis konti må ikke bruges til arbejdsdata.`]],
        ['Data', ['Offentligt: må bruges i alle godkendte værktøjer.', 'Internt: må kun bruges i de godkendte værktøjer med en erhvervsaftale, hvor data ikke bruges til træning.',
          `Fortroligt og personoplysninger: må kun bruges i et godkendt erhvervsværktøj med databehandleraftale og efter aftale med ${o}.`, `Eksempler på fortroligt hos os: ${s}${/[.!?]$/.test(s) ? '' : '.'}`]],
        ['Kontrol', ['Tekst, tal og kode fra AI kontrolleres, før det bruges eksternt. Det gælder også referater, tilbud og materiale til myndigheder.']],
        ['Åbenhed', ['Vi oplyser om brug af AI, når det har betydning for den, der modtager materialet, fx i rapporter og tilbud, og når en kunde spørger.']],
        ['Oplæring', ['Nye medarbejdere gennemgår politikken og får en kort introduktion til de godkendte værktøjer. Oplæringen noteres i et ark med navn, dato og emne.']],
        ['Spørgsmål og opdatering', [`Spørg ${o}. Politikken gennemgås ${field('cadence').value === 'yearly' ? 'hvert år' : 'hvert halve år'}, og når vi tager et nyt værktøj eller en ny type data i brug.`]],
      ],
    };
  };
  const lineHtml = line => { const m = /^([^:]{3,40}): (.*)$/.exec(line); return m && line.startsWith(m[1]) && !line.startsWith('Spørg') && !line.startsWith('Tekst') ? `<strong>${esc(m[1])}:</strong> ${esc(m[2])}` : esc(line); };
  const renderPolicy = () => {
    const p = policy();
    $('[data-policy-title]').textContent = `AI-politik for ${p.company}`;
    $('[data-policy-meta]').innerHTML = `<span>Gældende fra ${esc(longDate(TODAY))}</span><span class="pv-dot" aria-hidden="true">·</span><span>Ejer: ${esc(p.owner)}</span>`;
    $('[data-policy-points]').innerHTML = p.points.slice(0, expanded ? 7 : 4).map(([h, lines]) =>
      `<li><h4>${esc(h)}</h4><div>${lines.length > 1 ? `<ul>${lines.map(l => `<li>${lineHtml(l)}</li>`).join('')}</ul>` : `<p>${esc(lines[0])}</p>`}</div></li>`).join('');
    $('[data-reveal-policy]').hidden = expanded;
  };
  const policyText = () => {
    const p = policy();
    return [`AI-politik for ${p.company}`, `Gældende fra ${longDate(TODAY)}. Ejer: ${p.owner}`, '',
      ...p.points.flatMap(([h, lines], i) => [`${i + 1}. ${h}`, ...lines, ''])].join('\n');
  };
  $$('[data-company],[data-owner],[data-other],[data-sensitive],[data-cadence]').forEach(el => el.addEventListener('input', renderPolicy));
  toolsBox.addEventListener('change', renderPolicy);
  $('[data-reveal-policy]').addEventListener('click', () => { expanded = true; renderPolicy(); });
  renderPolicy();

  /* Kopiér og udskriv */
  const copy = async text => {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) {
      const a = document.createElement('textarea');
      a.value = text; a.setAttribute('readonly', ''); a.style.position = 'fixed'; a.style.opacity = '0';
      document.body.append(a); a.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch (e2) { ok = false; }
      a.remove(); return ok;
    }
  };
  const flash = (node, msg) => { node.textContent = msg; clearTimeout(node.timer); node.timer = setTimeout(() => { node.textContent = ''; }, 3000); };
  $('[data-copy-prompt]').addEventListener('click', async () => flash($('[data-status-prompt]'), await copy(PROMPTS[task].prompt.join('\n')) ? 'Kopieret' : 'Markér teksten og kopiér'));
  $('[data-copy-policy]').addEventListener('click', async () => flash($('[data-status-policy]'), await copy(policyText()) ? 'Kopieret' : 'Markér teksten og kopiér'));
  $('[data-print-policy]').addEventListener('click', () => {
    const p = policy();
    const w = window.open('', '_blank');
    if (!w) { window.print(); return; }
    w.document.write(`<!doctype html><html lang="da"><head><meta charset="utf-8"><title>AI-politik for ${esc(p.company)}</title><style>
      @page{margin:20mm}body{font-family:Archivo,Arial,sans-serif;color:#0d0f12;font-size:10.5pt;line-height:1.55;margin:0}
      h1{font-size:19pt;margin:0 0 2mm;font-weight:600;letter-spacing:-.02em}.meta{color:#626870;font-size:9pt;margin:0 0 6mm}
      section{display:grid;grid-template-columns:42mm 1fr;gap:6mm;border-top:1px solid #cbd0d6;padding:3mm 0;break-inside:avoid}
      h2{font-size:10.5pt;margin:0;font-weight:600}p{margin:0}p+p{margin-top:1.5mm}</style></head><body>
      <h1>AI-politik for ${esc(p.company)}</h1><p class="meta">Gældende fra ${esc(longDate(TODAY))} · Ejer: ${esc(p.owner)}</p>
      ${p.points.map(([h, lines]) => `<section><h2>${esc(h)}</h2><div>${lines.map(l => `<p>${lineHtml(l)}</p>`).join('')}</div></section>`).join('')}
      </body></html>`);
    w.document.close(); w.focus(); w.print();
  });
})();
