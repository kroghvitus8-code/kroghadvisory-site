'use strict';
// Udbudsværktøjet på forsiden: filtrerer data/udbud.json (hentet dagligt fra TED) i browseren.
(() => {
  const root = document.getElementById('tool-udbud');
  if (!root) return;
  const src = root.dataset.src || 'data/udbud.json';
  const MONTHS = ['jan.', 'feb.', 'mar.', 'apr.', 'maj', 'jun.', 'jul.', 'aug.', 'sep.', 'okt.', 'nov.', 'dec.'];
  const STEP = 8;
  const el = (tag, attrs = {}, text) => {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const danishDate = iso => { const [y, m, d] = iso.split('-').map(Number); return `${d}. ${MONTHS[m - 1]} ${y}`; };
  const money = v => {
    if (!v) return 'Værdi ikke angivet';
    if (v >= 1e6) return `ca. ${(Math.round(v / 1e5) / 10).toLocaleString('da-DK')} mio. kr.`;
    return `ca. ${(Math.round(v / 1e3) * 1e3).toLocaleString('da-DK')} kr.`;
  };
  const daysLeft = iso => Math.round((Date.parse(`${iso}T00:00:00`) - Date.parse(`${new Date().toISOString().slice(0, 10)}T00:00:00`)) / 864e5);

  fetch(src, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(data => {
    const today = new Date().toISOString().slice(0, 10);
    const all = data.udbud.filter(u => u.d >= today);
    const count = id => all.filter(u => u.g === id).length;
    root.textContent = '';

    const form = el('form', { class: 'udbud-form', role: 'search', 'aria-label': 'Find udbud' });
    form.addEventListener('submit', e => e.preventDefault());
    const field = (label, control) => { const w = el('label', { class: 'udbud-field' }); w.append(el('span', {}, label), control); return w; };
    const group = el('select', { name: 'branche' });
    group.append(el('option', { value: '' }, `Alle brancher (${all.length})`));
    for (const g of data.grupper) { const n = count(g.id); if (n) group.append(el('option', { value: g.id }, `${g.navn} (${n})`)); }
    const region = el('select', { name: 'region' });
    region.append(el('option', { value: '' }, 'Hele landet'));
    for (const r of ['Hovedstaden', 'Sjælland', 'Syddanmark', 'Midtjylland', 'Nordjylland']) region.append(el('option', { value: r }, r));
    const query = el('input', { type: 'search', name: 'q', placeholder: 'fx rengøring, skole, software', autocomplete: 'off' });
    form.append(field('Branche', group), field('Region', region), field('Søgeord', query));

    const status = el('p', { class: 'udbud-status', 'aria-live': 'polite' });
    const list = el('ol', { class: 'udbud-list', role: 'list' });
    const more = el('button', { type: 'button', class: 'text-link udbud-more' }, 'Vis flere');
    const source = el('p', { class: 'udbud-source' });
    source.append(`Data: ${data.kilde}, hentet ${danishDate(data.hentet)} og opdateret hver morgen. Regionen er udførelsesstedet, når ordregiveren har angivet det.`);
    root.append(form, status, list, more, source);

    let shown = STEP;
    const render = () => {
      const q = query.value.trim().toLowerCase();
      const hits = all.filter(u => (!group.value || u.g === group.value) && (!region.value || u.r === region.value)
        && (!q || `${u.t} ${u.b}`.toLowerCase().includes(q)));
      status.textContent = hits.length
        ? `${hits.length} åbne udbud. ${hits.length > shown ? `De ${shown} med nærmeste frist:` : 'Sorteret efter frist:'}`
        : 'Ingen åbne udbud passer på jeres valg. Prøv en bredere søgning.';
      list.textContent = '';
      for (const u of hits.slice(0, shown)) {
        const li = el('li');
        const a = el('a', { href: `https://ted.europa.eu/da/notice/-/detail/${encodeURIComponent(u.id)}`, rel: 'noopener' });
        a.append(el('span', { class: 'udbud-title' }, u.t));
        const left = daysLeft(u.d);
        const meta = el('span', { class: 'udbud-meta' });
        meta.append(el('span', {}, u.b), el('span', {}, u.r || 'Region ikke angivet'), el('span', {}, money(u.v)));
        li.append(a, el('span', { class: 'udbud-deadline' }, left <= 0 ? 'Frist i dag' : `Frist ${danishDate(u.d)} (${left} ${left === 1 ? 'dag' : 'dage'})`), meta);
        list.append(li);
      }
      more.hidden = hits.length <= shown;
    };
    const reset = () => { shown = STEP; render(); };
    group.addEventListener('change', reset);
    region.addEventListener('change', reset);
    query.addEventListener('input', reset);
    more.addEventListener('click', () => { shown += STEP; render(); });
    render();
  }).catch(() => {
    root.textContent = '';
    const p = el('p', { class: 'udbud-status' }, 'Udbudslisten kunne ikke hentes lige nu. Se alle danske udbud på ');
    p.append(el('a', { href: 'https://ted.europa.eu/da/' }, 'ted.europa.eu'), '.');
    root.append(p);
  });
})();
