(function () {
  'use strict';

  var POLICY_KEY = 'ka-tool-politik-v1';
  var PROMPT_KEY = 'ka-tool-prompt-v1';
  var statusTimers = new WeakMap();

  var MONTHS = ['januar', 'februar', 'marts', 'april', 'maj', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'december'];
  var now = new Date();
  var today = now.getDate() + '. ' + MONTHS[now.getMonth()] + ' ' + now.getFullYear();

  var TASK_ORDER = ['referat', 'kunde', 'tilbud', 'opsummering'];

  var PROMPTS = {
    referat: {
      index: '01',
      title: 'Mødereferat til aktionsliste',
      prompt: [
        'Du er assistent for [navn], [rolle] i [virksomhed]. Nedenfor er mine noter fra et møde om [emne] den [dato].',
        '',
        'Noter:',
        '[indsæt noter]',
        '',
        'Lav et referat på dansk til deltagerne. Brug kun oplysninger fra noterne. Hvis en beslutning, et ansvar eller en frist er uklar, skriv "skal afklares" i stedet for at gætte.',
        '',
        'Format:',
        '1. Mødets formål i to linjer.',
        '2. Beslutninger som punktopstilling med hvem der besluttede.',
        '3. Aktionsliste som tabel med kolonnerne Handling, Ansvarlig, Frist og Afhængighed.',
        '4. Åbne spørgsmål som punktopstilling.',
        '5. Næste møde med dato og emne, hvis det fremgår.',
        '',
        'Skriv kort og konkret. Gengiv ikke hele samtalen. Marker med [usikker] de steder, hvor noterne ikke giver et sikkert svar.'
      ].join('\n'),
      checks: [
        'At alle beslutninger og ansvarlige findes i noterne.',
        'At fristerne er rigtige, og at AI ikke har foreslået datoer, som ikke blev aftalt.',
        'At navne og roller er korrekte.',
        'At der ikke står fortrolige oplysninger i referatet, hvis det skal deles bredere.'
      ]
    },
    kunde: {
      index: '02',
      title: 'Svar på en kundehenvendelse',
      prompt: [
        'Du hjælper [navn], [rolle] i [virksomhed], med at svare en kunde.',
        '',
        'Kundens henvendelse:',
        '[indsæt mail eller besked]',
        '',
        'Det må svaret bygge på:',
        '[fakta om sagen, aftaler, priser eller frister]',
        '',
        'Skriv et svar på dansk i samme tone som vores øvrige korrespondance. Lov ikke mere, end det aftalte dækker. Hvis oplysningerne ikke er nok til at svare sikkert, skriv "skal afklares" og foreslå det spørgsmål, vi skal stille internt.',
        'Format:',
        '1. Emnefelt.',
        '2. Svar på højst 180 ord: først en kort anerkendelse af henvendelsen, derefter svar og næste skridt.',
        '3. En intern note med de antagelser, du har brugt, og hvad der mangler.',
        '',
        'Undlad at opfinde priser, frister eller navne. Marker usikkerhed med [usikker] i stedet for at gætte.'
      ].join('\n'),
      checks: [
        'At svaret kun indeholder priser, frister og vilkår, som er aftalt.',
        'At tonen passer til kunden og til den konkrete sag.',
        'At den interne note ikke kommer med i det afsendte svar.',
        'At modtager og emnefelt er rigtige.'
      ]
    },
    tilbud: {
      index: '03',
      title: 'Sammenhold kundens krav med jeres tilbud',
      prompt: [
        'Du gennemgår et udbud for [virksomhed] og skal finde ud af, om vores tilbud opfylder kundens krav.',
        '',
        'Kundens krav:',
        '[indsæt krav eller uddrag af udbudsmaterialet]',
        '',
        'Vores tilbud:',
        '[indsæt tilbudstekst eller uddrag]',
        '',
        'Sammenhold kravene et for et. Brug kun det, der står i de to tekster. Hvis et krav ikke er besvaret, eller hvis ordlyden er tvetydig, skal det fremgå, i stedet for at du antager, at kravet er opfyldt.',
        'Format:',
        '1. Tabel med kolonnerne Krav, Hvor i tilbuddet det besvares, Status (opfyldt, delvist opfyldt, ikke besvaret, uklart).',
        '2. Korte bemærkninger til de krav, der ikke er opfyldt eller er uklare.',
        '3. Spørgsmål, vi skal afklare internt, før tilbuddet sendes.',
        '',
        'Skriv på dansk. Citér korte passager som dokumentation, og marker med [usikker], hvor teksten ikke giver et entydigt svar.'
      ].join('\n'),
      checks: [
        'At hvert svar om opfyldelse er tjekket mod tilbuddets faktiske ordlyd.',
        'At ingen krav er sprunget over, og at bilag og forbehold er nævnt.',
        'At uklarheder er afklaret med den, der ejer tilbuddet, før det sendes.',
        'At citater og sidetal stemmer med dokumentet.'
      ]
    },
    opsummering: {
      index: '04',
      title: 'Opsummér et langt dokument med kildehenvisninger',
      prompt: [
        'Du opsummerer et dokument for [navn], [rolle] i [virksomhed]. Dokumentet skal bruges til [formål].',
        '',
        'Dokument:',
        '[indsæt tekst eller uddrag]',
        '',
        'Opsummeringen skal kunne læses på to minutter og gøre det muligt at slå op i originalen. Skriv på dansk, og henvis til side eller afsnit for hvert hovedpunkt. Hvis dokumentet ikke besvarer et spørgsmål, eller hvis to afsnit siger forskellige ting, skal du skrive det.',
        '',
        'Format:',
        '1. Hovedpointe i tre linjer.',
        '2. Fem til syv punkter med de vigtigste oplysninger. Hvert punkt afsluttes med (side [nummer] eller afsnit [nummer]).',
        '3. Beslutninger eller frister, som læseren skal forholde sig til.',
        '4. Spørgsmål, som dokumentet ikke svarer på, eller hvor dokumentet er internt uenigt.',
        '',
        'Gengiv ikke hele dokumentet, og tilføj ikke viden udefra. Marker med [usikker], hvor kildegrundlaget er tyndt.'
      ].join('\n'),
      checks: [
        'At hvert punkt kan findes på den angivne side eller i det angivne afsnit.',
        'At hovedpointen svarer til dokumentets egen konklusion.',
        'At forbehold og undtagelser ikke er skåret væk.',
        'At teksten ikke indeholder antagelser, der ikke står i kilden.'
      ]
    }
  };

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (character) {
      if (character === '&') return '&amp;';
      if (character === '<') return '&lt;';
      if (character === '>') return '&gt;';
      if (character === '"') return '&quot;';
      return '&#39;';
    });
  }

  function readStore(key) {
    try {
      var raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (error) {
      return null;
    }
  }

  function writeStore(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      /* Lagring kan være slået fra. Værktøjet virker stadig. */
    }
  }

  function setStatus(node, message) {
    var previous = statusTimers.get(node);
    if (previous) window.clearTimeout(previous);
    node.textContent = message;
    if (!message) return;
    statusTimers.set(node, window.setTimeout(function () {
      node.textContent = '';
    }, 4000));
  }

  function legacyCopy(text) {
    return new Promise(function (resolve, reject) {
      var area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.top = '0';
      area.style.left = '-9999px';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      area.setSelectionRange(0, area.value.length);
      var copied = false;
      try {
        copied = document.execCommand('copy');
      } catch (error) {
        copied = false;
      }
      document.body.removeChild(area);
      if (copied) resolve();
      else reject(new Error('Kopiering mislykkedes'));
    });
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        return navigator.clipboard.writeText(text).catch(function () {
          return legacyCopy(text);
        });
      } catch (error) {
        return legacyCopy(text);
      }
    }
    return legacyCopy(text);
  }

  function joinDanish(items) {
    if (items.length === 1) return items[0];
    if (items.length === 2) return items[0] + ' og ' + items[1];
    return items.slice(0, -1).join(', ') + ' og ' + items[items.length - 1];
  }

  function buildPolicy(data) {
    var company = data.company || '[virksomhedens navn]';
    var owner = data.owner || '[navn eller rolle]';
    var tools = data.tools.slice();
    if (data.other) tools.push(data.other);
    var toolText = tools.length ? joinDanish(tools) : '[godkendte værktøjer og abonnementer]';
    var sensitive = data.sensitive ? data.sensitive.replace(/\s+/g, ' ') : 'fx kundekontrakter, lønsedler og udbudsmateriale';
    if (!/[.!?]$/.test(sensitive)) sensitive += '.';
    var cadence = data.cadence === 'yearly' ? 'hvert år' : 'hvert halve år';

    return {
      title: 'AI-politik for ' + company,
      meta: ['Gældende fra ' + today, 'Ejer: ' + owner],
      points: [
        {
          title: 'Formål',
          paragraphs: ['Vi bruger AI til udvalgte opgaver og kontrollerer resultatet. Den, der bruger resultatet, har ansvaret for det.']
        },
        {
          title: 'Godkendte værktøjer',
          paragraphs: [toolText + '. Private og gratis konti må ikke bruges til arbejdsdata.']
        },
        {
          title: 'Data',
          levels: [
            { label: 'Offentligt', text: 'må bruges i alle godkendte værktøjer.' },
            { label: 'Internt', text: 'må kun bruges i de godkendte værktøjer med en erhvervsaftale, hvor data ikke bruges til træning.' },
            { label: 'Fortroligt og personoplysninger', text: 'må kun bruges i et godkendt erhvervsværktøj med databehandleraftale og efter aftale med ' + owner + '.' },
            { label: 'Eksempler på fortroligt hos os', text: sensitive }
          ]
        },
        {
          title: 'Kontrol',
          paragraphs: ['Tekst, tal og kode fra AI kontrolleres, før det bruges eksternt. Det gælder også referater, tilbud og materiale til myndigheder.']
        },
        {
          title: 'Åbenhed',
          paragraphs: ['Vi oplyser om brug af AI, når det har betydning for den, der modtager materialet, fx i rapporter og tilbud, og når en kunde spørger.']
        },
        {
          title: 'Oplæring',
          paragraphs: ['Nye medarbejdere gennemgår politikken og får en kort introduktion til de godkendte værktøjer. Oplæringen noteres i et ark med navn, dato og emne.']
        },
        {
          title: 'Spørgsmål og opdatering',
          paragraphs: ['Spørg ' + owner + '. Politikken gennemgås ' + cadence + ', og når vi tager et nyt værktøj eller en ny type data i brug.']
        }
      ]
    };
  }

  function renderPolicyHtml(documentData) {
    var meta = documentData.meta.map(function (item) {
      return '<span>' + escapeHtml(item) + '</span>';
    }).join('<span class="tool-doc-dot" aria-hidden="true">·</span>');

    var points = documentData.points.map(function (point, index) {
      var body = '';
      if (point.paragraphs) {
        body += point.paragraphs.map(function (paragraph) {
          return '<p>' + escapeHtml(paragraph) + '</p>';
        }).join('');
      }
      if (point.levels) {
        body += '<ul class="tool-levels">' + point.levels.map(function (level) {
          return '<li><strong>' + escapeHtml(level.label) + ':</strong> ' + escapeHtml(level.text) + '</li>';
        }).join('') + '</ul>';
      }
      return '<li>' +
        '<span class="tool-policy-num" aria-hidden="true">' + (index + 1) + '</span>' +
        '<div class="tool-policy-body">' +
          '<h5>' + escapeHtml(point.title) + '</h5>' +
          body +
        '</div>' +
      '</li>';
    }).join('');

    return '<div class="tool-doc">' +
      '<h4 class="tool-doc-title">' + escapeHtml(documentData.title) + '</h4>' +
      '<p class="tool-doc-meta">' + meta + '</p>' +
      '<ol class="tool-policy">' + points + '</ol>' +
    '</div>';
  }

  function renderPolicyText(documentData) {
    var lines = [documentData.title, documentData.meta.join(' · '), ''];
    documentData.points.forEach(function (point, index) {
      lines.push((index + 1) + '. ' + point.title);
      if (point.paragraphs) lines.push(point.paragraphs.join('\n'));
      if (point.levels) {
        lines.push(point.levels.map(function (level) {
          return level.label + ': ' + level.text;
        }).join('\n'));
      }
      lines.push('');
    });
    return lines.join('\n').trim() + '\n';
  }

  function buildPrintHtml(documentData) {
    var points = documentData.points.map(function (point, index) {
      var body = '';
      if (point.paragraphs) {
        body += point.paragraphs.map(function (paragraph) {
          return '<p>' + escapeHtml(paragraph) + '</p>';
        }).join('');
      }
      if (point.levels) {
        body += '<ul class="levels">' + point.levels.map(function (level) {
          return '<li><strong>' + escapeHtml(level.label) + ':</strong> ' + escapeHtml(level.text) + '</li>';
        }).join('') + '</ul>';
      }
      return '<section class="point"><span class="num">' + (index + 1) + '.</span><div><h2>' + escapeHtml(point.title) + '</h2>' + body + '</div></section>';
    }).join('');

    return '<!doctype html><html lang="da"><head><meta charset="utf-8"><title>' + escapeHtml(documentData.title) + '</title><style>' +
      '@page{margin:20mm 20mm 22mm}' +
      'body{font-family:Archivo,Arial,Helvetica,sans-serif;color:#0d0f12;margin:0;font-size:10.5pt;line-height:1.55}' +
      'h1{font-size:19pt;line-height:1.15;letter-spacing:-0.03em;margin:0 0 3mm;font-weight:600}' +
      '.meta{font-size:8pt;text-transform:uppercase;letter-spacing:0.07em;color:#626870;margin:0 0 7mm}' +
      '.point{display:grid;grid-template-columns:8mm 1fr;gap:0;border-top:1px solid #c9cdd3;padding:3mm 0;break-inside:avoid}' +
      '.num{font-size:8pt;color:#0040ff;padding-top:1mm}' +
      'h2{font-size:10.5pt;margin:0 0 1.2mm;font-weight:600}' +
      'p{margin:0}p+p{margin-top:1.5mm}' +
      '.levels{margin:0;padding:0;list-style:none}' +
      '.levels li{margin-top:1.2mm}.levels li:first-child{margin-top:0}' +
      'strong{font-weight:600}' +
      '</style></head><body><h1>' + escapeHtml(documentData.title) + '</h1><p class="meta">' +
      documentData.meta.map(escapeHtml).join(' · ') + '</p>' + points + '</body></html>';
  }

  function printDocument(documentData) {
    var printWindow = null;
    try {
      printWindow = window.open('', '_blank', 'width=900,height=1200');
    } catch (error) {
      printWindow = null;
    }
    if (!printWindow) {
      window.print();
      return;
    }
    printWindow.document.open();
    printWindow.document.write(buildPrintHtml(documentData));
    printWindow.document.close();
    printWindow.focus();
    window.setTimeout(function () {
      try {
        printWindow.print();
      } catch (error) {
        /* Printdialogen kan være blokeret. Siden står stadig åben. */
      }
    }, 150);
    printWindow.onafterprint = function () {
      printWindow.close();
    };
  }

  function checkboxMarkup(value) {
    return '<label class="tool-check">' +
      '<input type="checkbox" name="tool-politik-tools" value="' + escapeHtml(value) + '">' +
      '<span class="tool-check-box" aria-hidden="true"></span>' +
      '<span class="tool-check-text">' + escapeHtml(value) + '</span>' +
    '</label>';
  }

  function initPolicy() {
    var root = document.getElementById('tool-politik');
    if (!root || root.getAttribute('data-tool-ready') === 'true') return;
    root.setAttribute('data-tool-ready', 'true');

    root.innerHTML =
      '<div class="tool-head">' +
        '<p class="tool-kicker"><span class="tool-kicker-index">01</span> Politik</p>' +
        '<h3 class="tool-title" id="tool-politik-title">Udkast til jeres AI-politik</h3>' +
        '<p class="tool-lede">Beskriv jeres værktøjer og de data, I arbejder med. Udkastet følger med, mens I skriver, og kan kopieres eller printes.</p>' +
      '</div>' +
      '<div class="tool-layout">' +
        '<div class="tool-form">' +
          '<div class="tool-field">' +
            '<label for="tool-politik-company">Virksomhedens navn</label>' +
            '<input class="tool-input" id="tool-politik-company" name="company" type="text" autocomplete="organization" placeholder="Fx Nordhavn Arkitekter">' +
          '</div>' +
          '<div class="tool-field">' +
            '<label for="tool-politik-owner">Ejer af politikken (navn eller rolle)</label>' +
            '<input class="tool-input" id="tool-politik-owner" name="owner" type="text" autocomplete="name" placeholder="Fx Mette Holm, direktør">' +
          '</div>' +
          '<fieldset class="tool-fieldset">' +
            '<legend>Godkendte værktøjer</legend>' +
            '<p class="tool-hint">Sæt kryds ved de abonnementer, medarbejderne må bruge.</p>' +
            '<div class="tool-checks">' +
              checkboxMarkup('Microsoft 365 Copilot') +
              checkboxMarkup('ChatGPT Business/Enterprise') +
              checkboxMarkup('Claude Team') +
              checkboxMarkup('Gemini i Google Workspace') +
            '</div>' +
            '<div class="tool-field tool-field-other">' +
              '<label for="tool-politik-other">Andet værktøj</label>' +
              '<input class="tool-input" id="tool-politik-other" name="other" type="text" placeholder="Fx Mistral Le Chat Enterprise">' +
            '</div>' +
          '</fieldset>' +
          '<div class="tool-field">' +
            '<label for="tool-politik-sensitive">Eksempler på fortrolige data hos jer</label>' +
            '<textarea class="tool-textarea" id="tool-politik-sensitive" name="sensitive" rows="3" placeholder="Fx kundekontrakter, lønsedler og udbudsmateriale"></textarea>' +
          '</div>' +
          '<fieldset class="tool-fieldset">' +
            '<legend>Politikken gennemgås</legend>' +
            '<div class="tool-segmented">' +
              '<label class="tool-segment"><input type="radio" name="tool-politik-review" value="half" checked><span>Hvert halve år</span></label>' +
              '<label class="tool-segment"><input type="radio" name="tool-politik-review" value="yearly"><span>Hvert år</span></label>' +
            '</div>' +
          '</fieldset>' +
        '</div>' +
        '<div class="tool-output">' +
          '<div class="tool-output-head">' +
            '<p class="tool-label" id="tool-politik-output-label">Udkast</p>' +
            '<div class="tool-actions">' +
              '<button class="tool-button tool-button-primary" type="button" data-policy-copy>Kopiér tekst</button>' +
              '<button class="tool-button" type="button" data-policy-print>Udskriv</button>' +
              '<span class="tool-status" role="status" aria-live="polite"></span>' +
            '</div>' +
          '</div>' +
          '<div class="tool-output-body" aria-live="polite" aria-atomic="false" aria-labelledby="tool-politik-output-label">' +
            '<div class="tool-paper" data-policy-output></div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<p class="tool-note">Udkastet laves i jeres browser. Intet sendes til os. Det er et udgangspunkt og ikke juridisk rådgivning.</p>';

    if (!root.hasAttribute('role')) root.setAttribute('role', 'region');
    root.setAttribute('aria-labelledby', 'tool-politik-title');

    var companyField = root.querySelector('#tool-politik-company');
    var ownerField = root.querySelector('#tool-politik-owner');
    var otherField = root.querySelector('#tool-politik-other');
    var sensitiveField = root.querySelector('#tool-politik-sensitive');
    var reviewYear = root.querySelector('input[name="tool-politik-review"][value="yearly"]');
    var toolBoxes = Array.prototype.slice.call(root.querySelectorAll('input[name="tool-politik-tools"]'));
    var output = root.querySelector('[data-policy-output]');
    var status = root.querySelector('.tool-status');

    var saved = readStore(POLICY_KEY);
    if (saved && typeof saved === 'object') {
      if (typeof saved.company === 'string') companyField.value = saved.company;
      if (typeof saved.owner === 'string') ownerField.value = saved.owner;
      if (typeof saved.other === 'string') otherField.value = saved.other;
      if (typeof saved.sensitive === 'string') sensitiveField.value = saved.sensitive;
      if (Array.isArray(saved.tools)) {
        toolBoxes.forEach(function (box) {
          box.checked = saved.tools.indexOf(box.value) !== -1;
        });
      }
      if (saved.cadence === 'yearly') reviewYear.checked = true;
    }

    function readPolicy() {
      var tools = [];
      toolBoxes.forEach(function (box) {
        if (box.checked) tools.push(box.value);
      });
      return {
        company: companyField.value.trim(),
        owner: ownerField.value.trim(),
        tools: tools,
        other: otherField.value.trim(),
        sensitive: sensitiveField.value.trim(),
        cadence: reviewYear.checked ? 'yearly' : 'half'
      };
    }

    function render() {
      var data = readPolicy();
      output.innerHTML = renderPolicyHtml(buildPolicy(data));
      writeStore(POLICY_KEY, data);
    }

    var renderTimer = 0;
    function scheduleRender() {
      window.clearTimeout(renderTimer);
      renderTimer = window.setTimeout(render, 120);
    }

    root.addEventListener('input', scheduleRender);
    root.addEventListener('change', scheduleRender);

    root.querySelector('[data-policy-copy]').addEventListener('click', function () {
      copyText(renderPolicyText(buildPolicy(readPolicy())))
        .then(function () {
          setStatus(status, 'Kopieret');
        })
        .catch(function () {
          setStatus(status, 'Kunne ikke kopiere. Markér teksten og kopiér manuelt.');
        });
    });

    root.querySelector('[data-policy-print]').addEventListener('click', function () {
      printDocument(buildPolicy(readPolicy()));
    });

    render();
  }

  function taskMarkup(entry, index) {
    var number = index + 1;
    return '<label class="tool-task">' +
      '<input type="radio" name="tool-prompt-task" value="' + entry.key + '">' +
      '<span class="tool-task-index" aria-hidden="true">' + (number < 10 ? '0' : '') + number + '</span>' +
      '<span class="tool-task-name">' + escapeHtml(entry.task.title) + '</span>' +
    '</label>';
  }

  function initPrompt() {
    var root = document.getElementById('tool-prompt');
    if (!root || root.getAttribute('data-tool-ready') === 'true') return;
    root.setAttribute('data-tool-ready', 'true');

    var tasks = TASK_ORDER.map(function (key) {
      return { key: key, task: PROMPTS[key] };
    });

    root.innerHTML =
      '<div class="tool-head">' +
        '<p class="tool-kicker"><span class="tool-kicker-index">02</span> Prompt</p>' +
        '<h3 class="tool-title" id="tool-prompt-title">Prompt til en fast opgave</h3>' +
        '<p class="tool-lede">Vælg en opgave, I løser igen. Prompten er skrevet til dansk og kan kopieres direkte ind i et godkendt værktøj.</p>' +
      '</div>' +
      '<div class="tool-layout tool-layout-prompt">' +
        '<div class="tool-form tool-form-sticky">' +
          '<fieldset class="tool-fieldset">' +
            '<legend>Opgave</legend>' +
            '<div class="tool-task-list">' +
              tasks.map(function (entry, index) {
                return taskMarkup(entry, index);
              }).join('') +
            '</div>' +
          '</fieldset>' +
          '<p class="tool-note tool-note-form">Brug en erhvervskonto, hvor data ikke bruges til træning.</p>' +
        '</div>' +
        '<div class="tool-output">' +
          '<div class="tool-output-head">' +
            '<p class="tool-label" id="tool-prompt-output-label">Prompt</p>' +
            '<div class="tool-actions">' +
              '<button class="tool-button tool-button-primary" type="button" data-prompt-copy>Kopiér prompt</button>' +
              '<span class="tool-status" role="status" aria-live="polite"></span>' +
            '</div>' +
          '</div>' +
          '<div class="tool-output-body" aria-live="polite" aria-atomic="false" aria-labelledby="tool-prompt-output-label">' +
            '<div class="tool-paper tool-prompt-paper">' +
              '<div class="tool-prompt-head">' +
                '<span class="tool-prompt-index" data-prompt-index aria-hidden="true">01</span>' +
                '<h4 class="tool-prompt-title" data-prompt-title></h4>' +
              '</div>' +
              '<pre class="tool-prompt" data-prompt-text></pre>' +
            '</div>' +
            '<div class="tool-checklist">' +
              '<p class="tool-label">Det skal en medarbejder tjekke</p>' +
              '<ul data-prompt-checks></ul>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    if (!root.hasAttribute('role')) root.setAttribute('role', 'region');
    root.setAttribute('aria-labelledby', 'tool-prompt-title');

    var radios = Array.prototype.slice.call(root.querySelectorAll('input[name="tool-prompt-task"]'));
    var indexNode = root.querySelector('[data-prompt-index]');
    var titleNode = root.querySelector('[data-prompt-title]');
    var promptNode = root.querySelector('[data-prompt-text]');
    var checksNode = root.querySelector('[data-prompt-checks]');
    var status = root.querySelector('.tool-status');

    var saved = readStore(PROMPT_KEY);
    var initialKey = saved && typeof saved.task === 'string' && PROMPTS[saved.task] ? saved.task : 'referat';
    radios.forEach(function (radio) {
      radio.checked = radio.value === initialKey;
    });

    function readKey() {
      var checked = root.querySelector('input[name="tool-prompt-task"]:checked');
      return checked ? checked.value : 'referat';
    }

    function render() {
      var key = readKey();
      var task = PROMPTS[key] || PROMPTS.referat;
      indexNode.textContent = task.index;
      titleNode.textContent = task.title;
      promptNode.textContent = task.prompt;
      checksNode.innerHTML = task.checks.map(function (item) {
        return '<li>' + escapeHtml(item) + '</li>';
      }).join('');
      writeStore(PROMPT_KEY, { task: key });
    }

    root.addEventListener('change', function (event) {
      if (event.target && event.target.name === 'tool-prompt-task') render();
    });

    root.querySelector('[data-prompt-copy]').addEventListener('click', function () {
      var task = PROMPTS[readKey()] || PROMPTS.referat;
      copyText(task.prompt)
        .then(function () {
          setStatus(status, 'Kopieret');
        })
        .catch(function () {
          setStatus(status, 'Kunne ikke kopiere. Markér prompten og kopiér manuelt.');
        });
    });

    render();
  }

  function init() {
    initPolicy();
    initPrompt();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
