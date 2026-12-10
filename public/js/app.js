/* Feltverdi.no – front end (no framework). Hash routes: #/, #/felt/<slug>, #/selskap/<slug>, #/rangering, #/metode */
(function () {
  'use strict';
  const V = window.FVValuation;
  const I18N = window.FV_I18N;
  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const slugify = (s) => s.toLowerCase().replace(/æ/g, 'ae').replace(/ø/g, 'o').replace(/å/g, 'a').normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const BOE = V.BOE_PER_SM3;
  // Colours come from the CSS custom properties (granite palette), so charts and map follow light/dark mode.
  let COLORS = {};
  function refreshColors() {
    const cs = getComputedStyle(document.documentElement);
    const v = (n) => cs.getPropertyValue('--' + n).trim();
    COLORS = { oil: v('oil'), gas: v('gas'), ngl: v('ngl'), mixed: v('mixed'), shut: v('shut'), accent: v('accent'), accentSoft: v('accent-soft'),
      grid: v('grid'), text: v('text-2'), ink: v('text'), neg: v('neg'), land: v('land'), surface: v('surface-solid'), border: v('border-strong') };
    if (window.Chart) {
      Chart.defaults.color = COLORS.text;
      Chart.defaults.borderColor = COLORS.grid;
      Object.assign(Chart.defaults.plugins.tooltip, { backgroundColor: COLORS.surface, titleColor: COLORS.ink, bodyColor: COLORS.text, borderColor: COLORS.border });
    }
  }

  // ---------- state & persistence ----------
  const store = {
    get(k, d) { try { const v = localStorage.getItem('fv:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem('fv:' + k, JSON.stringify(v)); } catch { /* storage unavailable */ } },
  };
  const DEFAULT_A = { brent: V.DEFAULTS.brent, gasEur: V.DEFAULTS.gasEur, gasDecline: V.DEFAULTS.gasDecline, usdnok: V.DEFAULTS.usdnok, discount: V.DEFAULTS.discount, reserveGrowth: V.DEFAULTS.reserveGrowth };
  const state = {
    data: null, vals: null, companies: [],
    lang: store.get('lang', 'nb'), // Norwegian for everyone until they pick EN (saved only when they use the NO/EN switch)
    cur: store.get('cur', 'NOK'),
    a: { ...DEFAULT_A, ...store.get('a', {}) },
    overrides: store.get('ov', {}), dealViews: store.get('dv', {}), findOv: store.get('fov', {}), findShares: {},
    shares: {}, lastField: store.get('lastField', 'johan-sverdrup'), lastCompany: store.get('lastCompany', 'var-energi-asa'),
    rank: { tab: 'fields', sort: 'npv', asc: false, q: '', area: '', status: '' },
  };
  const t = (k, ...args) => { const v = I18N[state.lang][k] ?? I18N.nb[k] ?? k; return typeof v === 'function' ? v(...args) : v; };
  const tmap = (group, k) => (I18N[state.lang][group] || {})[k] || k;

  // ---------- formatting ----------
  const locale = () => (state.lang === 'nb' ? 'nb-NO' : 'en-GB');
  const nf = (v, d = 0) => new Intl.NumberFormat(locale(), { minimumFractionDigits: d, maximumFractionDigits: d }).format(v);
  const toCur = (usdMM) => (state.cur === 'NOK' ? usdMM * state.a.usdnok : usdMM);
  function money(usdMM, opts = {}) {
    const v = toCur(usdMM);
    const a = Math.abs(v);
    let s;
    // Norwegian uses milliarder all the way up (1 470 mrd., not 1,47 bill.); English switches to trillions.
    if (a >= 1e6 && state.lang !== 'nb') s = `${nf(v / 1e6, 2)} tn`;
    else if (a >= 1000) s = `${nf(v / 1000, a >= 1e5 ? 0 : 1)} ${t('bn')}`;
    else s = `${nf(v, a >= 10 ? 0 : 1)} ${t('mn')}`;
    return opts.bare ? s : `${state.cur} ${s}`;
  }
  const perBoe = (usdMM, boe) => (boe > 0 ? `${state.cur === 'NOK' ? 'NOK' : 'USD'} ${nf(toCur(usdMM) / boe, state.cur === 'NOK' ? 0 : 1)}` : '–');
  const kboed = (mmboe) => mmboe * 1000 / 365;
  // Gas is shown in USD per barrel of oil equivalent, comparable with Brent; the model keeps €/MWh (how European gas
  // is traded): 1 boe of gas = 1.75 MWh, converted at the model's EURUSD.
  const gasUsd = (eurMwh) => eurMwh * V.MWH_PER_BOE_GAS * V.DEFAULTS.eurusd;
  const gasEurOf = (usdBoe) => usdBoe / (V.MWH_PER_BOE_GAS * V.DEFAULTS.eurusd);
  const fmtGas = (eurMwh) => `$${nf(gasUsd(eurMwh))}`;
  const pct = (v, d = 1) => `${nf(v, d)} %`; // non-breaking space: "8 %" never splits over two lines

  // ---------- data ----------
  // Data files carry the build's data version (?v=…, set in index.html by scripts/stamp-assets.js), so a browser never
  // combines new code with cached old data, or deals.json with an older deal-metrics.json.
  const DATA_V = (document.querySelector('meta[name="fv-data-version"]') || {}).content || '';
  const dataUrl = (f) => `/data/${f}${DATA_V ? '?v=' + DATA_V : ''}`;
  async function load() {
    const res = await fetch(dataUrl('fields.json'));
    if (!res.ok) throw new Error('HTTP ' + res.status);
    state.data = await res.json();
    try { const c = await fetch(dataUrl('coast.json')); if (c.ok) state.coast = await c.json(); } catch { /* map without coastline */ }
    try { const h = await fetch(dataUrl('history.json')); if (h.ok) state.hist = await h.json(); } catch { /* historical page unavailable */ }
    try { const d = await fetch(dataUrl('deals.json')); if (d.ok) { state.deals = await d.json(); state.deals.deals.sort((a, b) => b.date.localeCompare(a.date)); } } catch { /* deals unavailable */ }
    try { const m = await fetch(dataUrl('deal-metrics.json')); if (m.ok) state.dealMetrics = await m.json(); } catch { /* deal metrics unavailable */ }
    try { const n = await fetch(dataUrl('discoveries.json')); if (n.ok) state.finds = await n.json(); } catch { /* discoveries page unavailable */ }
    try { const u = await fetch(dataUrl('futures.json')); if (u.ok) state.futures = await u.json(); } catch { /* futures page unavailable */ }
    try { const e = await fetch(dataUrl('energy.json')); if (e.ok) state.energy = await e.json(); } catch { /* energy history unavailable */ }
    renderTicker();
    state.companies = V.companies(state.data.fields).map((c) => ({ ...c, slug: slugify(c.name) }));
    for (const d of state.finds ? state.finds.discoveries : []) for (const [c] of d.owners) {
      if (!state.companies.some((x) => x.name === c)) state.companies.push({ name: c, fields: 0, slug: slugify(c) });
    }
    state.companies.sort((a, b) => a.name.localeCompare(b.name, 'nb'));
    $('#snapshot').textContent = state.data.generated;
    recompute();
  }
  function recompute() {
    state.vals = V.valueAll(state.data.fields, state.a, state.data.lastFullYear, state.overrides);
    // Discoveries without a PDO (Nye funn), with the same assumptions and the user's own discovery overrides.
    state.findVals = new Map((state.finds ? state.finds.discoveries : []).map((d) => [d.id, V.valueDiscovery(d, state.a, state.data.lastFullYear, (state.findOv || {})[d.id] || {})]).filter(([, v]) => v));
  }
  // A company's shares in discoveries (licensees of the production licence), valued as on the Nye funn page.
  function companyFinds(name) {
    if (!state.finds) return [];
    const rows = [];
    for (const d of state.finds.discoveries) {
      const own = d.owners.find((o) => o[0] === name);
      const v = state.findVals.get(d.id);
      if (!own || !v) continue;
      rows.push({ d, share: own[1], npv: v.npv * own[1] / 100, mmboe: d.mmboe * own[1] / 100, operator: d.operator === name, v });
    }
    return rows.sort((a, b) => b.npv - a.npv);
  }
  // Company value: fields (producing and approved) plus discoveries without a PDO.
  function companyValue(name) {
    const fields = V.valueCompany(name, state.data.fields, state.vals);
    const finds = companyFinds(name);
    const findsNpv = finds.reduce((s, r) => s + r.npv, 0);
    return { ...fields, fieldsNpv: fields.npv, finds, findsNpv, total: fields.npv + findsNpv };
  }
  const fieldBySlug = (s) => state.data.fields.find((f) => f.slug === s);
  const companyBySlug = (s) => state.companies.find((c) => c.slug === s);
  const hcColor = (f) => (f.status === 'Shut down' ? COLORS.shut : f.hc === 'OIL' ? COLORS.oil : /^GAS/.test(f.hc) ? COLORS.gas : COLORS.mixed);

  // ---------- chrome: language, currency, assumptions ----------
  function applyChrome() {
    document.documentElement.lang = state.lang === 'nb' ? 'nb' : 'en';
    $$('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
    $$('[data-lang]').forEach((b) => b.classList.toggle('on', b.dataset.lang === state.lang));
    $$('[data-cur]').forEach((b) => b.classList.toggle('on', b.dataset.cur === state.cur));
    renderAssumptions();
    if (state.deals) renderTicker();
  }
  const ASSUMPTIONS = [
    { k: 'brent', label: 'brent', min: 40, max: 130, step: 1, fmt: (v) => `$${nf(v)}`, hint: 'brentHint' },
    { k: 'gasEur', label: 'gas', min: 20, max: 200, step: 1, fmt: (v) => (state.a.gasDecline ? `$${nf(gasUsd(v))} → $${nf(V.DEFAULTS.gasEndUsdBoe)}` : `$${nf(gasUsd(v))}`), hint: 'gasHint',
      extra: () => `<label class="pop-check"><input type="checkbox" id="gas-decline"${state.a.gasDecline ? ' checked' : ''}> ${t('gasDeclineLbl', V.DEFAULTS.gasHoldUntil, nf(V.DEFAULTS.gasEndUsdBoe), V.DEFAULTS.gasEndYear)}</label>`,
      // the slider works in USD/boe; the model stores €/MWh
      toUi: (v) => Math.round(gasUsd(v)), fromUi: (u) => gasEurOf(u),
      note: (v) => { const eurusd = V.DEFAULTS.eurusd; return t('gasConv', nf(eurusd, 2), nf(V.MWH_PER_BOE_GAS * eurusd, 2), nf(v, 1), nf(gasUsd(v), 0), nf(v * eurusd / 3.412, 1), nf(Math.max(0, gasUsd(v) - V.GAS_TARIFF), 0)); } },
    { k: 'usdnok', label: 'usdnok', min: 7, max: 13, step: 0.1, fmt: (v) => nf(v, 1), hint: 'usdnokHint' },
    { k: 'discount', label: 'discount', min: 0.04, max: 0.14, step: 0.005, fmt: (v) => pct(v * 100, 1), hint: 'discountHint' },
    { k: 'reserveGrowth', label: 'growth', min: 1, max: 2, step: 0.1, fmt: (v) => `×${nf(v, 1)}`, hint: 'growthHint' },
  ];
  let openPop = null;
  function renderAssumptions() {
    const bar = $('#assume-bar');
    bar.innerHTML = `<span class="assume-label">${t('assumptions')}</span>` + ASSUMPTIONS.map((x) => `
      <div class="chip" data-k="${x.k}">
        <button type="button" aria-expanded="false" aria-haspopup="dialog"><span class="k">${t(x.label)}</span><span class="v">${x.fmt(state.a[x.k])}</span></button>
      </div>`).join('') + `<button type="button" class="reset" id="reset-a">${t('reset')}</button>`;
    $$('.chip', bar).forEach((chip) => {
      const x = ASSUMPTIONS.find((a) => a.k === chip.dataset.k);
      $('button', chip).addEventListener('click', (e) => { e.stopPropagation(); togglePop(chip, x); });
    });
    $('#reset-a').addEventListener('click', () => { state.a = { ...DEFAULT_A }; store.set('a', state.a); closePop(); recompute(); applyChrome(); route(); });
  }
  function togglePop(chip, x) {
    if (openPop && openPop.chip === chip) return closePop();
    closePop();
    const pop = document.createElement('div');
    pop.className = 'pop'; pop.setAttribute('role', 'dialog');
    pop.innerHTML = `<label><span>${t(x.label)}</span><strong class="num">${x.fmt(state.a[x.k])}</strong></label>
      <input type="range" min="${x.min}" max="${x.max}" step="${x.step}" value="${x.toUi ? x.toUi(state.a[x.k]) : state.a[x.k]}" aria-label="${t(x.label)}">
      <p class="hint">${t(x.hint)}</p>${x.extra ? x.extra() : ''}${x.note ? `<p class="hint conv">${x.note(state.a[x.k])}</p>` : ''}`;
    pop.addEventListener('click', (e) => e.stopPropagation());
    // On phones the chips sit in a horizontally scrolling row, which would clip the popover – open it under the whole bar instead
    if (window.matchMedia('(max-width: 560px)').matches) { pop.classList.add('pop-bar'); $('.assume').appendChild(pop); }
    else chip.appendChild(pop);
    $('button', chip).setAttribute('aria-expanded', 'true');
    const range = $('input[type=range]', pop);
    range.focus();
    const dec = $('#gas-decline', pop);
    if (dec) dec.addEventListener('change', () => { state.a.gasDecline = dec.checked; $('.v', chip).textContent = x.fmt(state.a[x.k]); store.set('a', state.a); recompute(); route({ keepScroll: true }); });
    let timer;
    range.addEventListener('input', () => {
      state.a[x.k] = x.fromUi ? x.fromUi(parseFloat(range.value)) : parseFloat(range.value);
      $('strong', pop).textContent = x.fmt(state.a[x.k]);
      $('.v', chip).textContent = x.fmt(state.a[x.k]);
      if (x.note) $('.conv', pop).innerHTML = x.note(state.a[x.k]);
      clearTimeout(timer);
      timer = setTimeout(() => { store.set('a', state.a); recompute(); route({ keepScroll: true }); }, 90);
    });
    openPop = { chip, pop };
  }
  function closePop() {
    if (!openPop) return;
    openPop.pop.remove();
    $('button', openPop.chip).setAttribute('aria-expanded', 'false');
    openPop = null;
  }
  document.addEventListener('click', closePop);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePop(); });
  // Phone tab bar: "Mer"/"More" opens a bottom sheet with the less-used sections
  // ---------- phone menu: built from the main menu, in the same order ----------
  // Tables wider than the screen (phones): marked so the first column stays put and a fade shows there is more
  // to the right; the fade goes away at the end. Re-checked on resize and when a <details> with a table opens.
  function markScrollTables() {
    $$('#view .tbl-wrap').forEach((w) => {
      const upd = () => {
        const more = w.scrollWidth > w.clientWidth + 2;
        w.classList.toggle('scrolls', more);
        w.classList.toggle('at-end', more && w.scrollLeft + w.clientWidth >= w.scrollWidth - 2);
      };
      if (!w.dataset.sx) { w.dataset.sx = '1'; w.addEventListener('scroll', upd, { passive: true }); }
      upd();
    });
  }
  window.addEventListener('resize', markScrollTables);
  document.addEventListener('toggle', markScrollTables, true);

  // The first MNAV_BAR items go in the bottom bar, the rest in the "Mer" sheet – so the phone menu always follows the
  // desktop menu (<nav class="nav"> in index.html is the only place the menu is defined).
  const MNAV_BAR = 4;
  const MNAV_ICONS = {
    home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h5v-6h4v6h5V10"/>',
    deals: '<path d="M4 8h14l-4-4M20 16H6l4 4"/>',
    rank: '<path d="M5 20V10M12 20V4M19 20v-7"/>',
    finds: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5M11 8v6M8 11h6"/>',
    futures: '<path d="M4 18l5-6 4 3 7-9"/><path d="M4 21h16"/>',
    infra: '<path d="M3 7h6l3 5h9"/><path d="M3 17h7l2-5"/><circle cx="20.5" cy="12" r="1.5"/>',
    hist: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
    wiki: '<circle cx="12" cy="12" r="8"/><path d="M12 11v5M12 8v.01"/>',
    method: '<path d="M4 5h6a2 2 0 012 2v13a2 2 0 00-2-2H4zM20 5h-6a2 2 0 00-2 2v13a2 2 0 012-2h6z"/>',
    _: '<circle cx="12" cy="12" r="8"/>',
  };
  const sheetNavs = [];
  (function buildMobileNav() {
    const items = $$('.nav a[data-nav]');
    const bar = $('.mnav'), more = $('.mnav-more', bar), sheet = $('#msheet');
    items.forEach((a, i) => {
      const k = a.dataset.nav;
      const el = document.createElement('a');
      el.href = a.getAttribute('href'); el.dataset.nav = k;
      el.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${MNAV_ICONS[k] || MNAV_ICONS._}</svg><span data-i18n="${a.dataset.i18n}">${a.textContent}</span>`;
      if (i < MNAV_BAR) bar.insertBefore(el, more); else { sheet.appendChild(el); sheetNavs.push(k); }
    });
  })();

  function setSheet(open) {
    const s = $('#msheet'), bg = $('.msheet-bg'), b = $('.mnav-more');
    if (!s) return;
    s.hidden = bg.hidden = !open;
    b.setAttribute('aria-expanded', String(open));
    if (open) $('a', s).focus();
  }
  $('.mnav-more').addEventListener('click', (e) => { e.stopPropagation(); setSheet($('#msheet').hidden); });
  $('.msheet-bg').addEventListener('click', () => setSheet(false));
  $$('#msheet a').forEach((a) => a.addEventListener('click', () => setSheet(false)));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setSheet(false); });
  // While the on-screen keyboard is up, phones move fixed elements around, which can leave the tab bar floating mid-screen.
  // Hide it while a text field has focus.
  const typing = (el) => el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !['checkbox', 'radio', 'range', 'button', 'submit'].includes(el.type)));
  document.addEventListener('focusin', (e) => { if (typing(e.target)) document.body.classList.add('kb-open'); });
  document.addEventListener('focusout', () => setTimeout(() => document.body.classList.toggle('kb-open', typing(document.activeElement)), 0));
  // Two-way toggles: a click anywhere in the box switches to the other option
  const TOGGLES = { lang: ['nb', 'en'], cur: ['NOK', 'USD'] };
  $$('[data-toggle]').forEach((box) => box.addEventListener('click', () => {
    const key = box.dataset.toggle, [a, b] = TOGGLES[key];
    state[key] = state[key] === a ? b : a;
    store.set(key, state[key]); applyChrome(); route({ keepScroll: true });
  }));

  // ---------- charts & map lifecycle ----------
  let charts = [], map = null;
  function cleanup() {
    charts.forEach((c) => c.destroy()); charts = [];
    if (map) { map.remove(); map = null; }
  }
  // Maps: a click on a map (its zoom buttons included) gives the map keyboard focus, and the browser then scrolls the
  // page to show the whole map when it does not fit on screen – the page jumped. Focus without scrolling, on every map.
  if (window.L) L.Map.addInitHook(function () {
    const c = this._container;
    c.focus = (opts) => HTMLElement.prototype.focus.call(c, { ...(opts || {}), preventScroll: true });
  });
  // Maps: a hover box (tooltip) near the map's edge was cut off by it (Johan Castberg at the top of the discovery map).
  // After Leaflet places a box, it is moved inside the map with a small margin: one that would stick out above the top
  // flips below its point, and one that sticks out at a side or the bottom is pushed back in. Every map, every hover box;
  // the permanent name labels are left as placed.
  if (window.L && L.Tooltip && L.Tooltip.prototype._setPosition) {
    const place = L.Tooltip.prototype._setPosition;
    L.Tooltip.prototype._setPosition = function (pos) {
      place.call(this, pos);
      const el = this._container; const m = this._map;
      if (!el || !m || this.options.permanent) return;
      el.style.translate = '';
      const box = m.getContainer().getBoundingClientRect(); const r = el.getBoundingClientRect(); const pad = 6;
      let dx = 0; let dy = 0;
      if (r.top < box.top + pad) {
        // Above the top edge: below the point instead (as far below it as the box was above, plus its own height).
        const gap = Math.abs((this.options.offset && L.point(this.options.offset).y) || 0) + 8;
        dy = el.classList.contains('leaflet-tooltip-top') ? r.height + 2 * gap : box.top + pad - r.top;
      }
      if (r.bottom + dy > box.bottom - pad) dy -= r.bottom + dy - (box.bottom - pad);
      if (r.right > box.right - pad) dx = box.right - pad - r.right;
      if (r.left + dx < box.left + pad) dx = box.left + pad - r.left;
      if (dx || dy) el.style.translate = `${Math.round(dx)}px ${Math.round(dy)}px`;
    };
  }
  if (window.Chart) {
    Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
    Chart.defaults.color = COLORS.text;
    Chart.defaults.borderColor = COLORS.grid;
    Chart.defaults.plugins.legend.labels.boxWidth = 10;
    Chart.defaults.plugins.legend.labels.boxHeight = 10;
    Chart.defaults.plugins.tooltip.borderWidth = 1;
    Chart.defaults.plugins.tooltip.cornerRadius = 4;
    Chart.defaults.plugins.legend.labels.usePointStyle = true;
    Chart.defaults.plugins.tooltip.padding = 10;
  }

  // ---------- views ----------
  function totals() {
    let npv = 0, gross = 0, tax = 0, rem = 0, prod = 0, grossByHc = { oil: 0, gas: 0, ngl: 0 };
    const byArea = {};
    const p = V.prices({ ...V.DEFAULTS, ...state.a });
    for (const f of state.data.fields) {
      const v = state.vals.get(f.slug);
      npv += v.npv; gross += v.grossValue; tax += v.taxPv; rem += v.remBoe;
      if (f.status === 'Producing') prod++;
      byArea[f.area] = (byArea[f.area] || 0) + v.npv;
      grossByHc.oil += v.remBoe * v.mix.liquids * p.oil;
      grossByHc.gas += v.remBoe * v.mix.gas * p.gas;
      grossByHc.ngl += v.remBoe * v.mix.ngl * p.ngl;
    }
    return { npv, gross, tax, rem, prod, byArea, grossByHc };
  }

  function barsHtml(items) {
    const max = Math.max(...items.map((i) => i.value), 1);
    const total = items.reduce((s, i) => s + Math.max(0, i.value), 0) || 1;
    return `<div class="bars">${items.map((i) => `
      <div class="bar-row"><span class="name" title="${esc(i.name)}">${i.href ? `<a href="${i.href}">${esc(i.name)}</a>` : esc(i.name)}</span>
        <div class="bar-track"><div class="bar-fill" style="width:${(Math.max(0, i.value) / max * 100).toFixed(1)}%${i.color ? `;background:${i.color}` : ''}"></div></div>
        <span class="pct">${i.label ?? pct(i.value / total * 100, 0)}</span></div>`).join('')}</div>`;
  }
  function animateBars() { /* bars are rendered at their final width */ }

  function viewHome(el) {
    const T = totals();
    const fields = state.data.fields;
    const valued = fields.filter((f) => state.vals.get(f.slug).kind !== 'none').length;
    const top = [...fields].sort((a, b) => state.vals.get(b.slug).npv - state.vals.get(a.slug).npv).slice(0, 10);
    const comps = state.companies.map((c) => ({ c, v: companyValue(c.name) })).sort((a, b) => b.v.total - a.v.total).slice(0, 18);
    el.innerHTML = `
      <section class="hero hero-grid">
        <div>
          <div class="eyebrow">${t('heroEyebrow')}</div>
          <h1>${t('heroTitle')}</h1>
          <div class="hero-value">${money(T.npv)}</div>
          <p class="hero-sub">${t('heroSub', valued, state.data.lastFullYear)}</p>
        </div>
        <div class="hero-search card" role="search">
          <h2>${t('heroSearchTitle')}</h2>
          <p class="muted">${t('heroSearchSub', fields.length, state.companies.length)}</p>
          <div class="picker" id="hero-picker"></div>
          <div class="quick"><span class="muted">${t('popular')}</span>
            ${[['felt', 'troll', 'Troll'], ['felt', 'johan-sverdrup', 'Johan Sverdrup'], ['felt', 'johan-castberg', 'Johan Castberg'], ['selskap', 'equinor-energy-as', 'Equinor'], ['selskap', 'var-energi-asa', 'Vår Energi'], ['selskap', 'aker-bp-asa', 'Aker BP']]
              .map(([p, s, n]) => `<a class="tag" href="#/${p}/${s}">${esc(n)}</a>`).join('')}
          </div>
        </div>
      </section>
      <div class="kpis">
        <div class="kpi hl"><div class="l">${t('kpiNpv')}</div><div class="v">${money(T.npv)}</div><div class="s">${perBoe(T.npv, T.rem)} ${t('perBoe')}</div></div>
        <div class="kpi"><div class="l">${t('kpiGross')}</div><div class="v">${money(T.gross)}</div><div class="s">${t('kpiGrossSub')}</div></div>
        <div class="kpi"><div class="l">${t('kpiState')}</div><div class="v">${money(T.tax)}</div><div class="s">${t('kpiStateSub')}</div></div>
        <div class="kpi"><div class="l">${t('kpiReserves')}</div><div class="v">${nf(T.rem / 1000, 1)} ${state.lang === 'nb' ? 'mrd. fat' : 'bn boe'}</div><div class="s">${T.prod} ${t('kpiFields').toLowerCase()} · ${t('kpiFieldsSub', fields.length)}</div></div>
      </div>
      <div class="grid g-home section-gap">
        <div class="card">
          <div class="card-head"><h2>${t('homeProdTitle')}</h2><span class="muted">${t('homeProdSub')}</span></div>
          <div class="chart-box home-prod"><canvas id="c-home-prod" role="img" aria-label="${esc(t('homeProdTitle'))}"></canvas></div>
        </div>
        <div class="card">
          <div class="card-head"><h2>${t('mapTitle')}</h2><span class="muted">${t('mapSub')}</span></div>
          <div id="map" class="map" role="img" aria-label="${t('mapTitle')}"></div>
          <div class="legend"><span><i class="dot" style="background:${COLORS.oil}"></i>${t('legOil')}</span><span><i class="dot" style="background:${COLORS.gas}"></i>${t('legGas')}</span><span><i class="dot" style="background:${COLORS.mixed}"></i>${t('legMixed')}</span><span><i class="dot" style="background:${COLORS.shut}"></i>${t('legShut')}</span></div>
        </div>
      </div>
      <div class="grid g-2 section-gap">
        <div class="card">
          <div class="card-head"><h2>${t('topFields')}</h2></div>
          <ol class="rank-list">${top.map((f) => `<li><span><a href="#/felt/${f.slug}">${esc(f.name)}</a><span class="meta">${esc(tmap('area', f.area))} · ${esc(tmap('hc', f.hc))}</span></span><span class="val">${money(state.vals.get(f.slug).npv)}</span></li>`).join('')}</ol>
          <p style="margin:14px 0 0"><a href="#/rangering">${t('allRankings')}</a></p>
        </div>
        <div class="card owners-card">
          <div class="card-head"><h2>${t('topCompanies')}</h2><span class="muted">${t('topCompaniesSub')}</span></div>
          ${barsHtml(comps.map(({ c, v }) => ({ name: shortCompany(c.name), href: `#/selskap/${c.slug}`, value: v.total, label: money(v.total, { bare: true }) })))}
          <p style="margin:14px 0 0"><a href="#/rangering" id="all-companies">${t('allCompanies')}</a></p>
        </div>
      </div>
      <div class="grid g-2 section-gap">
        <div class="card"><div class="card-head"><h2>${t('byArea')}</h2></div>${barsHtml(Object.entries(T.byArea).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ name: tmap('area', k), value: v })))}</div>
        <div class="card"><div class="card-head"><h2>${t('byHc')}</h2></div>${barsHtml([{ name: t('gasProd'), value: T.grossByHc.gas, color: COLORS.gas }, { name: t('oil'), value: T.grossByHc.oil, color: COLORS.oil }, { name: t('ngl'), value: T.grossByHc.ngl, color: COLORS.ngl }])}</div>
      </div>`;
    animateBars(el);
    const items = fields.map((f) => ({ name: f.name, sub: `${t('modeField')} · ${tmap('area', f.area)}`, href: `#/felt/${f.slug}` }))
      .concat(state.companies.map((c) => ({ name: c.name, sub: `${t('modeCompany')} · ${c.fields} ${t('nFields').toLowerCase()}`, href: `#/selskap/${c.slug}` })))
      // Discoveries without a PDO (Nye funn), also found by their well code (e.g. 7324/8-1)
      .concat(((state.finds && state.finds.discoveries) || []).map((d) => ({ name: d.name, alt: d.wellName, sub: `${t('searchFind')} · ${tmap('area', d.area)}`, href: `#/funn/${d.id}` })));
    picker($('#hero-picker', el), items, t('heroSearchPh'), (i) => { location.hash = i.href; }, 'hero-list');
    $('#all-companies', el).addEventListener('click', () => { state.rank.tab = 'companies'; state.rank.sort = 'total'; state.rank.asc = false; });
    drawMap();
    drawHomeProd();
  }

  // Whole-shelf production by product (thousand boe per day): Sodir history to the last full year, then the model's
  // forecast for every field (live with the assumptions at the top) split by each field's remaining-reserve mix.
  function shelfProduction() {
    const lastY = state.data.lastFullYear, D = V.BOE_PER_SM3 / 365 * 1000;
    const by = new Map();
    const add = (y, k, v) => { const o = by.get(y) || { oil: 0, gas: 0, ngl: 0, fOil: 0, fGas: 0, fNgl: 0 }; o[k] += v; by.set(y, o); };
    for (const f of state.data.fields) {
      for (const p of f.prod) if (p[0] <= lastY) { add(p[0], 'oil', (p[1] + p[4]) * D); add(p[0], 'gas', p[2] * D); add(p[0], 'ngl', p[3] * D); }
      const v = state.vals.get(f.slug); if (!v || !v.years) continue;
      const m = V.mix(f);
      for (const r of v.years) if (r.year > lastY && r.q > 0) { const q = r.q / 365 * 1000; add(r.year, 'fOil', q * m.liquids); add(r.year, 'fGas', q * m.gas); add(r.year, 'fNgl', q * m.ngl); }
    }
    const years = [...by.keys()].filter((y) => y >= 1971 && y <= 2060).sort((x, y) => x - y);
    return { years, by };
  }
  function drawHomeProd() {
    const cv = $('#c-home-prod');
    if (!cv || !window.Chart) return;
    const { years, by } = shelfProduction();
    const soft = (c) => (/^#[0-9a-f]{6}$/i.test(c) ? c + '59' : c);
    const pd = (k) => years.map((y) => { const v = by.get(y)[k]; return v > 0.05 ? v : null; });
    const bar = (label, k, c, fc) => ({ label, data: pd(k), backgroundColor: fc ? soft(c) : c, borderColor: c, borderWidth: fc ? 1 : 0, stack: 'p', barPercentage: 1, categoryPercentage: 0.92 });
    charts.push(new Chart(cv, {
      type: 'bar',
      data: { labels: years, datasets: [
        bar(t('histOil'), 'oil', COLORS.oil), bar(t('histGas'), 'gas', COLORS.gas), bar(t('histNgl'), 'ngl', COLORS.ngl),
        bar(t('histOilFc'), 'fOil', COLORS.oil, true), bar(t('histGasFc'), 'fGas', COLORS.gas, true), bar(t('histNglFc'), 'fNgl', COLORS.ngl, true),
      ] },
      options: {
        maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
        scales: { x: { stacked: true, grid: { display: false }, ticks: yearTicks() }, y: { stacked: true, title: { display: true, text: t('homeProdAxis') }, ticks: { callback: (x) => nf(x) } } },
        plugins: {
          legend: { labels: { filter: (i) => i.datasetIndex < 3, boxWidth: 12 }, onClick: (e, item, lg) => { const ch = lg.chart; [item.datasetIndex, item.datasetIndex + 3].forEach((k) => ch.setDatasetVisibility(k, !ch.isDatasetVisible(k))); ch.update(); } },
          tooltip: { callbacks: {
            title: (items) => `${items[0].label}${+items[0].label > state.data.lastFullYear ? ' · ' + t('homeProdFc') : ''}`,
            label: (c) => (c.raw == null ? null : `${c.dataset.label}: ${nf(c.raw, 0)}`),
            footer: (items) => { const s = items.reduce((x, i) => x + (i.raw || 0), 0); return s ? `${t('histProdTotal')}: ${nf(s, 0)} ${t('kboed')}` : ''; },
          } },
        },
      },
    }));
  }

  // Short company names for narrow columns: legal suffixes and country names go (Harbour Energy Norge AS → Harbour,
  // ConocoPhillips Skandinavia AS → ConocoPhillips, OMV (Norge) AS → OMV); the brand stays (Vår Energi, Aker BP).
  const SHORT_NAMES = { 'A/S Norske Shell': 'Shell' };
  const shortCompany = (n) => {
    if (SHORT_NAMES[n]) return SHORT_NAMES[n];
    let s = n, prev;
    do { prev = s; s = s.replace(/ (ASA|AS|AB|Limited|Ltd)$/, '').replace(/ (Norge|Norway|Skandinavia|\(Norge\)|EP Norge|E&P Norge|E&P UK|UK|Energy|Petroleum)$/, ''); } while (s !== prev);
    return s;
  };

  function drawMap() {
    const box = $('#map');
    if (!box || !window.L) return;
    map = L.map(box, { zoomControl: true, scrollWheelZoom: false, attributionControl: true, minZoom: 3, maxZoom: 9, zoomSnap: 0.5,
      maxBounds: [[46, -30], [83, 50]] }).setView([65.2, 9], 4);
    map.attributionControl.setPrefix(false);
    if (state.coast) {
      L.geoJSON(state.coast, { interactive: false, style: { stroke: false, fillColor: COLORS.land, fillOpacity: 1 } }).addTo(map);
    }
    map.attributionControl.addAttribution('<a href="https://www.naturalearthdata.com" target="_blank" rel="noopener">Natural Earth</a> · Sodir');
    const seaLabel = (latlng, key) => L.marker(latlng, { interactive: false, keyboard: false, icon: L.divIcon({ className: 'sea-label', html: esc(tmap('area', key)), iconSize: [140, 16], iconAnchor: [70, 8] }) }).addTo(map);
    seaLabel([56.4, -0.6], 'North sea'); seaLabel([68.2, 0.5], 'Norwegian sea'); seaLabel([74.2, 30], 'Barents sea');
    const maxNpv = Math.max(...state.data.fields.map((f) => state.vals.get(f.slug).npv));
    const fields = [...state.data.fields].filter((f) => f.lat).sort((a, b) => state.vals.get(b.slug).npv - state.vals.get(a.slug).npv);
    map.fitBounds(L.latLngBounds(fields.map((f) => [f.lat, f.lon])), { padding: [28, 28], maxZoom: 5 });
    for (const f of fields) {
      const v = state.vals.get(f.slug);
      const r = v.npv > 0 ? 4 + 26 * Math.sqrt(v.npv / maxNpv) : 3;
      const c = hcColor(f);
      const m = L.circleMarker([f.lat, f.lon], { radius: r, color: c, weight: 1.2, opacity: 0.95, fillColor: c, fillOpacity: f.status === 'Shut down' ? 0.25 : 0.5 }).addTo(map);
      m.bindTooltip(`<strong>${esc(f.name)}</strong><br>${esc(tmap('status', f.status))}<br>${money(v.npv)}`, { className: 'fv-tip', direction: 'top', offset: [0, -r] });
      m.on('click', () => { location.hash = `#/felt/${f.slug}`; });
    }
  }

  // ----- picker (searchable combobox) -----
  function picker(el, items, placeholder, onPick, listId = 'pick-list') {
    el.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
      <input type="search" placeholder="${esc(placeholder)}" aria-label="${esc(placeholder)}" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="${listId}">
      <div class="picker-list" id="${listId}" role="listbox" hidden></div>`;
    const input = $('input', el), list = $('.picker-list', el);
    let hi = 0, shown = [];
    const fold = (s) => s.toLowerCase().replace(/æ/g, 'ae').replace(/ø/g, 'o').replace(/å/g, 'a').normalize('NFKD').replace(/[̀-ͯ]/g, '');
    const draw = () => {
      const q = fold(input.value.trim());
      // matches at the start of the name (or a word) rank first; æøå match ae/o/a too
      const sc = (s) => { const n = fold(s); if (!q) return 1; if (n.startsWith(q)) return 3; if (n.includes(' ' + q)) return 2; return n.includes(q) ? 1 : 0; };
      const score = (i) => Math.max(sc(i.name), i.alt ? sc(i.alt) : 0); // alt: another name to match on (a discovery's well code)
      shown = items.map((i) => [i, score(i)]).filter(([, s]) => s > 0).sort((a, b) => b[1] - a[1]).map(([i]) => i).slice(0, 60);
      list.innerHTML = shown.map((i, n) => `<button type="button" role="option" data-n="${n}" class="${n === hi ? 'hi' : ''}"><span>${esc(i.name)}</span><span class="sub">${esc(i.sub || '')}</span></button>`).join('') || `<div class="empty">–</div>`;
      list.hidden = false; input.setAttribute('aria-expanded', 'true');
    };
    const close = () => { list.hidden = true; input.setAttribute('aria-expanded', 'false'); };
    input.addEventListener('focus', () => { hi = 0; draw(); });
    input.addEventListener('input', () => { hi = 0; draw(); });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { hi = Math.min(hi + 1, shown.length - 1); draw(); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { hi = Math.max(hi - 1, 0); draw(); e.preventDefault(); }
      else if (e.key === 'Enter' && shown[hi]) { onPick(shown[hi]); close(); }
      else if (e.key === 'Escape') { close(); input.blur(); }
    });
    list.addEventListener('mousedown', (e) => { const b = e.target.closest('button'); if (b) { e.preventDefault(); onPick(shown[+b.dataset.n]); close(); } });
    input.addEventListener('blur', () => setTimeout(close, 120));
  }

  function explorerHead(mode) {
    return `<div class="explorer-head">
      <div class="seg seg-toggle" id="mode-toggle" data-current="${mode}" role="group" aria-label="Modus">
        <button type="button" data-mode="field" class="${mode === 'field' ? 'on' : ''}">${t('modeField')}</button>
        <button type="button" data-mode="company" class="${mode === 'company' ? 'on' : ''}">${t('modeCompany')}</button>
      </div>
      <div class="picker" id="picker"></div>
    </div>`;
  }
  function wireExplorer(el, mode) {
    // Two-way toggle: a click anywhere in the box switches to the other mode
    $('#mode-toggle', el).addEventListener('click', () => {
      location.hash = mode === 'field' ? `#/selskap/${state.lastCompany}` : `#/felt/${state.lastField}`;
    });
    if (mode === 'field') {
      const items = state.data.fields.map((f) => ({ name: f.name, sub: tmap('area', f.area), slug: f.slug })).sort((a, b) => a.name.localeCompare(b.name, 'nb'));
      picker($('#picker', el), items, t('searchField'), (i) => { location.hash = `#/felt/${i.slug}`; });
    } else {
      const items = state.companies.map((c) => ({ name: c.name, sub: `${c.fields} ${t('nFields').toLowerCase()}`, slug: c.slug }));
      picker($('#picker', el), items, t('searchCompany'), (i) => { location.hash = `#/selskap/${i.slug}`; });
    }
  }

  // ----- field view -----
  function shareOf(f) {
    const sel = state.shares[f.slug] || { type: 'gross' };
    if (sel.type === 'owner') { const o = f.owners.find((x) => x[0] === sel.company); return { ...sel, pct: o ? o[1] : 100 }; }
    if (sel.type === 'custom') return sel;
    return { type: 'gross', pct: 100 };
  }

  // "Basis: 4 large steel platforms, 13 subsea templates · 81 open wells · fixed opex USD 205 m/yr · decommissioning USD 2.2 bn"
  function facBasisText(f, v) {
    const p = f.fac, o = p.own;
    const parts = ['gbs', 'steelLarge', 'steelSmall', 'floater', 'onshore', 'template'].filter((k) => o[k] > 0).map((k) => `${o[k]} ${t('fac_' + k, o[k])}`);
    const fo = V.facilityOpex(f), fd = V.facilityDecom(f);
    const wells = p.wells.platform + p.wells.subsea;
    return t('facBasis', parts.join(', ') || t('facNone'), wells, p.tieback ? (p.host ? t('facTieHost', p.host) : t('facTie')) : '',
      fo ? money(fo.fixed) : '–', fd != null ? money(Math.max(fd, 0.5 * (f.rec ? f.rec.oe * BOE : 0))) : '–');
  }

  function viewField(el, slug) {
    const f = fieldBySlug(slug);
    if (!f) return viewNotFound(el);
    state.lastField = slug; store.set('lastField', slug);
    const v = state.vals.get(slug);
    const sh = shareOf(f), k = sh.pct / 100;
    const y = state.data.lastFullYear;
    const ov = state.overrides[slug] || {};
    const statusCls = f.status === 'Producing' ? 'prod' : f.status === 'Shut down' ? 'shut' : 'appr';
    const note = v.kind === 'none' ? t('noValue') : v.kind === 'new' ? t('newField') : v.kind === 'ramp' ? t('rampField')
      : v.kind === 'plateau' ? t('plateauNote', nf(kboed(v.plateauRate), 0), v.plateauYears, v.plateauEnd, t('plateauSrc_' + v.plateauSource), nf(v.decline * 100, 1), nf(v.impliedGrowth, 2))
      : v.kind === 'decline' ? [f.outlook && f.outlook.plateau === 'off' ? t('offPlateauNote') : '', declineNote(v)].filter(Boolean).join(' ')
      : f.outlook && f.outlook.plateau === 'off' ? t('offPlateauNote') : '';
    const shareOptions = [`<option value="gross"${sh.type === 'gross' ? ' selected' : ''}>${t('gross100')}</option>`]
      .concat(f.owners.map(([c, s]) => `<option value="owner:${esc(c)}"${sh.type === 'owner' && sh.company === c ? ' selected' : ''}>${esc(c)} – ${pct(s, 2)}</option>`))
      .concat([`<option value="custom"${sh.type === 'custom' ? ' selected' : ''}>${sh.type === 'custom' ? `${t('custom').replace(' …', '')}: ${pct(sh.pct, 2)}` : t('custom')}</option>`]).join('');
    const recBoe = f.rec ? f.rec.oe * BOE : 0;
    const facDec = V.facilityDecom(f);
    const decomAutoBoe = facDec != null && recBoe > 0 ? Math.max(facDec, 0.5 * recBoe) / recBoe : V.DEFAULTS.decomPerBoe;
    const locField = { key: 'f:' + f.slug, name: f.name, lat: f.lat, lon: f.lon, hc: f.hc, area: f.area };
    el.innerHTML = explorerHead('field') + `
      <div class="title-row">
        <div>
          <h1>${esc(f.name)}</h1>
          <div class="tags">
            <span class="tag ${statusCls}">${esc(tmap('status', f.status))}</span>
            <span class="tag">${esc(tmap('area', f.area))}</span>
            <span class="tag">${esc(tmap('hc', f.hc))}</span>
            ${v.kind === 'plateau' ? `<span class="tag plat">${t('plateauTag', v.plateauEnd)}</span>` : ''}
            <span class="tag">${t('operator')}: ${esc(f.operator)}</span>
            ${f.discovered ? `<span class="tag">${t('discovered')} ${f.discovered}</span>` : ''}
            ${f.parts ? `<span class="tag">${t('partsOf')}: ${f.parts.map((p) => `<a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.name)}</a>`).join(', ')}</span>`
              : `<a class="tag" href="${esc(f.url)}" target="_blank" rel="noopener">${t('sodirLink')}</a>`}
          </div>
        </div>
        <label class="share-pick">${t('valueFor')} <select id="share">${shareOptions}</select></label>
      </div>
      <div class="kpis k6">
        <div class="kpi hl"><div class="l">${t('fieldValue')}${k < 1 ? ` (${pct(sh.pct, 1)})` : ''}</div><div class="v">${money(v.npv * k)}</div><div class="s">${perBoe(v.npv, v.remBoe)} ${t('perBoe')}</div></div>
        <div class="kpi"><div class="l">${t('remaining')}</div><div class="v">${nf(v.remBoe * k, v.remBoe * k < 10 ? 1 : 0)}</div><div class="s">${t('mmboe')}${f.resYear ? ` · Sodir ${f.resYear}` : ''}${v.cum > 0 ? ` · ${t('modelProd', nf(v.cum * k, v.cum * k < 10 ? 1 : 0), nf(v.impliedGrowth, 2))}` : ''}</div></div>
        <div class="kpi"><div class="l">${t('production', y)}</div><div class="v">${nf(kboed(v.q0 * k), 1)}</div><div class="s">${t('kboed')}</div></div>
        <div class="kpi"><div class="l">${t('lifetime')}</div><div class="v">${v.endYear || '–'}</div><div class="s">${t('lifetimeSub')}</div></div>
        <div class="kpi"><div class="l">${t('taxState')}</div><div class="v">${money(v.taxPv * k)}</div><div class="s">${t('taxSub')}</div></div>
        <div class="kpi"><div class="l">${t('kpiGross')}</div><div class="v">${money(v.grossValue * k)}</div><div class="s">$${nf(v.price, 1)}/boe</div></div>
      </div>
      ${note ? `<p class="model-note">${note}</p>` : ''}
      ${f.statusText ? (state.lang === 'nb' && f.statusTextNb
        ? `<figure class="sodir-status"><figcaption>${t('sodirStatusNb')}</figcaption><blockquote lang="nb">${esc(f.statusTextNb)}</blockquote></figure>`
        : `<figure class="sodir-status"><figcaption>${t('sodirStatus')}</figcaption><blockquote lang="en">${esc(f.statusText)}</blockquote></figure>`) : ''}
      ${locCard(locField)}
      <div class="grid g-2 section-gap">
        <div class="card"><div class="card-head"><h2>${t('prodChart')}</h2><span class="muted">${t('prodChartSub')}</span></div><div class="chart-box"><canvas id="c-prod"></canvas></div></div>
        <div class="card"><div class="card-head"><h2>${t('cfChart')}</h2><span class="muted">${t('cfChartSub', state.cur)}</span></div><div class="chart-box"><canvas id="c-cf"></canvas></div></div>
      </div>
      ${v.kind !== 'none' || f.prod.some((p) => p[5] > 0) ? `<div class="card section-gap">
        <div class="card-head"><h2>${t('cumChart')}</h2><span class="muted">${t('cumChartSub')}</span></div>
        <div class="chart-box" style="height:320px"><canvas id="c-cum"></canvas></div>
      </div>` : ''}
      ${lifeCard(f, k)}
      <div class="grid g-2 section-gap">
        <div class="card">
          <div class="card-head"><h2>${t('owners')}</h2></div>
          <div class="tbl-wrap"><table><thead><tr><th>${t('company')}</th><th class="r">${t('share')}</th><th class="r">${t('value')}</th></tr></thead><tbody>
          ${f.owners.map(([c, s]) => `<tr class="link" data-href="#/selskap/${slugify(c)}"><td><a href="#/selskap/${slugify(c)}">${esc(c)}</a>${c === f.operator ? ` <span class="tag">${t('operator')}</span>` : ''}</td><td class="r">${pct(s, 2)}</td><td class="r">${money(v.npv * s / 100)}</td></tr>`).join('')}
          </tbody></table></div>
        </div>
        <div class="card">
          <div class="card-head"><h2>${t('fieldAssumptions')}</h2><button type="button" class="reset" id="ov-reset">${t('resetField')}</button></div>
          <div class="ov">
            <div><label for="ov-opex">${t('opexBoe')}</label><input id="ov-opex" type="number" min="0" max="60" step="0.5" value="${ov.opexBoe ?? ''}" placeholder="${nf(v.opexBoe, 1)}"><div class="auto">${t('auto')}: ${nf(ov.opexBoe != null ? (V.facilityOpex(f) ? Math.min(V.facilityOpex(f).fixed + V.facilityOpex(f).variable * Math.max(v.q0, 0.01), v.opexCap) / Math.max(v.q0, 0.01) : V.OPEX_BY_TYPE[f.hc] ?? 10) : v.opexBoe, 1)}${v.opexBasis === 'facilities' ? ` (${t('basisFac')})` : ''}</div></div>
            <div><label for="ov-capex">${t('capexBoe')}</label><input id="ov-capex" type="number" min="0" max="60" step="0.5" value="${ov.capexBoe ?? ''}" placeholder="${nf(v.capexBoe, 1)}"><div class="auto">${t('auto')}: ${nf(ov.capexBoe != null ? V.valueField(f, state.a, state.data.lastFullYear, { ...ov, capexBoe: undefined }).capexBoe : v.capexBoe, 1)}${v.invExp && v.capexBasis !== 'history' ? ` (${t('basisSodirInv', nf(v.invExp.mnok / 1000, 1))})` : ''}</div></div>
            <div><label for="ov-dec">${t('declineRate')}</label><input id="ov-dec" type="number" min="0" max="60" step="0.5" value="${ov.decline != null ? nf(ov.decline * 100, 1).replace(',', '.') : ''}" placeholder="${nf(v.decline * 100, 1)}"><div class="auto">${t('autoDecl', nf(v.decline * 100, 1))}</div></div>
            <div><label for="ov-plat">${t('plateauYearsLbl')}</label><input id="ov-plat" type="number" min="0" max="30" step="1" value="${ov.plateauYears ?? ''}" placeholder="${v.plateauYears || 0}"><div class="auto">${t('auto')}: ${v.kind === 'plateau' && v.plateauSource !== 'user' ? t('plateauAuto', v.plateauYears) : '0'}</div></div>
            <div><label for="ov-decom">${t('decomBoe')}</label><input id="ov-decom" type="number" min="0" max="10" step="0.1" value="${ov.decomPerBoe ?? ''}" placeholder="${nf(decomAutoBoe, 1)}"><div class="auto">${t('auto')}: ${nf(decomAutoBoe, 1)}${V.facilityDecom(f) != null ? ` (${t('basisFac')})` : ''}</div></div>
          </div>
          ${f.fac ? `<p class="muted fac-basis">${facBasisText(f, v)} ${tipBtn(t('facTip'))}</p>` : ''}
          <details class="cf section-gap"><summary>${t('cashflowTable')}</summary>
            <div style="margin:12px 0"><button type="button" class="btn" id="csv">${t('exportCsv')}</button></div>
            <div class="tbl-wrap">${cashflowTable(v, k)}</div>
          </details>
        </div>
      </div>`;
    wireExplorer(el, 'field');
    $('#share', el).addEventListener('change', (e) => {
      const val = e.target.value;
      if (val === 'gross') state.shares[slug] = { type: 'gross' };
      else if (val === 'custom') {
        const p = parseFloat(String(prompt(t('customPrompt'), String(sh.pct)) || '').replace(',', '.'));
        if (Number.isFinite(p) && p >= 0 && p <= 100) state.shares[slug] = { type: 'custom', pct: p };
      } else state.shares[slug] = { type: 'owner', company: val.slice(6) };
      route({ keepScroll: true });
    });
    $$('tr.link', el).forEach((tr) => tr.addEventListener('click', (e) => { if (!e.target.closest('a')) location.hash = tr.dataset.href; }));
    const setOv = (key, raw, scale = 1) => {
      const o = { ...(state.overrides[slug] || {}) };
      const n = parseFloat(String(raw).replace(',', '.'));
      if (raw === '' || !Number.isFinite(n)) delete o[key]; else o[key] = n * scale;
      if (Object.keys(o).length) state.overrides[slug] = o; else delete state.overrides[slug];
      store.set('ov', state.overrides); recompute(); route({ keepScroll: true });
    };
    $('#ov-opex', el).addEventListener('change', (e) => setOv('opexBoe', e.target.value));
    $('#ov-capex', el).addEventListener('change', (e) => setOv('capexBoe', e.target.value));
    $('#ov-dec', el).addEventListener('change', (e) => setOv('decline', e.target.value, 0.01));
    $('#ov-decom', el).addEventListener('change', (e) => setOv('decomPerBoe', e.target.value));
    $('#ov-plat', el).addEventListener('change', (e) => setOv('plateauYears', e.target.value));
    $('#ov-reset', el).addEventListener('click', () => { delete state.overrides[slug]; store.set('ov', state.overrides); recompute(); route({ keepScroll: true }); });
    $('#csv', el).addEventListener('click', () => downloadCsv(f, v, k));
    drawFieldCharts(f, v, k);
    drawLocMap(locField);
  }

  // Explains how the decline rate was chosen for a field in ordinary decline
  function declineNote(v) {
    const p = (x) => (x == null ? '–' : nf(x * 100, 1));
    // Production that has risen over the last five years is described as a rise, not as a negative decline
    const rise = v.declineBasis === 'capLow' && v.observedDecline != null && v.observedDecline < 0;
    const args = [p(v.decline), p(rise ? -v.observedDecline : v.observedDecline), p(v.dLow), p(v.dHigh), nf(v.reserveGrowth, 1), nf(v.impliedGrowth, 2)];
    return t('declNote_' + (rise ? 'capLowRise' : v.declineBasis || 'reserves'), ...args);
  }

  function lifeCard(f, k) {
    if (!state.hist) return '';
    const h = V.valueHistory(f, state.hist, state.a, state.data.lastFullYear, { ...(state.overrides[f.slug] || {}), tiebacks: V.tiebacksOf(f, state.data.fields) });
    if (!h) return '';
    return `<div class="card section-gap">
      <div class="card-head"><h2>${t('lifeCard')}</h2><a href="#/historisk">${t('lifeMore')}</a></div>
      <div class="life-grid">
        <div><div class="l">${t('lifeStart')}</div><div class="v">${h.startYear}</div></div>
        <div><div class="l">${t('colLifeProd')}</div><div class="v">${nf(h.prodTotal * k, 0)}</div></div>
        <div><div class="l">${t('colCapexReal')}</div><div class="v">${money(h.capex * k)}</div></div>
        <div><div class="l">${t('lifePre')}</div><div class="v ${h.pre < 0 ? 'neg' : ''}">${money(h.pre * k)}</div></div>
        <div><div class="l">${t('lifeOrig')}</div><div class="v ${h.npvPost < 0 ? 'neg' : ''}">${money(h.npvPost * k)}</div></div>
        <div><div class="l">${t('lifeIrr')}</div><div class="v">${irrText(h.irr)}</div></div>
      </div></div>`;
  }

  function cashflowTable(v, k) {
    if (!v.years.length) return `<p class="muted">–</p>`;
    const c = (x) => nf(toCur(x * k), 0);
    return `<table><thead><tr><th>${t('year')}</th><th class="r">${t('prodCol')}</th><th class="r">${t('revenue')}</th><th class="r">${t('opex')}</th><th class="r">${t('capex')}</th><th class="r">${t('tax')}</th><th class="r">${t('fcf')}</th><th class="r">${t('pv')}</th></tr></thead><tbody>
      ${v.years.map((r) => `<tr><td>${r.year}${r.decom ? ` (${t('decom').toLowerCase()})` : ''}</td><td class="r">${nf(r.q * k, 2)}</td><td class="r">${c(r.rev)}</td><td class="r">${c(r.opex)}</td><td class="r">${c(r.capex + (r.decom || 0))}</td><td class="r">${c(r.tax)}</td><td class="r ${r.fcf < 0 ? 'neg' : ''}">${c(r.fcf)}</td><td class="r">${c(r.pv)}</td></tr>`).join('')}
      </tbody></table>`;
  }

  function downloadCsv(f, v, k) {
    const head = ['year', 'production_mmboe', 'revenue', 'opex', 'capex', 'decommissioning', 'tax', 'cash_flow', 'present_value'];
    const rows = v.years.map((r) => [r.year, (r.q * k).toFixed(3), ...[r.rev, r.opex, r.capex, r.decom || 0, r.tax, r.fcf, r.pv].map((x) => (toCur(x * k)).toFixed(1))]);
    const meta = `# Feltverdi.no – ${f.name} – ${state.cur} million (real) – share ${(k * 100).toFixed(2)}% – Brent ${state.a.brent}, gas USD ${gasUsd(state.a.gasEur).toFixed(1)}/boe (EUR ${state.a.gasEur.toFixed(1)}/MWh), USDNOK ${state.a.usdnok}, discount ${(state.a.discount * 100).toFixed(1)}%`;
    const csv = [meta, head.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `feltverdi-${f.slug}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // Whole-life chart: cumulative production (MMboe, left) + annual rate (kboe/d, right), history and forecast
  function drawCumChart(f, v, k) {
    const canvas = $('#c-cum');
    if (!canvas || !window.Chart) return;
    const y0 = state.data.lastFullYear;
    const hist = f.prod.filter((p) => p[0] <= y0 && p[5] > 0);
    const fc = v.years.filter((r) => r.q > 0);
    if (!hist.length && !fc.length) return;
    const first = hist.length ? hist[0][0] : fc[0].year;
    const last = fc.length ? fc[fc.length - 1].year : y0;
    const labels = []; for (let y = first; y <= last; y++) labels.push(y);
    const histQ = new Map(hist.map((p) => [p[0], p[5] * BOE * k]));   // MMboe per year
    const fcQ = new Map(fc.map((r) => [r.year, r.q * k]));
    let c = 0; const cumHist = [], cumFc = [];
    for (const y of labels) {
      if (y <= y0) { c += histQ.get(y) || 0; cumHist.push(c); cumFc.push(y === y0 ? c : null); }
      else { c += fcQ.get(y) || 0; cumHist.push(null); cumFc.push(c); }
    }
    if (!hist.length) cumFc[0] = cumFc[0] ?? 0;
    const rateHist = labels.map((y) => (y <= y0 && histQ.has(y) ? kboed(histQ.get(y)) : null));
    const rateFc = labels.map((y) => (y > y0 && fcQ.has(y) ? kboed(fcQ.get(y)) : null));
    const sodirTotal = f.rec ? f.rec.oe * BOE * k : null;
    const datasets = [
      { type: 'bar', label: t('cumRateHist'), data: rateHist, backgroundColor: color(COLORS.text, 0.28), borderRadius: 2, yAxisID: 'y1', order: 3 },
      { type: 'bar', label: t('cumRateFc'), data: rateFc, backgroundColor: COLORS.accentSoft, borderColor: COLORS.accent, borderWidth: 1, borderRadius: 2, yAxisID: 'y1', order: 3 },
      { type: 'line', label: t('cumHist'), data: cumHist, borderColor: COLORS.ink, backgroundColor: color(COLORS.ink, 0.06), fill: true, borderWidth: 2.5, pointRadius: 0, tension: 0.15, yAxisID: 'y', order: 1 },
      { type: 'line', label: t('cumFc'), data: cumFc, borderColor: COLORS.accent, borderDash: [6, 4], borderWidth: 2.5, pointRadius: 0, tension: 0.15, yAxisID: 'y', order: 1 },
    ];
    if (sodirTotal) datasets.push({ type: 'line', label: t('cumSodir'), data: labels.map(() => sodirTotal), borderColor: COLORS.oil, borderDash: [2, 4], borderWidth: 1.5, pointRadius: 0, yAxisID: 'y', order: 2 });
    charts.push(new Chart(canvas, {
      data: { labels, datasets },
      options: {
        maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
        scales: {
          x: { stacked: true, grid: { display: false }, ticks: yearTicks() },
          y: { beginAtZero: true, title: { display: true, text: t('mmboe') }, ticks: { callback: (x) => nf(x) } },
          y1: { position: 'right', beginAtZero: true, stacked: true, grid: { display: false }, title: { display: true, text: t('kboed') }, ticks: { callback: (x) => nf(x) } },
        },
        plugins: { tooltip: { callbacks: { label: (ctx) => ctx.raw == null ? null : `${ctx.dataset.label}: ${nf(ctx.raw, ctx.dataset.yAxisID === 'y1' ? 1 : 0)} ${ctx.dataset.yAxisID === 'y1' ? t('kboed') : t('mmboe')}` } } },
      },
    }));
  }
  // Colour with alpha from a CSS colour string (hex or rgb[a])
  function color(c, a) {
    if (!c) return `rgba(128,128,128,${a})`;
    if (c.startsWith('#')) { const h = c.length === 4 ? c.slice(1).split('').map((x) => x + x).join('') : c.slice(1, 7); const n = parseInt(h, 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; }
    const m = c.match(/rgba?\(([^)]+)\)/); if (m) { const p = m[1].split(',').map((s) => s.trim()); return `rgba(${p[0]},${p[1]},${p[2]},${a})`; }
    return c;
  }

  function drawFieldCharts(f, v, k) {
    if (!window.Chart) return;
    const y0 = state.data.lastFullYear;
    const hist = f.prod.filter((p) => p[0] >= y0 - 19);
    const fc = v.years.filter((r) => r.q > 0);
    const lastY = Math.max(y0, ...fc.map((r) => r.year));
    const labels = []; for (let y = (hist[0] ? hist[0][0] : y0 - 5); y <= Math.min(lastY, y0 + 30); y++) labels.push(y);
    const at = (y) => hist.find((p) => p[0] === y);
    const conv = (sm3) => sm3 * BOE * 1000 / 365 * k;
    const ds = (label, idx, color) => ({ type: 'bar', label, data: labels.map((y) => { const p = at(y); return p ? conv(idx(p)) : null; }), backgroundColor: color, borderRadius: 3, stack: 'h' });
    const fcLine = labels.map((y) => { const r = fc.find((x) => x.year === y); if (r) return kboed(r.q * k); if (y === y0) { const p = at(y); return p ? conv(p[5]) : null; } return null; });
    charts.push(new Chart($('#c-prod'), {
      data: {
        labels,
        datasets: [
          ds(t('oil'), (p) => p[1] + p[4], COLORS.oil),
          ds(t('gasProd'), (p) => p[2], COLORS.gas),
          ds(t('ngl'), (p) => p[3], COLORS.ngl),
          { type: 'line', label: t('forecast'), data: fcLine, borderColor: COLORS.accent, backgroundColor: COLORS.accentSoft, borderDash: [6, 4], borderWidth: 2, pointRadius: 0, fill: true, tension: 0.25, spanGaps: false },
        ],
      },
      options: {
        maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
        scales: { x: { stacked: true, grid: { display: false }, ticks: yearTicks() }, y: { stacked: true, beginAtZero: true, ticks: { callback: (x) => nf(x) } } },
        plugins: { tooltip: { callbacks: { label: (c) => c.raw == null ? null : `${c.dataset.label}: ${nf(c.raw, 1)}` } } },
      },
    }));
    drawCumChart(f, v, k);
    const cf = v.years;
    let cum = 0;
    const cumPv = cf.map((r) => { cum += r.pv * k; return toCur(cum); });
    charts.push(new Chart($('#c-cf'), {
      data: {
        labels: cf.map((r) => r.year),
        datasets: [
          { type: 'bar', label: t('fcf'), data: cf.map((r) => toCur(r.fcf * k)), backgroundColor: cf.map((r) => (r.fcf < 0 ? COLORS.neg : COLORS.gas)), borderRadius: 2, yAxisID: 'y' },
          { type: 'line', label: t('cumPv'), data: cumPv, borderColor: COLORS.accent, borderWidth: 2, pointRadius: 0, tension: 0.25, yAxisID: 'y1' },
        ],
      },
      options: {
        maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
        scales: {
          x: { grid: { display: false }, ticks: yearTicks() },
          y: { ticks: { callback: (x) => nf(x) } },
          y1: { position: 'right', grid: { display: false }, ticks: { callback: (x) => nf(x) } },
        },
        plugins: { tooltip: { callbacks: { label: (c) => `${c.dataset.label}: ${nf(c.raw, 0)}`, afterLabel: (c) => (c.datasetIndex === 0 ? negCfLines(cfEnd(cf, c.dataIndex), (x) => `${nf(toCur(x * k), 0)} ${t('mn')} ${state.cur}`) : []) } } },
      },
    }));
  }

  // ----- company view -----
  function viewCompany(el, slug) {
    const c = companyBySlug(slug);
    if (!c) return viewNotFound(el);
    state.lastCompany = slug; store.set('lastCompany', slug);
    const r = companyValue(c.name);
    const shelf = totals().npv;
    const y = state.data.lastFullYear;
    el.innerHTML = explorerHead('company') + `
      <div class="title-row"><div><h1>${esc(c.name)}</h1>
        <div class="tags"><span class="tag">${r.rows.length} ${t('nFields').toLowerCase()}</span>${r.operated ? `<span class="tag prod">${t('operated', r.operated)}</span>` : ''}</div></div></div>
      <div class="kpis k6">
        <div class="kpi hl"><div class="l">${t('companyValue')}</div><div class="v">${money(r.total)}</div><div class="s">${r.finds.length && Math.abs(r.fieldsNpv) < 0.5 ? t('compOnlyFinds', money(r.findsNpv)) : r.finds.length ? t('compValueSplit', money(r.fieldsNpv), money(r.findsNpv)) : `${pct(r.npv / shelf * 100, 1)} ${state.lang === 'nb' ? 'av sokkelen' : 'of the shelf'}`}</div></div>
        <div class="kpi"><div class="l">${t('netProd', y)}</div><div class="v">${nf(kboed(r.q0), 0)}</div><div class="s">${t('kboed')}</div></div>
        <div class="kpi"><div class="l">${t('netRem')}</div><div class="v">${nf(r.remBoe, 0)}</div><div class="s">${t('mmboe')}</div></div>
        <div class="kpi"><div class="l">${t('perBoeNet')}</div><div class="v">${perBoe(r.npv, r.remBoe)}</div><div class="s">${t('net')}</div></div>
        <div class="kpi"><div class="l">${t('nFields')}</div><div class="v">${r.rows.length}</div><div class="s">${t('operated', r.operated)}</div></div>
        <div class="kpi"><div class="l">${t('taxState')}</div><div class="v">${money(r.rows.reduce((s, x) => s + x.v.taxPv * x.share / 100, 0))}</div><div class="s">${t('taxSub')}</div></div>
      </div>
      <p class="model-note">${t('compNote')}</p>
      <div class="grid g-2 section-gap">
        <div class="card"><div class="card-head"><h2>${t('topContrib')}</h2><span class="muted">${state.cur} ${t('mn')}</span></div><div class="chart-box" style="height:${Math.max(220, Math.min(12, r.rows.length) * 30 + 40)}px"><canvas id="c-comp"></canvas></div></div>
        <div class="card"><div class="card-head"><h2>${t('byArea')}</h2></div>${barsHtml(groupBy(r.rows, (x) => x.field.area, (x) => x.npv).map(([k, v]) => ({ name: tmap('area', k), value: v })))}
          <div class="card-head section-gap"><h2>${t('byHc')}</h2></div>${barsHtml(hcSplit(r.rows))}</div>
      </div>
      ${r.finds.length ? `<div class="card section-gap">
        <div class="card-head"><h2>${t('findsOwned')}</h2><span class="muted">${t('findsOwnedSub', r.finds.length, money(r.findsNpv))}</span></div>
        <div class="tbl-wrap"><table class="rank-tbl"><thead><tr><th class="col-name">${t('colFind')}</th><th class="col-area">${t('colArea')}</th><th class="col-status">${t('colStatus')}</th><th class="col-operator">${t('colOperator')}</th><th class="r">${t('share')}</th><th class="r col-rem">${t('colRes')}</th><th class="r">${t('colNpv')}</th></tr></thead><tbody>
        ${r.finds.map((x) => `<tr class="link" data-href="#/funn/${x.d.id}"><td class="col-name"><a href="#/funn/${x.d.id}">${esc(x.d.name)}</a></td><td class="col-area">${esc(tmap('area', x.d.area))}</td><td class="col-status">${esc((t('findStatus') || {})[x.d.status] || '')}</td><td class="col-operator">${x.operator ? `<span class="tag prod">${t('operator')}</span>` : esc(shortCompany(x.d.operator || '–'))}</td><td class="r">${pct(x.share, 2)}</td><td class="r col-rem">${nf(x.mmboe, 1)}</td><td class="r ${x.npv < 0 ? 'neg' : ''}">${money(x.npv, { bare: true })}</td></tr>`).join('')}
        </tbody></table></div>
      </div>` : ''}
      <div class="card section-gap">
        <div class="card-head"><h2>${t('fieldsOwned')}</h2></div>
        <div class="tbl-wrap"><table class="rank-tbl"><thead><tr><th class="col-name">${t('colField')}</th><th class="col-area">${t('colArea')}</th><th class="col-operator">${t('colOperator')}</th><th class="r">${t('share')}</th><th class="r col-rem">${t('colRem')}</th><th class="r col-prod">${t('colProd', y)}</th><th class="r">${t('colValue')}</th><th class="r col-hperboe">${t('colPerBoe')}</th></tr></thead><tbody>
        ${r.rows.map((x) => `<tr class="link" data-href="#/felt/${x.field.slug}"><td class="col-name"><a href="#/felt/${x.field.slug}">${esc(x.field.name)}</a></td><td class="col-area">${esc(tmap('area', x.field.area))}</td><td class="col-operator">${x.operator ? `<span class="tag prod">${t('operator')}</span>` : esc(shortCompany(x.field.operator))}</td><td class="r">${pct(x.share, 2)}</td><td class="r col-rem">${nf(x.remBoe, 1)}</td><td class="r col-prod">${nf(kboed(x.q0), 1)}</td><td class="r ${x.npv < 0 ? 'neg' : ''}">${money(x.npv, { bare: true })}</td><td class="r col-hperboe">${perBoe(x.npv, x.remBoe)}</td></tr>`).join('')}
        </tbody></table></div>
      </div>`;
    wireExplorer(el, 'company');
    $$('tr.link', el).forEach((tr) => tr.addEventListener('click', (e) => { if (!e.target.closest('a')) location.hash = tr.dataset.href; }));
    animateBars(el);
    if (window.Chart && r.rows.length) {
      const top = r.rows.slice(0, 12);
      charts.push(new Chart($('#c-comp'), {
        type: 'bar',
        data: { labels: top.map((x) => x.field.name), datasets: [{ label: t('value'), data: top.map((x) => toCur(x.npv)), backgroundColor: top.map((x) => hcColor(x.field)), borderRadius: 4 }] },
        options: { indexAxis: 'y', maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => money(top[c.dataIndex].npv) } } }, scales: { x: { ticks: { callback: (x) => nf(x) } }, y: { grid: { display: false } } }, onClick: (e, els) => { if (els[0]) location.hash = `#/felt/${top[els[0].index].field.slug}`; } },
      }));
    }
  }
  function groupBy(rows, key, val) {
    const m = new Map(); for (const r of rows) m.set(key(r), (m.get(key(r)) || 0) + val(r));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }
  function hcSplit(rows) {
    const p = V.prices({ ...V.DEFAULTS, ...state.a }); const g = { oil: 0, gas: 0, ngl: 0 };
    for (const r of rows) { g.oil += r.remBoe * r.v.mix.liquids * p.oil; g.gas += r.remBoe * r.v.mix.gas * p.gas; g.ngl += r.remBoe * r.v.mix.ngl * p.ngl; }
    return [{ name: t('gasProd'), value: g.gas, color: COLORS.gas }, { name: t('oil'), value: g.oil, color: COLORS.oil }, { name: t('ngl'), value: g.ngl, color: COLORS.ngl }];
  }

  // ----- rankings -----
  function viewRank(el) {
    const R = state.rank, y = state.data.lastFullYear;
    const tabs = `<div class="seg seg-toggle" id="rank-toggle" role="tablist"><button type="button" data-tab="fields" class="${R.tab === 'fields' ? 'on' : ''}">${t('rankFields')}</button><button type="button" data-tab="companies" class="${R.tab === 'companies' ? 'on' : ''}">${t('rankCompanies')}</button></div>`;
    let rows, cols;
    if (R.tab === 'fields') {
      rows = state.data.fields.map((f) => { const v = state.vals.get(f.slug); return { href: `#/felt/${f.slug}`, name: f.name, area: tmap('area', f.area), areaKey: f.area, status: tmap('status', f.status), statusKey: f.status, operator: shortCompany(f.operator), rem: v.remBoe, prod: kboed(v.q0), npv: v.npv, end: v.endYear || 0 }; })
        .filter((r) => (!R.q || r.name.toLowerCase().includes(R.q.toLowerCase())) && (!R.area || r.areaKey === R.area) && (!R.status || r.statusKey === R.status));
      cols = [['name', t('colField')], ['area', t('colArea')], ['status', t('colStatus')], ['operator', t('colOperator')], ['rem', t('colRem'), 'r'], ['prod', t('colProd', y), 'r'], ['npv', t('colValue'), 'r'], ['end', t('colEnd'), 'r']];
    } else {
      rows = state.companies.map((c) => { const v = companyValue(c.name); return { href: `#/selskap/${c.slug}`, name: c.name, fields: v.rows.length, operated: v.operated, finds: v.findsNpv, nFinds: v.finds.length, total: v.total, rem: v.remBoe, prod: kboed(v.q0), npv: v.npv }; })
        .filter((r) => (r.fields || r.nFinds) && (!R.q || r.name.toLowerCase().includes(R.q.toLowerCase())));
      cols = [['name', t('company')], ['fields', t('colFields'), 'r'], ['operated', t('operator'), 'r'], ['rem', t('colRem'), 'r'], ['prod', t('colProd', y), 'r'], ['npv', t('colValueFields'), 'r'], ['finds', t('colFinds'), 'r'], ['total', t('colTotal'), 'r']];
    }
    const sortKey = cols.some((c) => c[0] === R.sort) ? R.sort : R.tab === 'companies' ? 'total' : 'npv';
    rows.sort((a, b) => { const x = a[sortKey], z = b[sortKey]; const c = typeof x === 'string' ? x.localeCompare(z, 'nb') : x - z; return R.asc ? c : -c; });
    const cell = (r, k) => {
      if (k === 'name') return `<a href="${r.href}">${esc(r.name)}</a>`;
      if (k === 'finds') return r.nFinds ? `<span class="${r.finds < 0 ? 'neg' : ''}" title="${esc(t('nFindsTip', r.nFinds))}">${money(r.finds, { bare: true })}</span>` : '–';
      if (k === 'total') return `<strong class="${r.total < 0 ? 'neg' : ''}">${money(r.total, { bare: true })}</strong>`;
      if (k === 'npv') return `<span class="${r.npv < 0 ? 'neg' : ''}">${money(r.npv, { bare: true })}</span>`;
      if (k === 'rem') return nf(r.rem, 1);
      if (k === 'prod') return nf(r.prod, 1);
      if (k === 'end') return r.end || '–';
      return esc(String(r[k]));
    };
    el.innerHTML = `<div class="title-row"><h1>${t('rankTitle')}</h1>${tabs}</div>
      <div class="card">
        <div class="filters">
          <input type="search" id="rq" placeholder="${t('search')}" value="${esc(R.q)}" aria-label="${t('search')}">
          ${R.tab === 'fields' ? `<select id="ra" aria-label="${t('filterArea')}"><option value="">${t('filterArea')}</option>${['North sea', 'Norwegian sea', 'Barents sea'].map((a) => `<option value="${a}"${R.area === a ? ' selected' : ''}>${tmap('area', a)}</option>`).join('')}</select>
          <select id="rs" aria-label="${t('filterStatus')}"><option value="">${t('filterStatus')}</option>${['Producing', 'Approved for production', 'Shut down'].map((s) => `<option value="${s}"${R.status === s ? ' selected' : ''}>${tmap('status', s)}</option>`).join('')}</select>` : ''}
        </div>
        <div class="tbl-wrap"><table class="rank-tbl rank-${R.tab}"><thead><tr>${cols.map(([k, l, c]) => `<th class="sortable col-${k} ${c || ''} ${sortKey === k ? 'sorted' + (R.asc ? ' asc' : '') : ''}" data-sort="${k}" scope="col">${esc(l)}</th>`).join('')}</tr></thead>
        <tbody>${rows.map((r) => `<tr class="link" data-href="${r.href}">${cols.map(([k, , c]) => `<td class="col-${k} ${c || ''}">${cell(r, k)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${cols.length}" class="empty">–</td></tr>`}</tbody></table></div>
      </div>`;
    // Two-way toggle: a click anywhere in the box switches to the other tab (like NO/EN)
    $('#rank-toggle', el).addEventListener('click', () => { R.tab = R.tab === 'fields' ? 'companies' : 'fields'; R.sort = R.tab === 'companies' ? 'total' : 'npv'; R.asc = false; route(); });
    $$('th[data-sort]', el).forEach((th) => th.addEventListener('click', () => { const k = th.dataset.sort; if (R.sort === k) R.asc = !R.asc; else { R.sort = k; R.asc = ['name', 'area', 'status', 'operator'].includes(k); } route({ keepScroll: true }); }));
    const q = $('#rq', el); let tm;
    q.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(() => { R.q = q.value; route({ keepScroll: true, refocus: '#rq' }); }, 150); });
    if ($('#ra', el)) $('#ra', el).addEventListener('change', (e) => { R.area = e.target.value; route({ keepScroll: true }); });
    if ($('#rs', el)) $('#rs', el).addEventListener('change', (e) => { R.status = e.target.value; route({ keepScroll: true }); });
    $$('tr.link', el).forEach((tr) => tr.addEventListener('click', (e) => { if (!e.target.closest('a')) location.hash = tr.dataset.href; }));
  }

  // ----- new discoveries (no PDO yet): set up like Rangering -----
  function viewFinds(el) {
    if (!state.finds) { el.innerHTML = `<div class="empty">${t('loadError')}</div>`; return; }
    const R = state.frank || (state.frank = { sort: 'res', asc: false, q: '', area: '', status: '' });
    const all = state.finds.discoveries;
    // Net present value of each discovery with the current assumptions (valued as a field that has not started yet).
    const vals = state.findVals;
    const rows = all.map((d) => ({
      // Under the name: only the well code ("7324/8-1"), without the name Sodir repeats in brackets.
      d, name: d.name, well: (() => { const w = d.wellName.replace(/\s*\(.*\)$/, ''); return w !== d.name ? w.replace(` ${d.name}`, '') : ''; })(),
      area: tmap('area', d.area), areaKey: d.area,
      status: (t('findStatus') || {})[d.status] || d.status, statusKey: d.status, operator: shortCompany(d.operator || '–'),
      year: d.year || 0, hc: tmap('hc', d.hc || ''), res: d.mmboe ?? -1,
      concept: d.concept === 'tieback' ? t('conceptTie', d.host.name, d.host.km) : d.concept === 'standalone' ? t('conceptAlone') : '',
      cost: d.capex ? d.capex.usdM : -1,
      npv: vals.get(d.id)?.npv ?? -Infinity, first: vals.get(d.id)?.firstYear ?? null,
    })).filter((r) => (!R.q || `${r.name} ${r.well} ${r.operator}`.toLowerCase().includes(R.q.toLowerCase())) && (!R.area || r.areaKey === R.area) && (!R.status || r.statusKey === R.status));
    const cols = [['name', t('colFind')], ['area', t('colArea')], ['status', t('colStatus')], ['operator', t('colOperator')], ['res', t('colRes'), 'r'], ['concept', t('colConcept')], ['cost', t('colCost'), 'r'], ['npv', t('colNpv'), 'r']];
    const sortKey = cols.some((c) => c[0] === R.sort) ? R.sort : 'res';
    rows.sort((a, b) => { const x = a[sortKey], z = b[sortKey]; const c = typeof x === 'string' ? x.localeCompare(z, 'nb') : x - z; return R.asc ? c : -c; });
    const cell = (r, k) => {
      if (k === 'name') return `<a href="#/funn/${esc(r.d.id)}">${esc(r.name)}</a><span class="muted small find-well">${[r.well, r.year ? `${t('colFound').toLowerCase()} ${r.year}` : ''].filter(Boolean).map(esc).join(' · ')}</span>`;
      if (k === 'status') return `<span title="${esc((t('findStatusLong') || {})[r.statusKey] || '')}">${esc(r.status)}</span>`;
      if (k === 'concept' && r.d.concept === 'tieback') return `<span title="${esc(t('conceptTieLong'))}">${esc(r.concept)}</span>`;
      if (k === 'year') return r.year || '–';
      if (k === 'res') return r.res >= 0 ? nf(r.res, r.res < 10 ? 1 : 0) : `<span class="muted">${t('noEstimate')}</span>`;
      if (k === 'cost') return r.cost >= 0 ? `<span title="${esc(t('costRange', money(r.d.capex.low, { bare: true }), money(r.d.capex.high, { bare: true })))}">${money(r.cost, { bare: true })}</span>` : '–';
      if (k === 'npv') return Number.isFinite(r.npv) ? `<span class="${r.npv < 0 ? 'neg' : ''}" title="${esc(t('npvTip', r.first))}">${money(r.npv, { bare: true })}</span>` : '–';
      return esc(String(r[k] ?? ''));
    };
    const est = all.filter((d) => d.mmboe != null);
    const sumRes = est.reduce((s, d) => s + d.mmboe, 0);
    const sumCost = est.reduce((s, d) => s + (d.capex?.usdM || 0), 0);
    const sumNpv = [...vals.values()].reduce((s, v) => s + v.npv, 0);
    const nPos = [...vals.values()].filter((v) => v.npv > 0).length;
    const m = state.finds.model;
    // Next to the map: resources (all discoveries with an estimate) per sea area and per product, in million boe.
    // Sodir units → boe: oil, condensate and gas (bn Sm³ = mn Sm³ o.e.) × 6.29; NGL tonnes × 1.9 Sm³ o.e. per tonne.
    const BBL = 6.29; const sumBy = (f) => est.reduce((s, d) => s + (d.rec ? f(d.rec) || 0 : 0), 0);
    const byArea = ['North sea', 'Norwegian sea', 'Barents sea'].map((a) => {
      const ds = est.filter((d) => d.area === a);
      return { name: tmap('area', a), v: ds.reduce((s, d) => s + d.mmboe, 0), sub: t('findsNFinds', ds.length), color: COLORS.accent };
    });
    const byProduct = [
      { name: t('prodGas'), v: sumBy((r) => r.gas) * BBL, sub: t('unitBcm', nf(sumBy((r) => r.gas), 0)), color: COLORS.gas },
      { name: t('prodOilCond'), v: sumBy((r) => (r.oil || 0) + (r.cond || 0)) * BBL, sub: t('unitMcm', nf(sumBy((r) => (r.oil || 0) + (r.cond || 0)), 0)), color: COLORS.oil },
      { name: 'NGL', v: sumBy((r) => r.ngl) * 1.9 * BBL, sub: t('unitMt', nf(sumBy((r) => r.ngl), 1)), color: COLORS.ngl },
    ];
    const sideList = (items) => {
      const tot = items.reduce((s, i) => s + i.v, 0) || 1; const max = Math.max(...items.map((i) => i.v), 1);
      return `<div class="fs-list">${items.map((i) => `<div class="fs-row">
        <div class="fs-top"><span class="fs-name">${esc(i.name)}</span><span class="fs-val">${nf(i.v, 0)} <span class="muted">${pct(i.v / tot * 100, 0)}</span></span></div>
        <div class="fs-track"><div style="width:${(i.v / max * 100).toFixed(1)}%;background:${i.color}"></div></div>
        <div class="muted small">${esc(i.sub)}</div></div>`).join('')}</div>`;
    };
    el.innerHTML = `<div class="title-row"><div><h1>${t('findsTitle')}</h1><p class="lead">${t('findsLead')}</p></div></div>
      <div class="kpis">
        <div class="kpi"><div class="l">${t('findsKpiN')}</div><div class="v">${all.length}</div><div class="s">${t('findsKpiNSub', est.length)}</div></div>
        <div class="kpi"><div class="l">${t('findsKpiRes')}</div><div class="v">${nf(sumRes, 0)}</div><div class="s">${t('findsKpiResSub')}</div></div>
        <div class="kpi"><div class="l">${t('findsKpiCost')}</div><div class="v">${money(sumCost)}</div><div class="s">${t('findsKpiCostSub', perBoe(sumCost, sumRes))}</div></div>
        <div class="kpi hl"><div class="l">${t('findsKpiNpv')}</div><div class="v">${money(sumNpv)}</div><div class="s">${t('findsKpiNpvSub', nPos, vals.size, pct(state.a.discount * 100, 0), state.a.brent)}</div></div>
      </div>
      <div class="card section-gap">
        <div class="card-head"><h2>${t('findsMap')}</h2></div>
        <div class="finds-map-grid">
          <div><div id="finds-map" class="map finds-map" role="img" aria-label="${esc(t('findsMap'))}"></div>
            <div class="legend"><span><i class="dot" style="background:${COLORS.oil}"></i>${t('legOil')}</span><span><i class="dot" style="background:${COLORS.gas}"></i>${t('legGas')}</span><span><i class="dot" style="background:${COLORS.mixed}"></i>${t('legMixed')}</span><span><i class="dot" style="background:transparent;border:1px solid ${COLORS.text};opacity:.6"></i>${t('findsMapFields')}</span></div>
            <p class="muted small finds-map-sub">${t('findsMapSub')}</p></div>
          <aside class="finds-side">
            <h3>${t('findsByArea')}</h3><p class="muted small">${t('findsSideUnit')}</p>${sideList(byArea)}
            <h3>${t('findsByProduct')}</h3><p class="muted small">${t('findsSideUnit')}</p>${sideList(byProduct)}
            <p class="muted small fs-note">${t('findsSideNote', est.length, nf(sumRes, 0))}</p>
          </aside>
        </div>
      </div>
      <div class="card section-gap">
        <div class="filters">
          <input type="search" id="fq" placeholder="${t('search')}" value="${esc(R.q)}" aria-label="${t('search')}">
          <select id="fa" aria-label="${t('filterArea')}"><option value="">${t('filterArea')}</option>${['North sea', 'Norwegian sea', 'Barents sea'].map((a) => `<option value="${a}"${R.area === a ? ' selected' : ''}>${tmap('area', a)}</option>`).join('')}</select>
          <select id="fs" aria-label="${t('filterStatus')}"><option value="">${t('filterStatus')}</option>${Object.keys(t('findStatus')).map((s) => `<option value="${s}"${R.status === s ? ' selected' : ''}>${esc(t('findStatusLong')[s])}</option>`).join('')}</select>
        </div>
        <div class="tbl-wrap"><table class="rank-tbl finds-tbl"><thead><tr>${cols.map(([k, l, c]) => `<th class="sortable col-${k} ${c || ''} ${sortKey === k ? 'sorted' + (R.asc ? ' asc' : '') : ''}" data-sort="${k}" scope="col">${esc(l)}</th>`).join('')}</tr></thead>
        <tbody>${rows.map((r) => `<tr class="link" data-href="#/funn/${esc(r.d.id)}">${cols.map(([k, , c]) => `<td class="col-${k} ${c || ''}">${cell(r, k)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${cols.length}" class="empty">–</td></tr>`}</tbody></table></div>
      </div>
      <p class="muted small section-gap finds-method">${t('findsMethod', m.tieback, m.standalone)}</p>`;
    $$('th[data-sort]', el).forEach((th) => th.addEventListener('click', () => { const k = th.dataset.sort; if (R.sort === k) R.asc = !R.asc; else { R.sort = k; R.asc = ['name', 'area', 'status', 'operator', 'concept'].includes(k); } route({ keepScroll: true }); }));
    const q = $('#fq', el); let tm;
    q.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(() => { R.q = q.value; route({ keepScroll: true, refocus: '#fq' }); }, 150); });
    $('#fa', el).addEventListener('change', (e) => { R.area = e.target.value; route({ keepScroll: true }); });
    $('#fs', el).addEventListener('change', (e) => { R.status = e.target.value; route({ keepScroll: true }); });
    drawFindsMap(rows);
    $$('tr.link', el).forEach((tr) => tr.addEventListener('click', (e) => { if (!e.target.closest('a')) location.hash = tr.dataset.href; }));
  }

  // ----- one discovery: set up like a field page (value, profile, cash flow, owners, own assumptions) -----
  function findOv(id) { return state.findOv[id] || {}; }
  function viewFind(el, id) {
    const d = state.finds && state.finds.discoveries.find((x) => String(x.id) === String(id));
    if (!d) return viewNotFound(el);
    const ov = findOv(d.id);
    const v = V.valueDiscovery(d, state.a, state.data.lastFullYear, ov);
    const sel = state.findShares[d.id] || { type: 'gross' };
    const own = sel.type === 'owner' ? d.owners.find((o) => o[0] === sel.company) : null;
    const k = own ? own[1] / 100 : 1;
    const statusLong = (t('findStatusLong') || {})[d.status] || d.status;
    const concept = d.concept === 'tieback' ? t('conceptTieFull', d.host.name, d.host.km) : d.concept === 'standalone' ? t('conceptAlone') : '';
    const companyHref = (c) => { const s = slugify(c); return state.companies.some((x) => x.slug === s) ? `#/selskap/${s}` : null; };
    const shareOptions = [`<option value="gross"${sel.type === 'gross' ? ' selected' : ''}>${t('findGross')}</option>`]
      .concat(d.owners.map(([c, s]) => `<option value="owner:${esc(c)}"${own && own[0] === c ? ' selected' : ''}>${esc(c)} – ${pct(s, 2)}</option>`)).join('');
    const tags = `<div class="tags">
        <span class="tag appr">${esc(statusLong)}</span>
        <span class="tag">${esc(tmap('area', d.area))}</span>
        ${d.hc ? `<span class="tag">${esc(tmap('hc', d.hc))}</span>` : ''}
        ${d.operator ? `<span class="tag">${t('operator')}: ${esc(d.operator)}</span>` : ''}
        ${d.year ? `<span class="tag">${t('discovered')} ${d.year}</span>` : ''}
        <span class="tag">${esc(d.wellName)}${d.licence ? ` · ${t('licenceShort')} ${esc(d.licence)}` : ''}</span>
        ${concept ? `<span class="tag plat">${esc(concept)}</span>` : ''}
        <a class="tag" href="${esc(d.url)}" target="_blank" rel="noopener">${t('sodirLink')}</a>
      </div>`;
    const head = `<a class="back-link" href="#/funn">← ${t('findsTitle')}</a>
      <div class="title-row"><div><h1>${esc(d.name)}</h1>${tags}${d.note ? `<p class="muted small find-note">${esc(d.note[state.lang] || d.note.nb)}</p>` : ''}</div>
      ${d.owners.length ? `<label class="share-pick">${t('valueFor')} <select id="fshare">${shareOptions}</select></label>` : ''}</div>`;
    if (!v) {
      el.innerHTML = head + `<p class="model-note">${t('findNoEstimate')}</p>`;
      wireShare();
      return;
    }
    const prodYears = v.years.filter((r) => r.q > 0);
    // Peak production: the plateau rate, or the first year's rate when the discovery declines from the start.
    const plateauRate = prodYears.length ? Math.max(...prodYears.map((r) => kboed(r.q))) : 0;
    const lastYear = prodYears.length ? prodYears[prodYears.length - 1].year : null;
    const dev = v.devCostUsdM ?? (d.capex ? d.capex.usdM : 0);
    const locFind = { key: 'd:' + d.id, name: d.name, lat: d.lat, lon: d.lon, hc: d.hc, area: d.area, depth: d.waterDepth,
      host: d.concept === 'tieback' && d.host ? { ...d.host } : null };
    el.innerHTML = head + `
      <div class="kpis k6">
        <div class="kpi hl"><div class="l">${t('colNpv')}${k < 1 ? ` (${pct(k * 100, 1)})` : ''}</div><div class="v ${v.npv < 0 ? 'neg' : ''}">${money(v.npv * k)}</div><div class="s">${perBoe(v.npv, d.mmboe)} ${t('perBoe')}</div></div>
        <div class="kpi"><div class="l">${t('findKpiRes')}</div><div class="v">${nf(d.mmboe * k, d.mmboe * k < 10 ? 1 : 0)}</div><div class="s">${t('mmboe')} · Sodir${d.resClass ? ` ${esc(d.resClass)}` : ''}</div></div>
        <div class="kpi"><div class="l">${v.plateauYears ? t('findKpiPlateau') : t('findKpiPeak')}</div><div class="v">${nf(plateauRate * k, 1)}</div><div class="s">${t('kboed')} · ${v.plateauYears ? t('findPlateauYears', v.plateauYears) : t('findNoPlateau')}</div></div>
        <div class="kpi"><div class="l">${t('findKpiStart')}</div><div class="v">${v.firstYear}</div><div class="s">${lastYear ? t('findLastYear', lastYear) : '–'}</div></div>
        <div class="kpi"><div class="l">${t('taxState')}</div><div class="v">${money(v.taxPv * k)}</div><div class="s">${t('taxSub')}</div></div>
        <div class="kpi"><div class="l">${t('findKpiCost')}</div><div class="v">${money(dev * k)}</div><div class="s">${perBoe(dev, d.mmboe)} ${t('perBoe')}${ov.devCostUsdM != null ? ` · ${t('findYours')}` : ''}</div></div>
      </div>
      <p class="model-note">${t('findNote', v.firstYear, d.sanctioned ? 'sanctioned' : v.firstYear - (d.concept === 'tieback' ? 3 : 5), d.concept === 'tieback' ? 3 : 5, v.plateauYears, nf(v.decline * 100, 1), nf(d.mmboe, 0))}</p>
      ${locCard(locFind)}
      <div class="grid g-2 section-gap">
        <div class="card"><div class="card-head"><h2>${t('findProdChart')}</h2><span class="muted">${t('kboed')}</span></div><div class="chart-box"><canvas id="c-fprod"></canvas></div></div>
        <div class="card"><div class="card-head"><h2>${t('cfChart')}</h2><span class="muted">${t('cfChartSub', state.cur)}</span></div><div class="chart-box"><canvas id="c-fcf"></canvas></div></div>
      </div>
      <div class="grid g-2 section-gap">
        <div class="card">
          <div class="card-head"><h2>${t('owners')}</h2><span class="muted">${d.licence ? `${t('licenceShort')} ${esc(d.licence)}` : ''}</span></div>
          ${d.owners.length ? `<div class="tbl-wrap"><table><thead><tr><th>${t('company')}</th><th class="r">${t('share')}</th><th class="r">${t('value')}</th></tr></thead><tbody>
          ${d.owners.map(([c, s]) => { const h = companyHref(c); return `<tr${h ? ` class="link" data-href="${h}"` : ''}><td>${h ? `<a href="${h}">${esc(c)}</a>` : esc(c)}${c === d.operator ? ` <span class="tag">${t('operator')}</span>` : ''}</td><td class="r">${pct(s, 2)}</td><td class="r">${money(v.npv * s / 100)}</td></tr>`; }).join('')}
          </tbody></table></div>` : `<p class="muted">${t('findNoOwners')}</p>`}
        </div>
        <div class="card">
          <div class="card-head"><h2>${t('findAssumptions')}</h2><button type="button" class="reset" id="fov-reset">${t('resetField')}</button></div>
          <div class="ov">
            <div><label for="fov-cost">${t('findOvCost')}</label><input id="fov-cost" type="number" min="0" step="10" value="${ov.devCostUsdM ?? ''}" placeholder="${Math.round(d.capex.usdM)}"><div class="auto">${t('auto')}: ${nf(d.capex.usdM, 0)} (${t('findOvCostRange', nf(d.capex.low, 0), nf(d.capex.high, 0))})</div></div>
            <div><label for="fov-plat">${t('plateauYearsLbl')}</label><input id="fov-plat" type="number" min="0" max="15" step="1" value="${ov.plateauYears ?? ''}" placeholder="${v.profile.years}"><div class="auto">${t('auto')}: ${v.profile.years}</div></div>
            <div><label for="fov-dec">${t('declineRate')}</label><input id="fov-dec" type="number" min="0" max="60" step="0.5" value="${ov.decline != null ? nf(ov.decline * 100, 1).replace(',', '.') : ''}" placeholder="${nf(v.decline * 100, 1)}"><div class="auto">${t('findAutoDecl')}</div></div>
          </div>
          <details class="cf section-gap"><summary>${t('cashflowTable')}</summary><div class="tbl-wrap">${cashflowTable(v, k)}</div></details>
        </div>
      </div>`;
    wireShare();
    $$('tr.link', el).forEach((tr) => tr.addEventListener('click', (e) => { if (!e.target.closest('a')) location.hash = tr.dataset.href; }));
    const setOv = (key, raw, scale = 1) => {
      const o = { ...findOv(d.id) };
      const n = parseFloat(String(raw).replace(',', '.'));
      if (raw === '' || !Number.isFinite(n)) delete o[key]; else o[key] = n * scale;
      if (Object.keys(o).length) state.findOv[d.id] = o; else delete state.findOv[d.id];
      store.set('fov', state.findOv); recompute(); route({ keepScroll: true });
    };
    $('#fov-cost', el).addEventListener('change', (e) => setOv('devCostUsdM', e.target.value));
    $('#fov-plat', el).addEventListener('change', (e) => setOv('plateauYears', e.target.value));
    $('#fov-dec', el).addEventListener('change', (e) => setOv('decline', e.target.value, 0.01));
    $('#fov-reset', el).addEventListener('click', () => { delete state.findOv[d.id]; store.set('fov', state.findOv); recompute(); route({ keepScroll: true }); });
    drawLocMap(locFind);

    if (!window.Chart) return;
    const yrs = v.years.filter((r) => r.year <= (lastYear || v.firstYear) + 2);
    charts.push(new Chart($('#c-fprod'), {
      type: 'bar',
      data: { labels: yrs.map((r) => r.year), datasets: [{ label: t('forecast'), data: yrs.map((r) => kboed(r.q * k)), backgroundColor: COLORS.accentSoft, borderColor: COLORS.accent, borderWidth: 1, borderRadius: 2 }] },
      options: { maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => `${nf(c.raw, 1)} ${t('kboed')}` } } }, scales: { x: { grid: { display: false }, ticks: yearTicks() }, y: { beginAtZero: true, ticks: { callback: (x) => nf(x, Number.isInteger(x) ? 0 : 1) } } } },
    }));
    let cum = 0;
    const cumPv = v.years.map((r) => { cum += r.pv * k; return toCur(cum); });
    charts.push(new Chart($('#c-fcf'), {
      data: {
        labels: v.years.map((r) => r.year),
        datasets: [
          { type: 'bar', label: t('fcf'), data: v.years.map((r) => toCur(r.fcf * k)), backgroundColor: v.years.map((r) => (r.fcf < 0 ? COLORS.neg : COLORS.accent)), borderRadius: 2 },
          { type: 'line', label: t('cumPv'), data: cumPv, borderColor: COLORS.ink, borderWidth: 2, pointRadius: 0, tension: 0.2 },
        ],
      },
      options: { maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, scales: { x: { grid: { display: false }, ticks: yearTicks() }, y: { ticks: { callback: (x) => nf(x) } } },
        plugins: { tooltip: { callbacks: { label: (c) => `${c.dataset.label}: ${nf(c.raw, 0)}`, afterLabel: (c) => (c.datasetIndex === 0 ? negCfLines(cfEnd(v.years, c.dataIndex), (x) => `${nf(toCur(x * k), 0)} ${t('mn')} ${state.cur}`) : []) } } } },
    }));

    function wireShare() {
      const s = $('#fshare', el);
      if (!s) return;
      s.addEventListener('change', (e) => {
        const val = e.target.value;
        state.findShares[d.id] = val === 'gross' ? { type: 'gross' } : { type: 'owner', company: val.slice(6) };
        route({ keepScroll: true });
      });
    }
  }



  // ----- Futures: price outlooks for oil and European gas, their effect on the shelf, and the gas pipelines -----
  const FUT = { real: false }; // Futures price charts: history in nominal dollars by default (false) or real 2025 dollars
  const MS_YEAR = 31556952000; // mean Gregorian year in ms
  const fyOf = (ms) => 1970 + ms / MS_YEAR; // a moment as a fractional year (the price charts' x axis)
  function viewFutures(el) {
    const F = state.futures;
    if (!F) { el.innerHTML = `<div class="empty">${t('loadError')}</div>`; return; }
    const eurusd = V.DEFAULTS.eurusd;
    // Gas in USD per boe: USD/MBtu × 5.97 MBtu per boe; EUR/MWh × 1.75 MWh per boe × EURUSD; British pence per therm
    // (DESNZ, NBP) ÷ 10 = GBP per MBtu, × the series' GBPUSD rate (the average for its price year).
    const toUsdBoe = (v, unit, fx) => (unit === 'USD/MBtu' ? v * V.MMBTU_PER_BOE_GAS : unit === 'GBp/therm' ? (v / 10) * (fx || 1.27) * V.MMBTU_PER_BOE_GAS : gasUsd(v));
    const unitText = (v, s) => (s.unit === 'USD/MBtu' ? `$${nf(v, 1)}/MBtu` : s.unit === 'GBp/therm' ? `${nf(v, 0)} p/therm` : `€${nf(v, 1)}/MWh`);
    const label = (s) => `${state.lang === 'en' && s.orgEn ? s.orgEn : s.org} – ${s.scenario[state.lang] || s.scenario.nb}`;
    const at = (s, y) => { const p = s.points.find((q) => q[0] === y); return p ? p[1] : null; };
    const byId = (list, id) => list.find((s) => s.id === id);
    const oil = F.oil.series; const gas = F.gas.series;
    const gasBoe = (s, y) => { const v = at(s, y); return v == null ? null : toUsdBoe(v, s.unit, s.fx); };
    const steps = byId(oil, 'iea-steps'); // the IEA's main scenario – the only IEA scenario shown
    const ecbO = byId(oil, 'ecb'); const ecbG = byId(gas, 'ecb'); const wb = byId(oil, 'wb'); const nbG = byId(gas, 'nb');
    const r0 = (v) => nf(v, 0); const r1 = (v) => nf(v, 1);
    // The table lists a band low, central, high (the chart needs the high edge right after the low one).
    const gasTableOrder = (list) => { const rank = { low: 0, mid: 1, high: 2 }; const out = list.filter((s) => !s.band); const at0 = list.findIndex((s) => s.band); const bands = list.filter((s) => s.band).sort((p, q) => rank[p.band.role] - rank[q.band.role]); out.splice(at0, 0, ...bands); return out; };
    // The UK gas assumptions to 2050 (filled in only if they are in the data).
    const gasScen = () => {
      const g = (id, y) => { const s = byId(gas, id); const v = s && gasBoe(s, y); return v == null ? null : r0(v); };
      const out = [];
      if (g('desnz-b', 2030)) out.push(t('futGasDesnz', { b26: g('desnz-b', 2026), b30: g('desnz-b', 2030), b50: g('desnz-b', 2050), a50: g('desnz-a', 2050), c50: g('desnz-c', 2050), c26: g('desnz-c', 2026) }));

      return out.join('');
    };

    // Shelf value at a flat price (the model uses one real price for all years).
    const shelf = (brent, gasE, path) => {
      const a = { ...state.a, brent, gasEur: gasE, gasDecline: false, ...(path ? { pricePath: path } : {}) }; // flat price at the scenario's level, or a year-by-year deck
      let s = 0; for (const v of V.valueAll(state.data.fields, a, state.data.lastFullYear, state.overrides).values()) s += v.npv;
      return s;
    };
    const cases = [
      ...['iea-steps'].map((id) => ({ name: label(byId(oil, id)), brent: at(byId(oil, id), 2035), gasE: gasEurOf(gasBoe(byId(gas, id), 2035)), y: 2035 })),
      { name: label(ecbO), brent: at(ecbO, 2028), gasE: at(ecbG, 2028), y: 2028 },
      { name: label(byId(oil, 'nb')), brent: at(byId(oil, 'nb'), 2028), gasE: gasEurOf(gasBoe(nbG, 2028)), y: 2028 },
      ...(F.peace ? peaceCase(F.peace) : []),
    ].map((c) => ({ ...c, gasE: gasEurOf(Math.round(gasUsd(c.gasE))), npv: shelf(c.brent, gasEurOf(Math.round(gasUsd(c.gasE))), c.path) }));
    const nowNpv = [...state.vals.values()].reduce((s, v) => s + v.npv, 0);
    const inUse = (c) => !state.a.gasDecline && Math.abs(state.a.brent - c.brent) < 0.01 && Math.abs(gasUsd(state.a.gasEur) - gasUsd(c.gasE)) < 0.5;

    const table = (list, conv) => {
      const years = [...new Set(list.flatMap((s) => s.points.map((p) => p[0])))].sort((a, b) => a - b);
      return `<div class="tbl-wrap"><table class="fut-tbl"><thead><tr><th>${t('futColSource')}</th><th>${t('futColBasis')}</th>${years.map((y) => `<th class="r">${y}</th>`).join('')}</tr></thead><tbody>
        ${list.map((s) => `<tr><td><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(label(s))}</a><div class="muted small">${esc(t('futKind')[s.kind])} · ${esc(s.pub)}${s.note ? ` · ${esc(s.note[state.lang] || s.note.nb)}` : ''}${s.extra ? ` · ${esc(s.extra[state.lang] || s.extra.nb)}` : ''}</div></td><td class="small">${esc(t('futBasis')[s.basis])}</td>${years.map((y) => { const v = at(s, y); return `<td class="r">${v == null ? '' : conv(v, s)}</td>`; }).join('')}</tr>`).join('')}
      </tbody></table></div>`;
    };
    const dem = F.demand;
    const opecD = dem.rows.find((r) => r.org === 'OPEC'); const ieaD = dem.rows.find((r) => r.org === 'IEA'); const ryD = dem.rows.find((r) => r.org === 'Rystad Energy');
    const dAt = (r, y) => (r.points.find((p) => p[0] === y) || [])[1];
    const opec2050 = dAt(opecD, 2050);
    const ieaDem = [dAt(ieaD, 2050)];
    const C = dem.context || {};
    const E = state.energy;

    // Price history (World Bank Pink Sheet, annual averages from 2000, plus this year so far) shown before the outlooks.
    // Real: US CPI to 2025 dollars, the basis of the IEA and EIA scenarios; nominal: as traded.
    const H = state.hist;
    const cpiAt = new Map(((H && H.cpi) || []).map((c) => [c[0], c[1]]));
    const defl = (y) => (FUT.real && cpiAt.get(2025) && cpiAt.get(y) ? cpiAt.get(2025) / cpiAt.get(y) : 1);
    const histRows = ((H && H.prices) || []).filter((r) => r[0] >= 2000).map((r) => ({ y: r[0], b: r[1], g: r[2] }));
    if (H && H.ytd) histRows.push({ y: H.ytd.year, b: H.ytd.brent, g: H.ytd.gas, ytd: true });
    const histVal = (r, k) => (k === 'g' ? r.g * V.MMBTU_PER_BOE_GAS : r.b) * defl(r.y); // gas: USD/MMBtu → USD/boe
    // Daily and monthly prices: CPI interpolated between annual averages (placed mid-year), so there is no step at New Year.
    const cpiPts = ((H && H.cpi) || []).map(([y, v]) => [y + 0.5, v]);
    const cpiX = (x) => {
      if (!cpiPts.length) return null;
      if (x <= cpiPts[0][0]) return cpiPts[0][1];
      for (let i = 1; i < cpiPts.length; i++) if (x <= cpiPts[i][0]) { const [a, va] = cpiPts[i - 1]; const [b, vb] = cpiPts[i]; return va + (vb - va) * (x - a) / (b - a); }
      return cpiPts[cpiPts.length - 1][1];
    };
    const deflX = (x) => (FUT.real && cpiAt.get(2025) && cpiX(x) ? cpiAt.get(2025) / cpiX(x) : 1);
    const fmtDay = (ms) => { const d = new Date(ms); return `${d.getUTCDate()}. ${t('monthsShort')[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
    const histPoint = (k, key) => {
      if (!histRows.length) return '';
      const full = histRows.filter((r) => !r.ytd); const peak = full.reduce((m, r) => (histVal(r, k) > histVal(m, k) ? r : m));
      const low = full.filter((r) => r.y >= 2010).reduce((m, r) => (histVal(r, k) < histVal(m, k) ? r : m));
      const last = full[full.length - 1]; const now = histRows.find((r) => r.ytd);
      // With the daily (Brent) or monthly (gas) history loaded: the highest and lowest day, or the highest month.
      const P0 = state.prices; const ext = {};
      if (P0 && k === 'b') {
        let hi = null; let lo = null;
        for (const [o, v] of P0.brent.d) { const ms = P0.t0 + o * 864e5; const y = v * deflX(fyOf(ms)); if (!hi || y > hi.y) hi = { y, ms }; if (!lo || y < lo.y) lo = { y, ms }; }
        Object.assign(ext, { dHi: r0(hi.y), dHiD: fmtDay(hi.ms), dLo: nf(lo.y, lo.y < 20 ? 1 : 0), dLoD: fmtDay(lo.ms) });
      }
      if (P0 && k === 'g') {
        let hi = null;
        for (const [ym, v] of P0.gas.m) { const y = v * V.MMBTU_PER_BOE_GAS * deflX(+ym.slice(0, 4) + (+ym.slice(5) - 0.5) / 12); if (!hi || y > hi.y) hi = { y, ym }; }
        Object.assign(ext, { mHi: r0(hi.y), mHiD: `${t('monthsShort')[+hi.ym.slice(5) - 1]} ${hi.ym.slice(0, 4)}` });
      }
      return t(key, { peak: r0(histVal(peak, k)), peakY: peak.y, low: r0(histVal(low, k)), lowY: low.y, last: r0(histVal(last, k)), lastY: last.y,
        now: now ? r0(histVal(now, k)) : null, nowY: now ? now.y : null, months: H.ytd ? H.ytd.months : 0, real: FUT.real, ...ext });
    };
    const priceHead = (title, sub) => `<div class="card-head fut-price-head"><div><h2>${t(title)}</h2><span class="muted">${sub}</span></div>
      <div class="seg seg-sm seg-toggle fut-real-toggle" role="group" aria-label="${esc(t('futDollars'))}"><button type="button" data-fut-real="1" class="${FUT.real ? 'on' : ''}">${t('futReal')}</button><button type="button" data-fut-real="0" class="${FUT.real ? '' : 'on'}">${t('futNominal')}</button></div></div>`;

    const jumps = [
      ['fut-oil', t('futJumpOil')], ['fut-gas', t('futJumpGas')], ...(F.peace ? [['peace', peaceL(F.peace.title)]] : []),
      ['fut-value', t('futJumpValue')], ['fut-demand', t('futJumpDemand')], ...(E ? [['fut-energy', t('futJumpEnergy')]] : []),
      ...(F.energyOutlook ? [['fut-eo', t('futJumpEO')]] : []), ...(F.eiaCheck ? [['fut-eia', t('futJumpEia')]] : []),
      ['fut-sources', t('futSources')], ['fut-tables', t('futJumpTables')],
    ];
    const jumpNav = `<nav class="fut-jump" aria-label="${esc(t('futJump'))}"><details><summary><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M2 4h12M2 8h12M2 12h12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg><span class="fut-jump-lbl">${t('futJump')}</span><span class="fut-jump-cur"></span></summary>
      <ol>${jumps.map(([id, name]) => `<li><button type="button" data-jump="${id}">${esc(name)}</button></li>`).join('')}</ol></details></nav>`;
    el.innerHTML = `${jumpNav}<div class="title-row"><div><h1>${t('futTitle')}</h1><p class="lead">${t('futLead')}</p></div></div>
      <div class="kpis">
        <div class="kpi"><div class="l">${t('futKpiOil', 2028)}</div><div class="v">$${r1(at(ecbO, 2028))}</div><div class="s">${t('futKpiSub')} · 2026: $${r1(at(ecbO, 2026))}</div></div>
        <div class="kpi"><div class="l">${t('futKpiGas', 2028)}</div><div class="v">$${r0(gasBoe(ecbG, 2028))}</div><div class="s">${t('futKpiSub')} · 2026: $${r0(gasBoe(ecbG, 2026))}</div></div>
        <div class="kpi hl"><div class="l">${t('futKpiRange')}</div><div class="v">$${r0(at(steps, 2035))} / $${r0(at(steps, 2050))}</div><div class="s">${t('futKpiRangeSub')}</div></div>
      </div>
      <div class="card section-gap" id="fut-oil">${priceHead('futOilHist', t('futOilHistSub'))}<div class="chart-box fut-price"><canvas id="c-fut-oil"></canvas></div>
        <ul class="fut-points">${histPoint('b', 'futHistOil')}${t('futOilPoints', [r0(at(ecbO, 2026)), r0(at(ecbO, 2028))], [r0(at(wb, 2026)), r0(at(wb, 2027))])}${t('futOilLong', r0(at(steps, 2035)), r0(at(steps, 2050)), r0(at(byId(oil, 'eia-cb'), 2050)))}${t('futOilDemand', r1(opec2050), r0(ieaDem[0]))}</ul></div>
      <div class="card section-gap" id="fut-gas">${priceHead('futGasHist', t('futGasSub', nf(eurusd, 2)))}<div class="chart-box fut-price fut-price-gas"><canvas id="c-fut-gas"></canvas></div>
        <ul class="fut-points">${histPoint('g', 'futHistGas')}${t('futGasPoints', [r0(gasBoe(ecbG, 2026)), r0(gasBoe(ecbG, 2028))], [2026, 2028].map((y) => nf((nbG.nokSm3 || []).find((p) => p[0] === y)?.[1] ?? NaN, 1)))}${t('futGasLong', r0(gasBoe(byId(gas, 'iea-steps'), 2035)), r0(gasBoe(byId(gas, 'iea-steps'), 2050)))}${gasScen()}</ul></div>
      <p class="muted small">${t('futPoints')} ${t('futHistNote', FUT.real, H && H.ytd ? H.ytd.months : 0, !!state.prices)}</p>
      ${F.peace ? peaceCard(F.peace) : ''}
      <div class="card section-gap" id="fut-value">
        <div class="card-head"><h2>${t('futValue')}</h2><span class="muted">${t('futValueSub')}</span></div>
        <div class="tbl-wrap"><table class="fut-tbl"><thead><tr><th>${t('futColScen')}</th><th class="r">${t('futColOilP')}</th><th class="r">${t('futColGasP')}</th><th class="r">${t('futColShelf')}</th><th class="r">${t('futColVsNow')}</th><th></th></tr></thead><tbody>
          <tr><td><strong>${t('futYours')}</strong>${state.a.gasDecline ? `<div class="muted small">${t('futYoursPath', nf(V.DEFAULTS.gasEndUsdBoe), V.DEFAULTS.gasEndYear)}</div>` : ''}</td><td class="r">${r0(state.a.brent)}</td><td class="r">${r0(gasUsd(state.a.gasEur))}</td><td class="r"><strong>${money(nowNpv)}</strong></td><td class="r">–</td><td></td></tr>
          ${cases.map((c, i) => `<tr><td>${esc(c.name)} <span class="muted small">(${c.y})</span></td><td class="r">${r0(c.brent)}</td><td class="r">${r0(gasUsd(c.gasE))}</td><td class="r">${money(c.npv)}</td><td class="r ${c.npv < nowNpv ? 'neg' : ''}">${c.npv >= nowNpv ? '+' : ''}${pct((c.npv / nowNpv - 1) * 100, 0)}</td><td class="r"><button type="button" class="btn fut-use${inUse(c) ? ' on' : ''}" data-case="${i}">${inUse(c) ? t('futUsed') : t('futUse')}</button></td></tr>`).join('')}
        </tbody></table></div>
      </div>
      <div class="grid g-2 section-gap" id="fut-demand">
        <div class="card"><div class="card-head"><h2>${t('futDemand')}</h2><span class="muted">${t('futDemandSub')}</span></div>
          <div class="chart-box" style="height:320px"><canvas id="c-fut-dem"></canvas></div>
          <p class="muted small" style="margin-top:10px">${t('futDemandDef', r1(dAt(opecD, 2025)), r0(dAt(ieaD, 2025)))}</p></div>
        <div class="card"><div class="card-head"><h2>${t('futPeak')}</h2></div>
          <div class="fut-peak">${t('futPeakText', { iea30: r0(dAt(ieaD, 2030)), iea35: r0(dAt(ieaD, 2035)), iea50: r0(dAt(ieaD, 2050)), opec30: r1(dAt(opecD, 2030)), opec40: r1(dAt(opecD, 2040)), opec50: r1(opec2050), ry30: ryD ? nf(dAt(ryD, 2030), 1) : '–', ry50: ryD ? r0(dAt(ryD, 2050)) : '–', cps35: C.ieaCps2035, cps50: C.ieaCps2050, ev: nf(C.evDisplaced2035, 1), cn25: C.china2025, cn35: nf(C.china2035, 1), in35: nf(C.india2035, 1), av: C.aviationPct, pc: C.petchemPct })}</div></div>
      </div>
      ${E ? energyCard(E) : ''}
      ${F.energyOutlook ? energyOutlookCard(F.energyOutlook, E) : ''}
      ${F.eiaCheck ? eiaCheckCard(F.eiaCheck) : ''}
      <div class="grid g-2 section-gap" id="fut-sources">
        <div class="card"><div class="card-head"><h2>${t('futSources')}</h2></div>
          <ul class="fut-points">${[...new Map([...oil, ...gas, ...dem.rows, ...((F.energyOutlook || {}).series || []), ...(F.eiaCheck ? [F.eiaCheck.projection, F.eiaCheck.actual] : [])].map((s) => [s.url + s.org, s])).values()].map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(state.lang === 'en' && s.orgEn ? s.orgEn : s.org)}</a> – ${esc(s.pub || (s.scenario[state.lang] || s.scenario.nb))} (${esc(s.date)})</li>`).join('')}</ul>
          <p class="muted small">${t('futNote')}</p></div>
        <div class="card"><div class="card-head"><h2>${t('futEnergySrcTitle')}</h2></div><p class="muted small">${t('futEnergySrc')}</p></div>
      </div>
      <div class="card section-gap" id="fut-tables"><div class="card-head"><h2>${t('futOil')}</h2><span class="muted">${t('futOilSub')}</span></div>${table(oil, (v) => r0(v))}</div>
      <div class="card section-gap"><div class="card-head"><h2>${t('futGas')}</h2><span class="muted">${t('futGasSub', nf(eurusd, 2))}</span></div>${table(gasTableOrder(gas), (v, s) => `${r0(toUsdBoe(v, s.unit, s.fx))}<div class="muted small">${unitText(v, s)}</div>`)}</div>`;

    // Charts on a time axis in (fractional) years, so daily, monthly and annual series share one chart: Brent daily,
    // European gas monthly (prices.json, loaded when the page first opens), and the outlooks' annual values plotted
    // mid-year, since they are annual averages. Years a source does not give are bridged (the points are the data).
    const years = []; for (let y = 2000; y <= 2050; y++) years.push(y);
    const palette = { 'iea-steps': COLORS.accent, 'eia-cb': COLORS.ngl, wb: COLORS.text, ecb: COLORS.ink, nb: COLORS.neg,
      'desnz-a': '#8b6fc9', 'desnz-b': '#7c5cc4', 'desnz-c': '#8b6fc9' };
    const P = state.prices || null;
    const nowX = fyOf(Date.now());
    const histLine = (k, color) => {
      const base = { type: 'line', label: t('futHistLbl'), borderColor: color, backgroundColor: color, order: -1, pointHoverRadius: 4 };
      if (P && k === 'b') return { ...base, label: t('futHistLblDaily'), freq: 'd', borderWidth: 1.3, pointRadius: 0,
        data: P.brent.d.map(([o, v]) => { const x = fyOf(P.t0 + o * 864e5); return { x, y: v * deflX(x) }; }) };
      if (P && k === 'g') return { ...base, label: t('futHistLblMonthly'), freq: 'm', borderWidth: 2, pointRadius: 0,
        data: P.gas.m.map(([ym, v]) => { const x = +ym.slice(0, 4) + (+ym.slice(5) - 0.5) / 12; return { x, y: v * V.MMBTU_PER_BOE_GAS * deflX(x) }; }) };
      // Until prices.json has loaded (or if it fails): annual averages, this year so far as an open circle.
      return { ...base, freq: 'y', borderWidth: 3, ytdYear: H && H.ytd ? H.ytd.year : null,
        data: histRows.map((r) => ({ x: r.y + 0.5, y: histVal(r, k) })), pointRadius: histRows.map((r) => (r.ytd ? 5 : 0)), pointBackgroundColor: COLORS.surface, pointBorderWidth: 2.5 };
    };
    // "Today": a dashed line, with History to the left and Outlook to the right, and the outlook years shaded.
    const todayLine = { id: 'futToday', beforeDatasetsDraw(ch) {
      const x = ch.scales.x.getPixelForValue(nowX); const { top, bottom, right } = ch.chartArea; const g = ch.ctx;
      g.save(); g.fillStyle = COLORS.grid; g.globalAlpha = 0.35; g.fillRect(x, top, right - x, bottom - top); g.globalAlpha = 1;
      g.strokeStyle = COLORS.text; g.lineWidth = 1; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(x, top); g.lineTo(x, bottom); g.stroke(); g.setLineDash([]);
      g.fillStyle = COLORS.text; g.font = '600 11px Inter, system-ui, sans-serif'; g.textBaseline = 'top';
      g.textAlign = 'right'; g.fillText(`← ${t('futHistory')}`, x - 6, top + 4); g.textAlign = 'left'; g.fillText(`${t('futOutlook')} →`, x + 6, top + 4);
      g.restore();
    } };
    // A band (DESNZ's low and high assumptions): the low edge is drawn thin and left out of the legend, the high edge
    // fills down to it (it follows it in the list), named once as the range; the central path is an ordinary line.
    // A reference (the US price): thin and dotted, to compare with rather than a European price.
    const line = (s, val) => {
      const band = s.band && s.band.role !== 'mid' ? s.band : null; const c = palette[s.id] || COLORS.text;
      const ds = {
        type: 'line', label: label(s), freq: 'y', data: years.filter((y) => at(s, y) != null).map((y) => ({ x: y + 0.5, y: val(at(s, y), s) })),
        borderColor: c, backgroundColor: c, tension: 0,
        borderWidth: s.kind === 'futures' ? 2.6 : s.kind === 'reference' ? 1.6 : 2, borderDash: s.kind === 'scenario' ? [6, 4] : s.kind === 'forecast' || s.kind === 'reference' ? [2, 3] : [], pointRadius: 3.5, pointHoverRadius: 5,
      };
      if (band) Object.assign(ds, { borderWidth: 1, borderDash: [], pointRadius: 0, tipLabel: label(s) });
      if (band && band.role === 'low') ds.hideLegend = true;
      if (band && band.role === 'high') Object.assign(ds, { fill: '-1', backgroundColor: 'rgba(139, 111, 201, 0.16)', label: `${s.org} – ${t('futBand')}` });
      return ds;
    };
    const yours = (f) => ({ type: 'line', label: t('futYours'), freq: 'y', data: years.filter((y) => y >= 2025).map((y) => ({ x: y + 0.5, y: f(y) })), borderColor: COLORS.text, borderWidth: 1.5, borderDash: [2, 5], pointRadius: 0 });
    const MON = t('monthsShort');
    const when = (c) => {
      const x = c.parsed.x; const f = c.dataset.freq;
      if (f === 'd') { const dt = new Date((x - 1970) * MS_YEAR); return `${dt.getUTCDate()}. ${MON[dt.getUTCMonth()]} ${dt.getUTCFullYear()}`; }
      if (f === 'm') return `${MON[Math.floor((x % 1) * 12)]} ${Math.floor(x)}`;
      return String(Math.floor(x));
    };
    const opts = (unit, d) => ({
      maintainAspectRatio: false, parsing: false, normalized: true, animation: false, interaction: { mode: 'nearest', axis: 'x', intersect: false }, layout: { padding: { right: 14 } },
      scales: {
        x: { type: 'linear', min: 2000, max: 2051, grid: { display: false },
          ticks: { maxRotation: 0, autoSkip: false, stepSize: 1, callback(v) { return Number.isInteger(v) && v % (this.chart.width < 560 ? 10 : 5) === 0 ? String(v) : ''; } } },
        y: { beginAtZero: true, ticks: { callback: (x) => nf(x) } },
      },
      plugins: { decimation: { enabled: true, algorithm: 'min-max' }, filler: { propagate: false }, legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 }, filter: (item, data) => !data.datasets[item.datasetIndex].hideLegend,
          // phones: long names shortened so each fits on one line (the tooltip keeps the full name)
          generateLabels: (ch) => Chart.defaults.plugins.legend.labels.generateLabels(ch).map((i) => (ch.width < 560 && i.text.length > 40 ? { ...i, text: i.text.slice(0, 38).trimEnd() + '…' } : i)) } },
        tooltip: { callbacks: { title: (items) => (items.length ? when(items[0]) : ''),
          label: (c) => `${c.dataset.tipLabel || c.dataset.label}${c.dataset.ytdYear && Math.floor(c.parsed.x) === c.dataset.ytdYear ? ` (${t('futYtd', H.ytd.months)})` : ''}: ${nf(c.parsed.y, d)} ${unit}` } } },
    });
    // Gas: the axis stops at GAS_YMAX so the scenarios to 2050 are readable; the 2022 crisis peak (over 400 dollars per
    // boe in the peak month) runs off the top, and a label at the top edge says how high it went.
    const GAS_YMAX = 200;
    // Left out of both price charts (still in the tables, the text and the value table): the National Budget's paths and the World Bank's Brent forecast.
    const CHART_SKIP = new Set(['nb', 'wb']); // wb: the World Bank's Brent forecast (oil chart)
    const gasOpts = opts('USD/boe', 0); gasOpts.scales.y.max = GAS_YMAX;
    const offScale = { id: 'futOffScale', afterDatasetsDraw(ch) {
      const ds = ch.data.datasets[0]; if (!ds || !ds.data.length) return;
      const peak = ds.data.reduce((m, p) => (p.y > m.y ? p : m)); if (peak.y <= GAS_YMAX) return;
      const x = ch.scales.x.getPixelForValue(peak.x); const { top } = ch.chartArea; const g = ch.ctx;
      g.save(); g.fillStyle = COLORS.text; g.font = '600 11px Inter, system-ui, sans-serif'; g.textBaseline = 'top'; g.textAlign = 'right';
      const txt = `↑ ${when({ parsed: { x: peak.x }, dataset: ds })}: ${nf(peak.y, 0)}`; const ty = top + (ch.width < 560 ? 20 : 4); // (phones: below the History label)
      const w = g.measureText(txt).width; g.fillStyle = COLORS.surface; g.fillRect(x - 10 - w, ty - 2, w + 8, 16); // on a backing, clear of the spike
      g.fillStyle = COLORS.text; g.fillText(txt, x - 6, ty); g.restore();
    } };
    if (window.Chart) {
      charts.push(new Chart($('#c-fut-oil'), { type: 'line', data: { datasets: [histLine('b', COLORS.oil), ...oil.filter((s) => !CHART_SKIP.has(s.id)).map((s) => line(s, (v) => v)), yours(() => state.a.brent)] }, options: opts('USD/bbl', 0), plugins: [todayLine] }));
      charts.push(new Chart($('#c-fut-gas'), { type: 'line', data: { datasets: [histLine('g', COLORS.gas), ...gas.filter((s) => !CHART_SKIP.has(s.id)).map((s) => line(s, (v, x) => toUsdBoe(v, x.unit, x.fx))), yours((y) => gasUsd(V.gasEurAt({ ...V.DEFAULTS, ...state.a }, y)))] }, options: gasOpts, plugins: [todayLine, offScale] }));
    }
    // Daily and monthly history: fetched the first time the page opens, then the page redraws with it.
    if (state.prices === undefined) {
      state.prices = null;
      fetch(dataUrl('prices.json')).then((r) => (r.ok ? r.json() : null)).then((p) => {
        if (!p) return;
        p.t0 = Date.parse(p.brent.start + 'T00:00:00Z'); state.prices = p;
        if (location.hash.startsWith('#/futures')) route({ keepScroll: true });
      }).catch(() => { /* annual history stays */ });
    }
    // Two-way toggles (one per chart, both switch together): a click anywhere in the box switches to the other option
    $$('.fut-real-toggle', el).forEach((box) => box.addEventListener('click', () => { FUT.real = !FUT.real; route({ keepScroll: true }); }));

    // Use a scenario as the model's price assumptions.
    futJump(el);
    $$('.fut-use', el).forEach((b) => b.addEventListener('click', () => {
      const c = cases[Number(b.dataset.case)];
      state.a = { ...state.a, brent: c.brent, gasEur: c.gasE, gasDecline: false };
      store.set('a', state.a); recompute(); applyChrome(); route({ keepScroll: true });
    }));

    if (F.peace) drawPeaceCharts(F.peace);
    drawDemandChart(F.demand);
    if (E) drawEnergyChart(E);
    if (F.energyOutlook) drawEnergyOutlook(F.energyOutlook, E);
    if (F.eiaCheck) drawEiaCheck(F.eiaCheck);
  }

  const RYSTAD_COLOR = '#8b6fc9'; // Rystad Energy, the same in the demand and energy outlook charts
  // Oil demand to 2050: OPEC, the IEA's main scenario and Rystad Energy (points are the years the sources give).
  function drawDemandChart(dem) {
    const cv = $('#c-fut-dem');
    if (!cv || !window.Chart) return;
    const years = []; for (let y = 2025; y <= 2050; y++) years.push(y);
    const col = { OPEC: COLORS.oil, IEA: COLORS.accent, 'Rystad Energy': RYSTAD_COLOR };
    charts.push(new Chart(cv, {
      type: 'line',
      data: { labels: years, datasets: dem.rows.map((r) => ({ label: `${r.org} – ${r.scenario[state.lang] || r.scenario.nb}`, data: years.map((y) => (r.points.find((p) => p[0] === y) || [])[1] ?? null), borderColor: col[r.org] || COLORS.text, backgroundColor: col[r.org] || COLORS.text, spanGaps: true, borderWidth: 2.4, pointRadius: 4, tension: 0 })) },
      options: { maintainAspectRatio: false, interaction: { mode: 'nearest', intersect: false },
        scales: { x: { grid: { display: false }, ticks: yearTicks() }, y: { suggestedMin: 80, suggestedMax: 130, ticks: { callback: (x) => nf(x) } } },
        plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } }, tooltip: { callbacks: { label: (c) => (c.raw == null ? null : `${c.dataset.label}: ${nf(c.raw, 1)} ${t('futDemandUnit')}`) } } } },
    }));
  }

  // The world's primary energy use by source (Energy Institute): stacked bars, fossil fuels below the rest, and a table.
  const ENERGY_KEYS = ['coal', 'oil', 'gas', 'nuclear', 'hydro', 'wind', 'solar', 'bio', 'otherRen'];
  const energyColors = () => ({ coal: '#5b5f66', oil: COLORS.oil, gas: COLORS.gas, nuclear: '#8b6fc9', hydro: '#2a9d8f', wind: '#7cc8a0', solar: '#f2c14e', bio: '#9bbf4c', otherRen: '#4f8f5b' });
  const energyTotal = (y) => ENERGY_KEYS.reduce((s, k) => s + (y[k] || 0), 0);
  const energyFossil = (y) => (y.coal || 0) + (y.oil || 0) + (y.gas || 0);
  // ---- Peace Scenario (futures.json → peace): market path, status quo and a ceasefire in Ukraine and the Middle East by end-2027 ----
  const peaceL = (x) => (x == null ? '' : typeof x === 'string' ? x : x[state.lang] || x.nb);
  const peaceAt = (pts, y) => { const p = (pts || []).find((q) => q[0] === y); return p ? p[1] : null; };
  const peaceAvg = (pts, y0, y1) => { const v = (pts || []).filter((p) => p[0] >= y0 && p[0] <= y1).map((p) => p[1]); return v.reduce((a, b) => a + b, 0) / v.length; };
  const arrAvg = (a) => (a ? a.slice(1).reduce((s, x) => s + x, 0) / 4 : null); // 2028–31 from a 2027–31 array
  const pf = (v) => nf(v, Number.isInteger(Math.round(v * 10) / 10) ? 0 : 1);
  const psg = (v) => (Math.abs(v) < 0.05 ? '0' : `${v > 0 ? '+' : '−'}${pf(Math.abs(v))}`);
  const psg2 = (v) => (Math.abs(v) < 0.005 ? '0' : `${v > 0 ? '+' : '−'}${nf(Math.abs(v), 2)}`);
  function peaceCase(P) {
    // Year-by-year price decks (2026–2035, flat after) valued with the model; the table shows the 2028–31 averages.
    const en = state.lang === 'en';
    if (!P.decks) return [];
    const mk = (k, label, key) => ({ name: `${peaceL(P.title)} – ${label}`, brent: Math.round(peaceAvg(P.oil[key], 2028, 2031)), gasE: peaceAvg(P.gas[key], 2028, 2031), y: en ? '2028–31 avg, full path' : 'snitt 2028–31, hele banen', peace: true, path: P.decks[k] });
    return [mk('baseline', en ? 'market path' : 'markedsbanen', 'baseline'), mk('sq', en ? 'status quo' : 'status quo', 'sq'), mk('peace', en ? 'peace' : 'fred', 'peace')];
  }
  function peaceCard(P) {
    const en = state.lang === 'en';
    const yrs = P.years.filter((y) => y >= 2027);
    const head = (first = '') => `<thead><tr><th>${first}</th>${yrs.map((y) => `<th class="r">${y}</th>`).join('')}</tr></thead>`;
    const row = (lbl, pts, f, cls = '') => `<tr class="${cls}"><td>${lbl}</td>${yrs.map((y) => { const v = peaceAt(pts, y); return `<td class="r">${v == null ? '' : f(v)}</td>`; }).join('')}</tr>`;
    const diff = (lbl, a, b) => `<tr class="peace-diff"><td>${lbl}</td>${yrs.map((y) => { const d = peaceAt(b, y) - peaceAt(a, y); return `<td class="r ${d < -0.04 ? 'neg' : ''}">${psg(d)}</td>`; }).join('')}</tr>`;
    const band = (lbl, lo, hi) => [['P10', lo], ['P90', hi]].map(([q, a]) => `<tr class="peace-w"><td>${q}, ${lbl}</td>${yrs.map((y) => `<td class="r">${nf(peaceAt(a, y), 0)}</td>`).join('')}</tr>`).join('');
    const tbl = (k, unit) => `<div class="tbl-wrap"><table class="fut-tbl peace-tbl">${head(unit)}<tbody>
      ${row(en ? 'Market path' : 'Markedsbanen', P[k].baseline, pf)}${row(en ? 'Status quo' : 'Status quo', P[k].sq, pf)}
      ${row(`<strong>${en ? 'Peace' : 'Fred'}</strong>`, P[k].peace, (v) => `<strong>${pf(v)}</strong>`, 'peace-row')}
      ${diff(en ? 'Peace vs market' : 'Fred mot markedet', P[k].baseline, P[k].peace)}${diff(en ? 'Peace vs status quo' : 'Fred mot status quo', P[k].sq, P[k].peace)}
      ${band(en ? 'peace' : 'fred', P[k].low, P[k].high)}${band(en ? 'all outcomes' : 'alle utfall', P[k].wLow, P[k].wHigh)}</tbody></table></div>`;
    const nameCell = (r) => `<td><strong>${esc(peaceL(r.name))}</strong>${r.how ? `<div class="muted small peace-how">${esc(peaceL(r.how))}</div>` : ''}</td>`;
    const vals = (a, f = psg) => a.map((v) => `<td class="r ${v < -0.004 ? 'neg' : ''}">${f(v)}</td>`).join('');
    const volTbl = (k, f) => { const vo = P[k].volumes; return `<div class="tbl-wrap"><table class="fut-tbl peace-br">${head(esc(peaceL(vo.unit)))}<tbody>
      ${vo.rows.map((r) => `<tr>${nameCell(r)}${vals(r.vals, f)}</tr>`).join('')}
      <tr class="peace-sum"><td><strong>${en ? 'Net extra supply' : 'Netto ekstra tilbud'}</strong></td>${vals(vo.net, f)}</tr>
      ${vo.overhang ? `<tr class="peace-diff"><td>${en ? 'Stock overhang' : 'Lageroverheng'}</td>${vals(vo.overhang, (v) => nf(v, 2))}</tr>` : ''}</tbody></table></div>`; };
    const brTbl = (k, unit) => `<div class="tbl-wrap"><table class="fut-tbl peace-br">${head(unit)}<tbody>
      ${row(en ? 'Status quo' : 'Status quo', P[k].sq, pf)}
      ${P[k].bridge.map((r) => `<tr>${nameCell(r)}${vals(r.vals)}</tr>`).join('')}
      <tr class="peace-sum"><td><strong>${en ? 'Sum of drivers' : 'Sum drivkrefter'}</strong></td>${vals(P[k].delta)}</tr>
      ${row(`<strong>${en ? 'Peace' : 'Fred'}</strong>`, P[k].peace, (v) => `<strong>${pf(v)}</strong>`, 'peace-row')}
      ${row(`<span class="muted">${en ? 'Market path, for reference' : 'Markedsbanen, til sammenligning'}</span>`, P[k].baseline, (v) => `<span class="muted">${pf(v)}</span>`)}</tbody></table></div>`;
    const treeTbl = `<div class="tbl-wrap"><table class="fut-tbl peace-tree"><thead><tr><th>${en ? 'Outcome' : 'Utfall'}</th><th class="r">${en ? 'Prob.' : 'Sanns.'}</th><th class="r c28">Brent 2028</th><th class="r">Brent 28–31</th><th class="r c28">TTF 2028</th><th class="r">TTF 28–31</th></tr></thead><tbody>
      ${P.tree.map((s) => `<tr class="${s.k === 'full' ? 'peace-row' : ''}"><td>${esc(peaceL(s.name))}</td><td class="r">${Math.round(s.p * 100)} %</td><td class="r c28">${pf(s.oil[1])}</td><td class="r">${pf(arrAvg(s.oil))}</td><td class="r c28">${pf(s.gas[1])}</td><td class="r">${pf(arrAvg(s.gas))}</td></tr>`).join('')}
      <tr class="peace-sum"><td><strong>${en ? 'Weighted = market path' : 'Vektet = markedsbanen'}</strong></td><td class="r">100 %</td><td class="r c28">${pf(P.treeCheck.oil[1])} / ${pf(peaceAt(P.oil.baseline, 2028))}</td><td class="r">${pf(arrAvg(P.treeCheck.oil))} / ${pf(peaceAvg(P.oil.baseline, 2028, 2031))}</td><td class="r c28">${pf(P.treeCheck.gas[1])} / ${pf(peaceAt(P.gas.baseline, 2028))}</td><td class="r">${pf(arrAvg(P.treeCheck.gas))} / ${pf(peaceAvg(P.gas.baseline, 2028, 2031))}</td></tr>
      </tbody></table></div><p class="muted small">${esc(peaceL(P.treeNote))}</p>`;
    const caseTbl = `<div class="tbl-wrap"><table class="fut-tbl peace-cases"><thead><tr><th>${en ? 'Case (2028–31 average)' : 'Tilfelle (snitt 2028–31)'}</th><th class="r">Brent</th><th class="r">TTF</th><th class="r">${en ? 'Percentile' : 'Persentil'}</th></tr></thead><tbody>
      <tr class="peace-row"><td><strong>${en ? 'Peace (central)' : 'Fred (sentral)'}</strong></td><td class="r">${pf(P.central.oil)}</td><td class="r">${pf(P.central.gas)}</td><td class="r">–</td></tr>
      ${P.cases.map((c) => `<tr><td>${esc(peaceL(c.name))}</td><td class="r">${c.oil ? pf(arrAvg(c.oil)) : '–'}</td><td class="r">${c.gas ? pf(arrAvg(c.gas)) : '–'}</td><td class="r">${c.pct ? `P${c.pct[2]}` : '–'}</td></tr>`).join('')}
      </tbody></table></div><p class="muted small">${en ? 'Percentile: where the case\'s 2029 Brent sits in the peace distribution. The named cases sit inside the band, because the historical uncertainty is wider than any single driver.' : 'Persentil: hvor tilfellets Brent for 2029 ligger i fordelingen gitt fred. De navngitte tilfellene ligger inne i spennet, fordi den historiske usikkerheten er større enn hver enkelt drivkraft.'}</p>`;
    const torTbl = `<div class="tbl-wrap"><table class="fut-tbl peace-cases"><thead><tr><th>${en ? 'Sensitivity (2028–31 average)' : 'Følsomhet (snitt 2028–31)'}</th><th class="r">Brent</th><th class="r">TTF</th></tr></thead><tbody>
      ${P.tornado.map((t) => `<tr><td>${esc(peaceL(t.name))}</td><td class="r">${pf(t.lo.oil)} / ${pf(t.hi.oil)}</td><td class="r">${pf(t.lo.gas)} / ${pf(t.hi.gas)}</td></tr>`).join('')}
      </tbody></table></div>`;
    const Vv = P.valuation;
    const vrow = (lbl, v, cls = '') => `<tr class="${cls}"><td>${lbl}</td><td class="r">${nf(v, 0)}</td><td class="r ${v < Vv.baseline - 0.5 ? 'neg' : ''}">${v === Vv.baseline ? '–' : pct((v / Vv.baseline - 1) * 100, 1)}</td></tr>`;
    const valTbl = Vv ? `<div class="tbl-wrap"><table class="fut-tbl peace-cases"><thead><tr><th>${en ? 'Price path' : 'Prisbane'}</th><th class="r">${en ? 'NOK bn' : 'Mrd. kr'}</th><th class="r">${en ? 'vs market' : 'mot markedet'}</th></tr></thead><tbody>
      ${vrow(en ? 'Market path' : 'Markedsbanen', Vv.baseline)}${vrow(en ? 'Status quo' : 'Status quo', Vv.sq)}${vrow(`<strong>${en ? 'Peace' : 'Fred'}</strong>`, Vv.peace, 'peace-row')}${vrow(en ? 'Peace, USD/NOK 10.2' : 'Fred, USD/NOK 10,2', Vv.peaceFx)}
      </tbody></table></div><p class="muted small">${esc(peaceL(Vv.note))}</p>` : '';
    const LR = P.longrun;
    const lrTbl = LR ? `<div class="tbl-wrap"><table class="fut-tbl peace-tbl"><thead><tr><th></th><th class="r">2031</th>${LR.years.map((y) => `<th class="r">${y === 2035 ? '2035–50' : y}</th>`).join('')}</tr></thead><tbody>
      <tr><td>Brent, ${en ? 'market' : 'marked'}</td><td class="r">${pf(peaceAt(P.oil.baseline, 2031))}</td>${LR.oilBase.map((v) => `<td class="r">${pf(v)}</td>`).join('')}</tr>
      <tr class="peace-row"><td><strong>Brent, ${en ? 'peace' : 'fred'}</strong></td><td class="r">${pf(peaceAt(P.oil.peace, 2031))}</td>${LR.oilPeace.map((v) => `<td class="r">${pf(v)}</td>`).join('')}</tr>
      <tr><td>TTF, ${en ? 'market' : 'marked'}</td><td class="r">${pf(peaceAt(P.gas.baseline, 2031))}</td>${LR.gasBase.map((v) => `<td class="r">${pf(v)}</td>`).join('')}</tr>
      <tr class="peace-row"><td><strong>TTF, ${en ? 'peace' : 'fred'}</strong></td><td class="r">${pf(peaceAt(P.gas.peace, 2031))}</td>${LR.gasPeace.map((v) => `<td class="r">${pf(v)}</td>`).join('')}</tr>
      </tbody></table></div><p class="muted small">${esc(peaceL(LR.note))}</p>` : '';
    const anchors = (k) => `<div class="tbl-wrap"><table class="fut-tbl peace-anc"><thead><tr><th>${en ? 'Anchor' : 'Anker'}</th><th class="r">${en ? 'Year' : 'År'}</th><th class="r">${en ? 'Nominal' : 'Nominelt'}</th><th class="r">${en ? 'Real 2025' : 'Fast 2025'}</th></tr></thead><tbody>
      ${P[k].anchors.map((a) => `<tr><td>${esc(peaceL(a.src))}</td><td class="r">${a.y}</td><td class="r">${a.nom == null ? '–' : pf(a.nom)}</td><td class="r">${a.real == null ? '–' : pf(a.real)}</td></tr>`).join('')}</tbody></table></div>`;
    const prem = `<div class="tbl-wrap"><table class="fut-tbl peace-cases"><thead><tr><th>${en ? 'Year' : 'År'}</th><th class="r">${en ? 'Status quo' : 'Status quo'}</th><th class="r">${en ? 'No-conflict ref.' : 'Uten konflikt'}</th><th class="r">${en ? 'Premium removed' : 'Premie fjernet'}</th></tr></thead><tbody>
      ${P.premCheck.map((r) => `<tr><td>${r.y}</td><td class="r">${pf(r.sq)}</td><td class="r">${pf(r.ref)}</td><td class="r">${pf(r.premInModel)}</td></tr>`).join('')}</tbody></table></div>
      <p class="muted small">${en ? 'No-conflict reference: Goldman\'s "Hormuz open" case for 2027 ($75 nominal = $71 real) and IEA STEPS from 2028. From 2028 the status quo is already at or below the reference, so almost no war premium is left to remove.' : 'Referanse uten konflikt: Goldmans «Hormuz åpen»-bane for 2027 (75 dollar nominelt = 71 reelt) og IEA STEPS fra 2028. Fra 2028 ligger status quo allerede på eller under referansen, så det er nesten ingen krigspremie igjen å fjerne.'}</p>`;
    const judg = `<div class="tbl-wrap"><table class="fut-tbl peace-cases"><thead><tr><th>${en ? 'Judgement' : 'Skjønn'}</th><th class="r">${en ? 'Used' : 'Brukt'}</th><th class="r">${en ? 'Range' : 'Spenn'}</th></tr></thead><tbody>
      ${P.judgement.map((j) => `<tr><td>${esc(peaceL(j.k))}</td><td class="r">${esc(peaceL(j.v))}</td><td class="r">${esc(peaceL(j.range))}</td></tr>`).join('')}</tbody></table></div>`;
    const hist = `<div class="tbl-wrap"><table class="fut-tbl peace-drv"><thead><tr><th>${en ? 'Event' : 'Hendelse'}</th><th>${en ? 'What happened' : 'Hva skjedde'}</th><th>${en ? 'What it means here' : 'Hva det betyr her'}</th></tr></thead><tbody>
      ${P.history.map((h) => `<tr><td><strong>${esc(peaceL(h.event))}</strong></td><td class="small">${esc(peaceL(h.what))}</td><td class="small">${esc(peaceL(h.lesson))}</td></tr>`).join('')}</tbody></table></div>`;
    const S = P.summary;
    const rng = (a) => `${psg(a[0])} / ${psg(a[1])}`;
    const sumTbl = S ? `<div class="tbl-wrap"><table class="fut-tbl peace-cases peace-sum4"><thead><tr><th>${en ? 'Average 2028–31' : 'Snitt 2028–31'}</th><th class="r c28">${en ? 'Market' : 'Marked'}</th><th class="r">${en ? 'Peace' : 'Fred'}</th><th class="r">${en ? 'Change' : 'Endring'}</th><th class="r">P10–P90</th><th class="r c28">${en ? 'All weak / strong' : 'Alt svakt / sterkt'}</th></tr></thead><tbody>
      <tr><td>Brent ($/bbl)</td><td class="r c28">${pf(S.oil.m)}</td><td class="r"><strong>${pf(S.oil.p)}</strong></td><td class="r neg">${psg(S.oil.p - S.oil.m)}</td><td class="r">${rng(S.oil.rangeVsM)}</td><td class="r c28">${psg(S.oil.combo[1])} / ${psg(S.oil.combo[0])}</td></tr>
      <tr><td>TTF (€/MWh)</td><td class="r c28">${pf(S.gas.m)}</td><td class="r"><strong>${pf(S.gas.p)}</strong></td><td class="r neg">${psg(S.gas.p - S.gas.m)}</td><td class="r">${rng(S.gas.rangeVsM)}</td><td class="r c28">${psg(S.gas.combo[1])} / ${psg(S.gas.combo[0])}</td></tr>
      <tr><td>${en ? 'Shelf value (NOK bn)' : 'Sokkelverdi (mrd. kr)'}</td><td class="r c28">${nf(S.value.m, 0)}</td><td class="r"><strong>${nf(S.value.p, 0)}</strong></td><td class="r neg">${pct((S.value.p / S.value.m - 1) * 100, 1)}</td><td class="r">${pct((S.value.lowGasP / S.value.lowGasM - 1) * 100, 1)} / ${pct((S.value.perm / S.value.m - 1) * 100, 1)}</td><td class="r c28">${pct((S.value.comboLow / S.value.m - 1) * 100, 1)} / ${pct((S.value.comboHigh / S.value.m - 1) * 100, 1)}</td></tr>
      </tbody></table></div><p class="muted small">${S.note ? esc(peaceL(S.note)) : ''} ${en ? 'Value range: low gas path to the permanent-effect variant.' : 'Verdispenn: lav gassbane til varig effekt.'}</p>` : '';
    const MB = P.mBuild, CB = P.combo;
    const mbN = { curve: en ? 'Brent market path from futures only' : 'Brent-markedsbane bare fra terminpriser', agency: en ? 'Brent market path from agencies only (EIA/WB, then IEA STEPS)' : 'Brent-markedsbane bare fra byråer (EIA/VB, så IEA STEPS)', eqw: en ? 'Equal weights on the 2028 anchors' : 'Like vekter på 2028-ankrene' };
    const uncTbl = (MB && CB) ? `<div class="tbl-wrap"><table class="fut-tbl peace-cases"><thead><tr><th>${en ? 'Peace vs market, 2028–31' : 'Fred mot markedet, 2028–31'}</th><th class="r">${en ? 'Market' : 'Marked'}</th><th class="r">Brent Δ</th><th class="r">TTF Δ</th></tr></thead><tbody>
      <tr class="peace-row"><td><strong>${en ? 'Central' : 'Sentralt'}</strong></td><td class="r">${pf(S.oil.m)}</td><td class="r">${psg(S.oil.p - S.oil.m)}</td><td class="r">${psg(S.gas.p - S.gas.m)}</td></tr>
      <tr><td><strong>${en ? 'All judgements drawn, market keeps central view: P10 / P90' : 'Alle skjønn trukket, markedet beholder sentralt syn: P10 / P90'}</strong></td><td class="r"></td><td class="r">${psg(S.oil.surprise[0])} / ${psg(S.oil.surprise[1])}</td><td class="r">${psg(S.gas.surprise[0])} / ${psg(S.gas.surprise[1])}</td></tr>
      ${S.oil.consistent ? `<tr><td>${en ? 'Same, status quo re-solved each draw (narrower by construction)' : 'Samme, status quo løst på nytt hver gang (smalere per konstruksjon)'}</td><td class="r"></td><td class="r">${psg(S.oil.consistent[0])} / ${psg(S.oil.consistent[1])}</td><td class="r">${psg(S.gas.consistent[0])} / ${psg(S.gas.consistent[1])}</td></tr>` : ''}
      <tr><td>${en ? 'Everything towards a weak effect' : 'Alt mot svak effekt'}</td><td class="r"></td><td class="r">${psg(S.oil.combo[1])}</td><td class="r">${psg(S.gas.combo[1])}</td></tr>
      <tr><td>${en ? 'Everything towards a strong effect' : 'Alt mot sterk effekt'}</td><td class="r"></td><td class="r">${psg(S.oil.combo[0])}</td><td class="r">${psg(S.gas.combo[0])}</td></tr>
      ${MB.map((m) => `<tr><td>${mbN[m.k]}</td><td class="r">${pf(m.mAvg)}</td><td class="r">${psg(m.dOil)}</td><td class="r">${psg(m.dGas)}</td></tr>`).join('')}
      </tbody></table></div><p class="muted small">${en ? 'Weak effect: firm OPEC+ (+20 points), Iran −0.5 mb/d, Russia 40 %, no Russian LNG, coefficient 3 %, fast shale, no premium, high peace probability. Strong effect: the opposite. Where the market path comes from changes the Brent level by up to $5 but the peace effect by under $0.5.' : 'Svak effekt: stram OPEC+ (+20 poeng), Iran −0,5 mill. fat/dag, Russland 40 %, ingen russisk LNG, koeffisient 3 %, rask skifer, ingen premie, høy fredssannsynlighet. Sterk effekt: det motsatte. Hvor markedsbanen kommer fra endrer Brent-nivået med opptil 5 dollar, men fredseffekten med under 0,5 dollar.'}</p>` : '';
    const AL = P.alt;
    const gsN = { central: en ? 'Gas market path: central' : 'Gassbane: sentral', front: en ? 'Gas: front-loaded fall (38/28/24/22)' : 'Gass: tidlig fall (38/28/24/22)', slow: en ? 'Gas: slow fall (47/42/36/30)' : 'Gass: sent fall (47/42/36/30)', cal27: en ? 'Gas: Cal-27 as a straight line (€72.1)' : 'Gass: Cal-27 som rett linje (72,1 euro)', low: en ? 'Gas: low level (27/25/23/21)' : 'Gass: lavt nivå (27/25/23/21)' };
    const cvN = { oil6: en ? 'Oil coefficient 6 % (central)' : 'Oljekoeffisient 6 % (sentral)', oil45: en ? 'Oil coefficient 4.5 %' : 'Oljekoeffisient 4,5 %', oil3: en ? 'Oil coefficient 3 % (medium-run)' : 'Oljekoeffisient 3 % (mellomlang sikt)', oilH: en ? 'Oil coefficient by horizon (6→4 %)' : 'Oljekoeffisient etter horisont (6→4 %)', gas04: en ? 'Gas coefficient 0.4 % per bcm' : 'Gasskoeffisient 0,4 % per mrd. Sm³' };
    const altTbl = AL ? `<div class="tbl-wrap"><table class="fut-tbl peace-cases"><thead><tr><th>${en ? 'Alternative assumption' : 'Annen forutsetning'}</th><th class="r">Brent Δ</th><th class="r">TTF Δ</th><th class="r">${en ? 'Value Δ' : 'Verdi Δ'}</th></tr></thead><tbody>
      ${AL.gasShapes.filter((g) => g.k !== 'central').map((g) => `<tr><td>${gsN[g.k]}</td><td class="r">${psg(g.dOil)}</td><td class="r">${psg(g.dGas)}</td><td class="r">${pct(g.vChg, 1)}</td></tr>`).join('')}
      ${AL.coef.filter((c) => c.k !== 'oil6').map((c) => `<tr><td>${cvN[c.k]}</td><td class="r">${psg(c.dOil)}</td><td class="r">${psg(c.dGas)}</td><td class="r">${pct((c.value / Vv.baseline - 1) * 100, 1)}</td></tr>`).join('')}
      <tr><td>${en ? `OPEC+ holds peace Brent at $${AL.floor.level}` : `OPEC+ holder Brent på ${AL.floor.level} dollar med fred`}</td><td class="r">${psg(AL.floor.dOil)}</td><td class="r">${psg(AL.floor.dGas)}</td><td class="r">${pct((AL.floor.value / Vv.baseline - 1) * 100, 1)}</td></tr>
      </tbody></table></div><p class="muted small">${en ? 'Peace vs the market path, 2028–31 average; value change of the shelf vs its market value under the same assumption. Central: Brent −3.4, TTF −2.4, value −4.0 %. The gas path shape changes the shelf\'s level by up to ±NOK 60–110 bn, but the peace effect stays at about −4 %. The price floor is the breakeven argument made binding: US shale needs ≈ $64 WTI in 2025 money for new wells, and OPEC+ may defend the high $60s.' : 'Fred mot markedsbanen, snitt 2028–31; verdiendring mot sokkelens markedsverdi med samme forutsetning. Sentralt: Brent −3,4, TTF −2,4, verdi −4,0 %. Formen på gassbanen flytter sokkelens nivå med opptil ±60–110 mrd. kroner, men fredseffekten holder seg rundt −4 %. Prisgulvet er balansepris-argumentet gjort bindende: amerikansk skifer trenger ≈ 64 dollar WTI i 2025-kroner for nye brønner, og OPEC+ kan forsvare høye 60-tall.'}</p>` : '';
    const R = P.robust;
    const gridTbl = R ? `<div class="tbl-wrap"><table class="fut-tbl peace-cases"><thead><tr><th>${en ? 'Full peace / escalation' : 'Full fred / opptrapping'}</th><th class="r">Brent Δ</th><th class="r">TTF Δ</th><th class="r">${en ? 'SQ – market' : 'SQ – marked'}</th></tr></thead><tbody>
      ${R.grid.map((g) => `<tr><td>${Math.round(g.pf * 100)} % / ${Math.round(g.pe * 100)} %</td><td class="r">${psg(g.dOil)}</td><td class="r">${psg(g.dGas)}</td><td class="r">${psg(g.sqGapOil)} / ${psg(g.sqGapGas)}</td></tr>`).join('')}
      ${R.premSens.map((g) => `<tr><td>${en ? 'Market path' : 'Markedsbanen'} ${esc(g.name)}</td><td class="r">${psg(g.dOil)}</td><td class="r">${psg(g.dGas)}</td><td class="r">${psg(g.sqGapOil)} / ${psg(g.sqGapGas)}</td></tr>`).join('')}
      <tr><td>${en ? 'Low gas path (Cal-28 ≈ €27)' : 'Lav gassbane (Cal-28 ≈ 27 euro)'}</td><td class="r">${psg(R.gasLow.dOil)}</td><td class="r">${psg(R.gasLow.dGas)}</td><td class="r">${psg(R.gasLow.sqGapOil)} / ${psg(R.gasLow.sqGapGas)}</td></tr>
      </tbody></table></div><p class="muted small">${esc(peaceL(R.note))} ${en ? 'Price coefficients: 1 mb/d is ≈ 1 % of world supply; with a demand elasticity of 0.1 and other supply of 0.06 that gives ≈ 6 % per mb/d (3 % with the longer-run demand elasticity of 0.26 from Kilian and Murphy); OPEC+ and shale are modelled separately. Gas: 10 bcm is ≈ 1.8 % of LNG trade; in 2019 LNG grew ≈ 50 bcm and TTF fell 41 %, i.e. at most 0.8 % per bcm (demand also fell). We use 0.6 %.' : 'Priskoeffisienter: 1 mill. fat/dag er ≈ 1 % av verdens tilbud; med etterspørselselastisitet 0,1 og annet tilbud 0,06 gir det ≈ 6 % per mill. fat/dag (3 % med den lengre elastisiteten 0,26 fra Kilian og Murphy); OPEC+ og skifer er modellert for seg. Gass: 10 mrd. Sm³ er ≈ 1,8 % av LNG-handelen; i 2019 økte LNG ≈ 50 mrd. Sm³ og TTF falt 41 %, altså høyst 0,8 % per mrd. Sm³ (etterspørselen falt også). Vi bruker 0,6 %.'}</p>` : '';
    const brN = { me: en ? 'Middle East only' : 'Bare Midtøsten', ua: en ? 'Ukraine only' : 'Bare Ukraina' };
    const branchTbl = P.branches ? `<div class="tbl-wrap"><table class="fut-tbl peace-br"><thead><tr><th>${en ? 'Partial peace vs status quo' : 'Delvis fred mot status quo'}</th>${P.years.filter((y) => y >= 2027).map((y) => `<th class="r">${y}</th>`).join('')}</tr></thead><tbody>
      ${P.branches.map((b) => `<tr><td>${brN[b.k]}: ${en ? 'extra oil, mb/d' : 'mer olje, mill. fat/dag'}</td>${b.oil.net.map((v) => `<td class="r">${psg2(v)}</td>`).join('')}</tr><tr><td>${brN[b.k]}: Brent $</td>${b.oil.tot.map((v) => `<td class="r">${psg(v)}</td>`).join('')}</tr><tr><td>${brN[b.k]}: ${en ? 'extra gas, bcm' : 'mer gass, mrd. Sm³'}</td>${b.gas.net.map((v) => `<td class="r">${psg(v)}</td>`).join('')}</tr><tr class="peace-row"><td>${brN[b.k]}: TTF €</td>${b.gas.tot.map((v) => `<td class="r">${psg(v)}</td>`).join('')}</tr>`).join('')}
      </tbody></table></div>` : '';
    const vYrs = (Vv && Vv.yearly) ? Vv.yearly.filter((r) => r.y >= 2027 && r.y <= 2034) : [];
    const yearTbl = vYrs.length ? `<div class="tbl-wrap"><table class="fut-tbl peace-cases"><thead><tr><th>${en ? 'Year' : 'År'}</th><th class="r">${en ? 'Revenue Δ' : 'Inntekt Δ'}</th><th class="r">${en ? 'Tax Δ' : 'Skatt Δ'}</th><th class="r">${en ? 'PV after tax Δ' : 'NV etter skatt Δ'}</th></tr></thead><tbody>
      ${vYrs.map((r) => `<tr><td>${r.y}</td><td class="r">${nf(r.dRev, 1)}</td><td class="r">${nf(r.dTax, 1)}</td><td class="r">${nf(r.dPv, 1)}</td></tr>`).join('')}
      </tbody></table></div><p class="muted small">${en ? 'Peace minus market path, NOK bn (real 2025); PV at 8 % real. ' : 'Fred minus markedsbanen, mrd. kr (faste 2025-kroner); nåverdi med 8 % reell rente. '}${esc(peaceL(Vv.taxNote || ''))}</p>` : '';
    const pts = (k) => `<ul class="fut-points">${P[k].map((x) => `<li>${esc(peaceL(x))}</li>`).join('')}</ul>`;
    const o28 = peaceAt(P.oil.peace, 2028) - peaceAt(P.oil.baseline, 2028); const g28 = peaceAt(P.gas.peace, 2028) - peaceAt(P.gas.baseline, 2028);
    const pctAvg = (k) => (peaceAvg(P[k].peace, 2028, 2031) / peaceAvg(P[k].baseline, 2028, 2031) - 1) * 100;
    return `<div class="card section-gap peace-card" id="peace">
      <div class="card-head"><div><h2>${esc(peaceL(P.title))}</h2><span class="muted">${en ? 'Ceasefire and peace in Ukraine and the Middle East by end-2027 · annual averages, real 2025 money' : 'Våpenhvile og fred i Ukraina og Midtøsten innen utgangen av 2027 · årssnitt, faste 2025-priser'}</span></div></div>
      <p class="peace-lead">${esc(peaceL(P.lead))}</p>
      ${sumTbl}
      <div class="kpis k4 peace-kpis">
        <div class="kpi"><div class="l">${en ? 'Brent 2028, peace' : 'Brent 2028, fred'}</div><div class="v">$${pf(peaceAt(P.oil.peace, 2028))}</div><div class="s">${en ? 'market' : 'markedet'} $${pf(peaceAt(P.oil.baseline, 2028))} · <span class="neg">${psg(o28)}</span></div></div>
        <div class="kpi"><div class="l">${en ? 'Gas 2028, peace' : 'Gass 2028, fred'}</div><div class="v">€${pf(peaceAt(P.gas.peace, 2028))}<span class="u">/MWh</span></div><div class="s">${en ? 'market' : 'markedet'} €${pf(peaceAt(P.gas.baseline, 2028))} · <span class="neg">${psg(g28)}</span></div></div>
        <div class="kpi hl"><div class="l">${en ? 'Peace vs market, 2028–31' : 'Fred mot markedet, 2028–31'}</div><div class="v">${pct(pctAvg('oil'), 0)} / ${pct(pctAvg('gas'), 0)}</div><div class="s">${en ? 'oil / gas' : 'olje / gass'}</div></div>
        ${Vv ? `<div class="kpi"><div class="l">${en ? 'Shelf value, peace' : 'Sokkelens verdi, fred'}</div><div class="v">${pct((Vv.peace / Vv.baseline - 1) * 100, 1)}</div><div class="s">${en ? 'NOK' : ''} ${nf(Vv.peace, 0)} ${en ? 'bn vs' : 'mrd. kr mot'} ${nf(Vv.baseline, 0)}</div></div>` : ''}
      </div>
      <div class="grid g-2 section-gap">
        <div><h3 class="peace-h3">${en ? 'Brent, USD per barrel' : 'Brent, dollar per fat'}</h3><div class="chart-box peace-chart"><canvas id="c-peace-oil"></canvas></div>${tbl('oil', '$/bbl')}</div>
        <div><h3 class="peace-h3">${en ? 'European gas (TTF), EUR per MWh' : 'Europeisk gass (TTF), euro per MWh'}</h3><div class="chart-box peace-chart"><canvas id="c-peace-gas"></canvas></div>${tbl('gas', '€/MWh')}</div>
      </div>
      <p class="muted small">${esc(peaceL(P.bands))}</p>
      <h3 class="peace-h3 section-gap">${en ? 'Where we start (December 2026)' : 'Utgangspunktet (desember 2026)'}</h3>${pts('start')}
      <h3 class="peace-h3 section-gap">${en ? 'Five outcomes – and the market in between' : 'Fem utfall – og markedet midt imellom'}</h3>${treeTbl}
      ${P.probNote ? `<p class="muted small">${esc(peaceL(P.probNote))}</p>` : ''}
      ${uncTbl ? `<h3 class="peace-h3 section-gap">${en ? 'How sure is the answer?' : 'Hvor sikkert er svaret?'}</h3>${uncTbl}` : ''}
      ${altTbl ? `<h3 class="peace-h3 section-gap">${en ? 'Other assumptions, same question' : 'Andre forutsetninger, samme spørsmål'}</h3>${altTbl}` : ''}
      <div class="grid g-2 section-gap"><div><h3 class="peace-h3">${en ? 'Does the answer depend on the probabilities?' : 'Avhenger svaret av sannsynlighetene?'}</h3>${gridTbl}</div><div><h3 class="peace-h3">${en ? 'Partial peace: the two building blocks' : 'Delvis fred: de to byggeklossene'}</h3>${branchTbl}</div></div>
      <h3 class="peace-h3 section-gap">${en ? 'Oil: from barrels to price (full peace vs status quo)' : 'Olje: fra fat til pris (full fred mot status quo)'}</h3>
      <div class="grid g-2"><div>${volTbl('oil', psg2)}</div><div>${brTbl('oil', '$/bbl')}</div></div>
      <h3 class="peace-h3 section-gap">${en ? 'Gas: from volumes to price (full peace vs status quo)' : 'Gass: fra volum til pris (full fred mot status quo)'}</h3>
      <div class="grid g-2"><div>${volTbl('gas', psg)}</div><div>${brTbl('gas', '€/MWh')}</div></div>
      <div class="grid g-2 section-gap">
        <div><h3 class="peace-h3">${en ? 'Other cases' : 'Andre tilfeller'}</h3>${caseTbl}</div>
        <div><h3 class="peace-h3">${en ? 'What moves the result' : 'Hva som flytter resultatet'}</h3>${torTbl}</div>
      </div>
      <div class="grid g-2 section-gap">
        <div><h3 class="peace-h3">${en ? 'Shelf value on the full path' : 'Sokkelens verdi på hele banen'}</h3>${valTbl}</div>
        <div><h3 class="peace-h3">${en ? 'Beyond 2031' : 'Etter 2031'}</h3>${lrTbl}</div>
      </div>
      ${yearTbl ? `<h3 class="peace-h3 section-gap">${en ? 'Year by year: where the value goes' : 'År for år: hvor verdien blir av'}</h3>${yearTbl}` : ''}
      <div class="grid g-2 section-gap">
        <div><h3 class="peace-h3">${en ? 'What it means for the Norwegian shelf' : 'Hva det betyr for norsk sokkel'}</h3>${pts('ncs')}${P.ncsExtra ? pts('ncsExtra') : ''}${P.ncsExtra2 ? pts('ncsExtra2') : ''}</div>
        <div><h3 class="peace-h3">${en ? 'Risks to the scenario' : 'Risiko i scenarioet'}</h3>${pts('risks')}</div>
      </div>
      <h3 class="peace-h3 section-gap">${en ? 'History as a guide' : 'Historien som rettesnor'}</h3>${hist}
      <details class="cf section-gap peace-more"><summary>${en ? 'Method: anchors, premium check and judgement register' : 'Metode: ankre, premiesjekk og skjønn'}</summary>
        <h3 class="peace-h3 section-gap">${en ? 'Conventions' : 'Forutsetninger'}</h3>${pts('conventions')}
        <div class="grid g-2 section-gap"><div><h3 class="peace-h3">${en ? 'Market path anchors, Brent ($/bbl)' : 'Ankre for markedsbanen, Brent (dollar/fat)'}</h3>${anchors('oil')}</div><div><h3 class="peace-h3">${en ? 'Market path anchors, TTF (€/MWh)' : 'Ankre for markedsbanen, TTF (euro/MWh)'}</h3>${anchors('gas')}</div></div>
        <div class="grid g-2 section-gap"><div><h3 class="peace-h3">${en ? 'Premium check (Brent)' : 'Premiesjekk (Brent)'}</h3>${prem}</div><div><h3 class="peace-h3">${en ? 'Judgement register' : 'Skjønnsregister'}</h3>${judg}</div></div>
      </details>
      <p class="muted small section-gap">${en ? 'Sources' : 'Kilder'}: ${P.sources.map((x) => `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(en && x.orgEn ? x.orgEn : x.org)} – ${esc(en && x.pubEn ? x.pubEn : x.pub)}</a>${x.got ? ` (${en ? 'retrieved' : 'hentet'} ${esc(x.got)})` : ''}`).join(' · ')}. ${en ? 'Market path and scenarios are Feltverdi\'s own estimates built on these sources; not investment advice.' : 'Markedsbane og scenarioer er Feltverdis egne anslag bygget på disse kildene; ikke investeringsråd.'} ${en ? 'Updated' : 'Oppdatert'} ${esc(P.asOf)} · v${P.version}.</p>
    </div>`;
  }
  function drawPeaceCharts(P) {
    if (!window.Chart) return;
    const en = state.lang === 'en';
    const mk = (k, color, unit) => {
      const pts = (arr) => (arr || []).map(([y, v]) => ({ x: y, y: v }));
      return { type: 'line', data: { datasets: [
        { label: en ? 'Actual / estimate' : 'Faktisk / anslag', data: pts(P[k].actual), borderColor: color, backgroundColor: color, borderWidth: 3, pointRadius: 4 },
        { label: 'P10', data: pts(P[k].low), borderColor: 'rgba(0,0,0,0)', pointRadius: 0, hideLegend: true },
        { label: en ? 'Peace, P10–P90' : 'Fred, P10–P90', data: pts(P[k].high), borderColor: 'rgba(0,0,0,0)', backgroundColor: 'rgba(52, 199, 89, 0.14)', fill: '-1', pointRadius: 0 },
        { label: en ? 'Market path' : 'Markedsbanen', data: pts(P[k].baseline), borderColor: COLORS.text, backgroundColor: COLORS.text, borderWidth: 2, borderDash: [6, 4], pointRadius: 3 },
        { label: 'Status quo', data: pts(P[k].sq), borderColor: '#8a8f98', backgroundColor: '#8a8f98', borderWidth: 1.5, borderDash: [2, 3], pointRadius: 0 },
        { label: en ? 'Peace' : 'Fred', data: pts(P[k].peace), borderColor: '#1f9d55', backgroundColor: '#1f9d55', borderWidth: 2.6, pointRadius: 3.5 },
      ] }, options: {
        maintainAspectRatio: false, animation: false, parsing: false, interaction: { mode: 'nearest', axis: 'x', intersect: false },
        scales: { x: { type: 'linear', min: 2025, max: 2031, ticks: { stepSize: 1, callback: (v) => String(v) }, grid: { display: false } }, y: { beginAtZero: true, ticks: { callback: (x) => nf(x) } } },
        plugins: { filler: { propagate: false }, legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 }, filter: (item, data) => !data.datasets[item.datasetIndex].hideLegend } },
          tooltip: { filter: (c) => !c.dataset.hideLegend, callbacks: { title: (items) => (items.length ? String(items[0].parsed.x) : ''), label: (c) => `${c.dataset.label}: ${pf(c.parsed.y)} ${unit}` } } },
      } };
    };
    charts.push(new Chart($('#c-peace-oil'), mk('oil', COLORS.oil, 'USD/bbl')));
    charts.push(new Chart($('#c-peace-gas'), mk('gas', COLORS.gas, 'EUR/MWh')));
  }

  // The Futures section menu: jump to a section, close on outside click or Escape, and show the section being read.
  function futJump(el) {
    const nav = $('.fut-jump', el); if (!nav) return;
    const det = $('details', nav); const cur = $('.fut-jump-cur', nav); const items = $$('[data-jump]', nav);
    const secs = items.map((b) => document.getElementById(b.dataset.jump)).filter(Boolean);
    const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    items.forEach((b) => b.addEventListener('click', () => {
      det.open = false;
      const tgt = document.getElementById(b.dataset.jump);
      if (tgt) tgt.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    }));
    let raf = 0;
    const mark = () => {
      raf = 0;
      const bar = document.querySelector('.top'); if (bar) document.documentElement.style.setProperty('--fut-top', Math.round(bar.getBoundingClientRect().bottom) + 'px');
      const line = nav.getBoundingClientRect().bottom + 24;
      let act = null; for (const sec of secs) if (sec.getBoundingClientRect().top <= line) act = sec;
      items.forEach((b) => b.classList.toggle('on', !!act && b.dataset.jump === act.id));
      const on = act && items.find((b) => b.dataset.jump === act.id);
      cur.textContent = on ? on.textContent : '';
      nav.classList.toggle('has-cur', !!on);
    };
    const onScroll = () => { if (!nav.isConnected) return off(); if (!raf) raf = requestAnimationFrame(mark); };
    const onClick = (e) => { if (!nav.isConnected) return off(); if (det.open && !nav.contains(e.target)) det.open = false; };
    const onKey = (e) => { if (!nav.isConnected) return off(); if (e.key === 'Escape' && det.open) { det.open = false; $('summary', nav).focus(); } };
    function off() { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); document.removeEventListener('click', onClick); document.removeEventListener('keydown', onKey); }
    if (state.futJumpOff) state.futJumpOff();
    state.futJumpOff = off;
    window.addEventListener('scroll', onScroll, { passive: true }); window.addEventListener('resize', onScroll); document.addEventListener('click', onClick); document.addEventListener('keydown', onKey);
    mark();
  }
  function energyCard(E) {
    const last = E.years[E.years.length - 1];
    const pick = E.years.filter((y) => y.year % 10 === 5 || y.year === last.year || y.year >= last.year - 4).filter((y, i, a) => a.findIndex((z) => z.year === y.year) === i);
    const tot = energyTotal(last);
    const head = ENERGY_KEYS.map((k) => `<th class="r">${t('en_' + k)}</th>`).join('');
    return `<div class="card section-gap" id="fut-energy">
      <div class="card-head"><h2>${t('futEnergy')}</h2><span class="muted">${t('futEnergySub', E.years[0].year, last.year)}</span></div>
      <div class="kpis k4 fut-energy-kpis">
        <div class="kpi"><div class="l">${t('futEnergyTotal', last.year)}</div><div class="v">${nf(tot, 0)} EJ</div><div class="s">${t('futEnergyGrowth', pct((tot / energyTotal(E.years[E.years.length - 2]) - 1) * 100, 1))}</div></div>
        <div class="kpi hl"><div class="l">${t('futEnergyFossil')}</div><div class="v">${pct(energyFossil(last) / tot * 100, 1)}</div><div class="s">${t('futEnergyFossilSub', pct(energyFossil(E.years[0]) / energyTotal(E.years[0]) * 100, 0), E.years[0].year)}</div></div>
        <div class="kpi"><div class="l">${t('en_oil')}</div><div class="v">${pct(last.oil / tot * 100, 1)}</div><div class="s">${nf(last.oil, 0)} EJ</div></div>
        <div class="kpi"><div class="l">${t('futEnergyLow')}</div><div class="v">${pct((tot - energyFossil(last)) / tot * 100, 1)}</div><div class="s">${t('futEnergyLowSub')}</div></div>
      </div>
      <div class="chart-box" style="height:380px"><canvas id="c-fut-energy"></canvas></div>
      <details class="cf section-gap"><summary>${t('futEnergyTable')}</summary>
        <div class="tbl-wrap"><table class="fut-tbl energy-tbl"><thead><tr><th>${t('year')}</th>${head}<th class="r">${t('futEnergyTot')}</th><th class="r">${t('futEnergyFossilCol')}</th></tr></thead><tbody>
        ${pick.map((y) => `<tr><td>${y.year}</td>${ENERGY_KEYS.map((k) => `<td class="r">${nf(y[k] || 0, (y[k] || 0) < 10 ? 1 : 0)}</td>`).join('')}<td class="r"><strong>${nf(energyTotal(y), 0)}</strong></td><td class="r">${pct(energyFossil(y) / energyTotal(y) * 100, 1)}</td></tr>`).join('')}
        </tbody></table></div></details>
      <p class="muted small" style="margin-top:10px">${t('futEnergyNote')}</p>
    </div>`;
  }
  function drawEnergyChart(E) {
    const cv = $('#c-fut-energy');
    if (!cv || !window.Chart) return;
    const col = energyColors();
    const labels = E.years.map((y) => y.year);
    const ds = ENERGY_KEYS.map((k) => ({ type: 'bar', label: t('en_' + k), data: E.years.map((y) => y[k] || 0), backgroundColor: col[k], stack: 'e', yAxisID: 'y', order: 2,
      borderWidth: 0, categoryPercentage: 0.9, barPercentage: 1 }));
    ds.push({ type: 'line', label: t('futEnergyFossilCol'), data: E.years.map((y) => energyFossil(y) / energyTotal(y) * 100), borderColor: COLORS.ink, borderWidth: 2, pointRadius: 0, yAxisID: 'y1', order: 1, tension: 0.2 });
    charts.push(new Chart(cv, {
      data: { labels, datasets: ds },
      options: { maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
        scales: {
          x: { stacked: true, grid: { display: false }, ticks: yearTicks() },
          y: { stacked: true, beginAtZero: true, title: { display: true, text: 'EJ' }, ticks: { callback: (x) => nf(x) } },
          y1: { position: 'right', min: 0, max: 100, grid: { display: false }, ticks: { callback: (x) => `${x} %` } },
        },
        plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } }, tooltip: { callbacks: { label: (c) => (c.dataset.yAxisID === 'y1' ? `${c.dataset.label}: ${nf(c.raw, 1)} %` : `${c.dataset.label}: ${nf(c.raw, 1)} EJ`) } } } },
    }));
  }

  // World energy use to 2050: history (Energy Institute) and the outlooks (IEA, DNV, Rystad), as published.
  function energyOutlookCard(O, E) {
    const C = O.context || {};
    const iea = O.series.find((s) => s.org === 'IEA'); const dnv = O.series.find((s) => s.org === 'DNV'); const ry = O.series.find((s) => s.org === 'Rystad Energy');
    const at = (s, y) => (s.points.find((p) => p[0] === y) || [])[1];
    const last = E ? E.years[E.years.length - 1] : null;
    return `<div class="card section-gap" id="fut-eo">
      <div class="card-head"><h2>${t('futEO')}</h2><span class="muted">${t('futEOSub')}</span></div>
      <div class="chart-box" style="height:360px"><canvas id="c-fut-eo"></canvas></div>
      <ul class="fut-points">${t('futEOPoints', { ie25: at(iea, 2025), ie35: at(iea, 2035), ie50: at(iea, 2050), cps50: C.ieaCps2050, nze50: C.ieaNze2050, ren25: C.ieaRen2025, ren50: C.ieaRen2050,
        dPeak: at(dnv, 2040), d60: at(dnv, 2060), fNow: C.dnvFossilNow, f50: C.dnvFossil2050, f60: C.dnvFossil2060, opec: C.opecGrowth2050, ry25: ry ? at(ry, 2025) : '–', ry50: ry ? at(ry, 2050) : '–', ryG: ry && at(ry, 2025) ? nf((at(ry, 2050) / at(ry, 2025) - 1) * 100, 0) : '–', ei: last ? nf(energyTotal(last), 0) : '–', eiY: last ? last.year : '' })}</ul>
      <p class="muted small">${t('futEODef')}</p>
    </div>`;
  }
  // Looking back: what the EIA expected in 2015 (International Energy Outlook 2016, history as of May 2015) against what
  // happened (the EIA's own international statistics today). The EIA has since revised its history (2012: 549 then,
  // 526 now – partly a new way of counting renewable power), so the projection is rebased: its growth from 2012 is
  // applied to today's figure for 2012. Years between the published ones are interpolated at a constant growth rate.
  const QBTU_EJ = 1.055056;
  function eiaCheckData(C) {
    const P = C.projection; const act = new Map(C.actual.points);
    const base = P.points.find((p) => p[0] === P.base)[1]; const k = act.get(P.base) / base;
    const pts = P.points.filter((p) => p[0] >= P.base).map(([y, v]) => [y, v * k]);
    const at = (y) => { for (let i = 1; i < pts.length; i++) { const [y0, v0] = pts[i - 1]; const [y1, v1] = pts[i]; if (y >= y0 && y <= y1) return v0 * (v1 / v0) ** ((y - y0) / (y1 - y0)); } return null; };
    const lastY = Math.max(...act.keys()); const endY = pts[pts.length - 1][0];
    return { pts, at, act, lastY, endY, raw: P.points, k };
  }
  function eiaCheckCard(C) {
    const D = eiaCheckData(C); const ej = (q) => nf(q * QBTU_EJ, 0);
    const pLast = D.at(D.lastY); const aLast = D.act.get(D.lastY);
    const grow = (a, b, n) => pct(((b / a) ** (1 / n) - 1) * 100, 1);
    const v = { y: D.lastY, end: D.endY, pEnd: ej(D.at(D.endY)), pLast: ej(pLast), aLast: ej(aLast), miss: nf((pLast / aLast - 1) * 100, 0),
      gP: grow(D.at(2015), D.at(D.endY), D.endY - 2015), gA: grow(D.act.get(2015), aLast, D.lastY - 2015),
      a19: ej(D.act.get(2019)), a20: ej(D.act.get(2020)), p20: ej(D.at(2020)), raw12: nf(C.projection.points.find((p) => p[0] === 2012)[1], 0), now12: nf(D.act.get(2012), 0),
      rawEnd: ej(C.projection.points.find((p) => p[0] === D.endY)[1]) };
    return `<div class="card section-gap" id="fut-eia">
      <div class="card-head"><h2>${t('futEia')}</h2><span class="muted">${t('futEiaSub')}</span></div>
      <div class="kpis k3 fut-eia-kpis">
        <div class="kpi"><div class="l">${t('futEiaKP', v.y)}</div><div class="v">${v.pLast} EJ</div><div class="s">${t('futEiaKPs', v.end, v.pEnd)}</div></div>
        <div class="kpi"><div class="l">${t('futEiaKA', v.y)}</div><div class="v">${v.aLast} EJ</div><div class="s">${t('futEiaKAs')}</div></div>
        <div class="kpi hl"><div class="l">${t('futEiaKM')}</div><div class="v">+${v.miss} %</div><div class="s">${t('futEiaKMs', v.y)}</div></div>
      </div>
      <div class="chart-box" style="height:340px"><canvas id="c-fut-eia"></canvas></div>
      <ul class="fut-points">${t('futEiaPoints', v)}</ul>
      <p class="muted small">${t('futEiaDef', v)}</p>
    </div>`;
  }
  function drawEiaCheck(C) {
    const cv = $('#c-fut-eia');
    if (!cv || !window.Chart) return;
    const D = eiaCheckData(C);
    const years = []; for (let y = C.actual.points[0][0]; y <= D.endY; y++) years.push(y);
    const pubYears = new Set(D.pts.map((p) => p[0]));
    charts.push(new Chart(cv, {
      type: 'line',
      data: { labels: years, datasets: [
        { label: t('futEiaAct'), data: years.map((y) => (D.act.has(y) ? D.act.get(y) * QBTU_EJ : null)), borderColor: COLORS.ink, backgroundColor: COLORS.ink, borderWidth: 2.4, pointRadius: 0, tension: 0.15 },
        { label: t('futEiaProj'), data: years.map((y) => { const p = D.at(y); return p == null ? null : p * QBTU_EJ; }), borderColor: COLORS.accent, backgroundColor: COLORS.accent, borderDash: [6, 4], borderWidth: 2.2, tension: 0,
          pointRadius: years.map((y) => (pubYears.has(y) ? 4 : 0)) },
      ] },
      options: { maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
        scales: { x: { grid: { display: false }, ticks: yearTicks() }, y: { suggestedMin: 420, title: { display: true, text: 'EJ' }, ticks: { callback: (x) => nf(x) } } },
        plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } }, tooltip: { callbacks: { label: (c) => (c.raw == null ? null : `${c.dataset.label}: ${nf(c.raw, 0)} EJ`) } } } },
    }));
  }
  // Year axis for every chart with years along the bottom: round years only (every 1, 2, 5, 10, 20 … years), flat,
  // at most 6 labels on a phone and 12 on a wider screen, so labels never crowd, tilt or land on odd years.
  // Hover text for a negative cash-flow bar: why that year is negative, from the row's own numbers (revenue, operating
  // costs, investment, decommissioning, tax). fmt turns a row amount into display text in the chart's currency.
  function negCfLines(r, fmt) {
    if (!r || !(r.fcf < 0)) return [];
    const W = t('cfWhy'); const rev = r.rev || 0, opex = r.opex || 0, decom = (r.decom || 0) + (r.abex || 0);
    let capex = r.capex || 0; const tax = r.tax || 0;
    const out = [];
    if (r.rev == null && r.opex == null && r.capex == null) return [];
    const q = r.q || 0;
    // decommissioning: an explicit amount, or investment in a year with no production after the field has produced
    if (decom > 0.005 || (q <= 0 && rev <= 0 && capex > 0 && r.end)) { const d = decom > 0.005 ? decom : capex; if (decom <= 0.005) capex = 0; out.push(q > 0 ? W.decomPart(fmt(d)) : W.decom(fmt(d))); }
    if (q <= 0 && rev <= 0 && capex > 0.005) out.push(W.dev(fmt(capex)));
    else if (q > 0 || rev > 0) {
      const pre = rev - opex - capex - decom, op = rev - opex - capex;
      if (op < 0) { if (opex > rev) out.push(W.opex(fmt(opex), fmt(rev))); else out.push(W.capex(fmt(capex), fmt(rev - opex))); }
      else if (pre >= 0 && tax > pre) { const x = W.tax(fmt(tax), fmt(pre)); out.push(r.dk ? x.split(':')[0] + '.' : x); }
    }
    const loss = rev - opex - capex - decom;
    if (tax < -0.005 && loss < 0) out.push(W.relief(fmt(-tax), pct(Math.min(100, -tax / -loss * 100), 0)));
    if (!out.length) return [];
    return ['', W.head, ...out.flatMap((s) => wrapTip(s))];
  }
  const cfEnd = (rows, i) => { const r = rows[i]; if (!r) return r; const before = rows.slice(0, i).some((x) => (x.q || 0) > 0); return before && !(r.q > 0) ? { ...r, end: true } : r; };
  function wrapTip(s, n = window.innerWidth < 600 ? 34 : 56) { const w = s.split(' '); const lines = []; let cur = ''; for (const x of w) { if (cur && (cur + ' ' + x).length > n) { lines.push(cur); cur = x; } else cur = cur ? cur + ' ' + x : x; } if (cur) lines.push(cur); return lines; }
  function yearTicks() {
    return { autoSkip: false, maxRotation: 0, minRotation: 0,
      callback(v) {
        const lab = this.getLabelForValue(v); const y = Number(lab);
        if (!Number.isInteger(y)) return lab;
        const ls = this.chart.data.labels; const span = Math.max(1, Number(ls[ls.length - 1]) - Number(ls[0]));
        const step = [1, 2, 5, 10, 20, 25, 50].find((s) => span / s <= (this.chart.width < 560 ? 6 : 12)) || 50;
        return y % step === 0 ? String(y) : '';
      } };
  }
  function drawEnergyOutlook(O, E) {
    const cv = $('#c-fut-eo');
    if (!cv || !window.Chart) return;
    const years = []; for (let y = 1965; y <= 2050; y++) years.push(y);
    const hist = new Map((E ? E.years : []).map((y) => [y.year, energyTotal(y)]));
    const col = { IEA: COLORS.accent, DNV: COLORS.mixed, 'Rystad Energy': RYSTAD_COLOR };
    const ds = [{ type: 'line', label: t('futEOHist'), data: years.map((y) => hist.get(y) ?? null), borderColor: COLORS.ink, backgroundColor: COLORS.ink, borderWidth: 2.4, pointRadius: 0, tension: 0.15 }];
    for (const s of O.series) {
      ds.push({ type: 'line', label: `${s.org} – ${s.scenario[state.lang] || s.scenario.nb}`, data: years.map((y) => (s.points.find((p) => p[0] === y) || [])[1] ?? null),
        borderColor: col[s.org] || COLORS.text, backgroundColor: col[s.org] || COLORS.text, borderDash: [6, 4], borderWidth: 2.2, spanGaps: true, tension: 0,
        pointRadius: years.map((y) => (s.points.some((p) => p[0] === y) ? 4 : 0)), pointStyle: years.map((y) => ((s.derived || []).includes(y) ? 'crossRot' : 'circle')) });
    }
    charts.push(new Chart(cv, {
      data: { labels: years, datasets: ds },
      options: { maintainAspectRatio: false, interaction: { mode: 'nearest', intersect: false },
        scales: { x: { grid: { display: false }, ticks: yearTicks() }, y: { beginAtZero: true, title: { display: true, text: 'EJ' }, ticks: { callback: (x) => nf(x) } } },
        plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } }, tooltip: { callbacks: { label: (c) => (c.raw == null ? null : `${c.dataset.label}: ${nf(c.raw, 0)} EJ`) } } } },
    }));
  }

  // ----- Infrastruktur: the pipeline network from the Norwegian shelf to Europe, with platforms, riser platforms and
  // terminals (Sodir FactMaps pipelines and FactPages facilities, built into pipelines.json) -----
  // Gas: the export trunk lines to the UK and the continent are drawn bold and labelled; feeder lines thinner.
  // Processing plants in Norway are squares, receiving terminals abroad circles.
  const TRUNK_LINES = new Set(['Langeled', 'Europipe I', 'Europipe II', 'Franpipe', 'Zeepipe I', 'Norpipe Gassledning', 'Vesterled', 'Baltic Pipe', 'Polarled', 'Åsgard Transport', 'Statpipe', 'Zeepipe II A', 'Zeepipe II B', 'Haltenpipe', 'Snøhvit Gassrør']);
  const EXPORT_LINES = new Set(['Langeled', 'Europipe I', 'Europipe II', 'Franpipe', 'Zeepipe I', 'Norpipe Gassledning', 'Vesterled', 'Baltic Pipe']);
  const INFRA = { gas: true, liquids: true, platforms: true, risers: true, terminals: true }; // map layers shown
  const lineKm = (f) => f.geometry.coordinates.reduce((s, line) => s + line.slice(1).reduce((a, p, i) => a + kmBetween({ lat: line[i][1], lon: line[i][0] }, { lat: p[1], lon: p[0] }), 0), 0);
  // Sodir's start and end points as readers know them: "ÅSGARD ERB" → Åsgard, "HEIMDAL HRP" → Heimdal,
  // "AASTA HANSTEEN PLEM" → Aasta Hansteen, "NYBRO TEE" → Nybro, "ST.FERGUS" → St Fergus, the Polish landfall → Niechorze.
  const facTitle = (raw) => {
    let s = String(raw || '').trim();
    if (/STATPIPE PLEM/i.test(s)) return 'Statpipe';
    if (/^Niechorze/i.test(s)) return 'Niechorze';
    if (/^NORPIPE Y$/i.test(s)) return state.lang === 'en' ? 'Norpipe (Ekofisk area)' : 'Norpipe (Ekofisk-området)';
    s = s.replace(/\s+(PLEM|ERB|HRP|TEE|SSTC)$/i, '').replace(/^ST\.\s*/i, 'ST ');
    return s.toLowerCase().replace(/(^|[\s/(-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()).replace(/\b(Rp|Dp|Lq|Fpso|Fpu|Bp)\b/g, (m) => m.toUpperCase());
  };
  const codePoint = (raw) => /SSTC|PLEM|TEE|SCP|-T$|\sY$/i.test(String(raw || '')); // tie-ins, valve and connection points, not places
  // Pipelines grouped by name (Sodir stores each segment separately): medium, length, largest diameter and the route –
  // followed from its first point along the largest-diameter segments (Statpipe: Statfjord B → Kårstø → Draupner S → …).
  function pipelineGroups(P) {
    const by = new Map();
    for (const f of P.features) {
      if (f.properties.connector) continue; // the unmapped last stretches are not counted in lengths or routes
      const p = f.properties; const k = p.name;
      if (!by.has(k)) by.set(k, { name: k, medium: p.medium, km: 0, dim: 0, segs: [], operator: p.operator, url: p.url, building: true });
      const g = by.get(k);
      const km = lineKm(f);
      g.km += km; g.dim = Math.max(g.dim, p.dim || 0); if (p.from && p.to) g.segs.push({ ...p, km }); g.building = g.building && p.building;
    }
    // The route: from each first point, follow the largest-diameter segment onwards; keep the longest such route
    // (Statpipe: Statfjord B → Kårstø → Draupner S → Ekofisk, not the Heimdal branch).
    const walk = (segs, start) => {
      const path = []; let cur = start; let km = 0; const used = new Set();
      while (cur && !path.includes(cur)) {
        path.push(cur);
        const next = segs.filter((s) => s.from === cur && !used.has(s)).sort((a, b) => (b.dim || 0) - (a.dim || 0))[0];
        if (!next) break; used.add(next); km += next.km; cur = next.to;
      }
      if (cur && !path.includes(cur)) path.push(cur);
      return { path, km };
    };
    return [...by.values()].map((g) => {
      const tos = new Set(g.segs.map((s) => s.to));
      const starts = [...new Set(g.segs.filter((s) => !tos.has(s.from)).map((s) => s.from))];
      const { path } = (starts.length ? starts : [(g.segs[0] || {}).from]).map((s) => walk(g.segs, s)).sort((a, b) => b.km - a.km)[0] || { path: [] };
      const via = path.slice(1, -1).filter((x) => !codePoint(x)).map(facTitle);
      return { ...g, operator: /^ingen/i.test(g.operator || '') ? null : g.operator,
        from: facTitle(path[0]), to: facTitle(path[path.length - 1]), via };
    });
  }
  function viewInfra(el) {
    if (!state.pipelines) {
      el.innerHTML = `<div class="loading">${t('infraLoading')}</div>`;
      fetch(dataUrl('pipelines.json')).then((r) => (r.ok ? r.json() : null)).then((p) => {
        if (!p) throw new Error('pipelines');
        state.pipelines = p; if (location.hash.startsWith('#/infrastruktur')) route({ keepScroll: true });
      }).catch(() => { if ($('#view .loading')) $('#view').innerHTML = `<div class="empty">${t('loadError')}</div>`; });
      return;
    }
    const P = state.pipelines; const I = P.installations || [];
    const groups = pipelineGroups(P);
    const gasG = groups.filter((g) => g.medium === 'gas'); const liqG = groups.filter((g) => g.medium !== 'gas');
    const sumKm = (gs) => gs.reduce((s, g) => s + g.km, 0);
    const risers = I.filter((i) => i.type === 'riser'); const platforms = I.filter((i) => i.type !== 'riser');
    const abroad = P.terminals.filter((x) => x.country !== 'NO'); const home = P.terminals.filter((x) => x.country === 'NO');
    const main = groups.filter((g) => g.km >= 100).sort((a, b) => b.km - a.km);
    const medium = (m) => t({ gas: 'futMapGas', oil: 'futMapOil', condensate: 'futMapCond' }[m]);
    const layer = (k, label, swatch) => `<button type="button" class="infra-layer${INFRA[k] ? ' on' : ''}" data-layer="${k}" aria-pressed="${INFRA[k]}">${swatch}${esc(label)}</button>`;
    el.innerHTML = `<div class="title-row"><div><h1>${t('infraTitle')}</h1><p class="lead">${t('infraLead')}</p></div></div>
      <div class="kpis">
        <div class="kpi hl"><div class="l">${t('infraKpiGas')}</div><div class="v">${nf(sumKm(gasG), 0)} km</div><div class="s">${t('infraKpiLines', gasG.length)}</div></div>
        <div class="kpi"><div class="l">${t('infraKpiLiq')}</div><div class="v">${nf(sumKm(liqG), 0)} km</div><div class="s">${t('infraKpiLines', liqG.length)}</div></div>
        <div class="kpi"><div class="l">${t('infraKpiInst')}</div><div class="v">${platforms.length}</div><div class="s">${t('infraKpiInstSub', risers.length)}</div></div>
        <div class="kpi"><div class="l">${t('infraKpiTerm')}</div><div class="v">${abroad.length}</div><div class="s">${t('infraKpiTermSub', home.length)}</div></div>
      </div>
      <div class="card section-gap">
        <div class="card-head"><h2>${t('infraMap')}</h2><span class="muted">${t('infraMapSub')}</span></div>
        <div class="infra-layers" role="group" aria-label="${esc(t('infraLayers'))}">
          ${layer('gas', t('infraLayerGas'), `<i class="ln" style="border-color:${COLORS.accent}"></i>`)}
          ${layer('liquids', t('infraLayerLiq'), `<i class="ln" style="border-color:${COLORS.oil}"></i>`)}
          ${layer('risers', t('infraLayerRiser'), '<i class="mk riser-mark"></i>')}
          ${layer('platforms', t('infraLayerPlat'), '<i class="mk inst-fixed"></i>')}
          ${layer('terminals', t('infraLayerTerm'), '<i class="mk term-mark"></i>')}
        </div>
        <div id="infra-map" class="infra-map" role="img" aria-label="${esc(t('infraMap'))}"></div>
        <div class="fut-legend"><span><i style="border-color:${COLORS.accent};border-top-width:4px"></i>${t('futMapExport')}</span><span><i style="border-color:${COLORS.gas};border-top-width:4px"></i>${t('futMapTrunk')}</span><span><i style="border-color:${COLORS.gas};opacity:.6"></i>${t('futMapFeeder')}</span><span><i style="border-color:${COLORS.oil}"></i>${t('futMapOil')}</span><span><i style="border-color:${COLORS.ngl}"></i>${t('futMapCond')}</span><span><i class="mk riser-mark"></i>${t('infraRiser')}</span><span><i class="mk inst-fixed"></i>${t('infraFixed')}</span><span><i class="mk inst-float"></i>${t('infraFloat')}</span><span><i class="sq"></i>${t('futMapPlant')}</span><span><i class="dot" style="border-color:${COLORS.accent}"></i>${t('futMapTerm')}</span></div>
        <p class="muted small infra-text">${t('futMapText', gasG.length, abroad.filter((x) => x.media.includes('gas')).length)} ${t('infraRiserText', risers.map((r) => r.name).join(', '))}</p>
      </div>
      <div class="card section-gap">
        <div class="card-head"><h2>${t('infraLines')}</h2><span class="muted">${t('infraLinesSub')}</span></div>
        <div class="tbl-wrap"><table class="infra-tbl"><thead><tr><th>${t('infraColLine')}</th><th class="col-med">${t('infraColMed')}</th><th>${t('infraColRoute')}</th><th class="r">${t('infraColKm')}</th><th class="r col-dim">${t('infraColDim')}</th><th class="col-op">${t('colOperator')}</th></tr></thead><tbody>
          ${main.map((g) => `<tr><td><strong class="infra-name">${esc(g.name.replace(/ Gassledning$/, ''))}</strong>${g.building ? ` <span class="tag">${t('infraBuilding')}</span>` : ''}<span class="muted small infra-med-m">${esc(medium(g.medium))}</span></td>
            <td class="col-med"><i class="med-dot" style="background:${g.medium === 'gas' ? COLORS.gas : g.medium === 'oil' ? COLORS.oil : COLORS.ngl}"></i>${esc(medium(g.medium))}</td>
            <td>${esc(g.from)} → ${esc(g.to)}${g.via.length ? `<span class="muted small infra-via">${t('infraVia', g.via.map(esc).join(', '))}</span>` : ''}</td><td class="r">${nf(g.km, 0)}</td><td class="r col-dim">${g.dim ? `${nf(g.dim, 0)}"` : '–'}</td><td class="col-op">${esc(shortCompany(g.operator || '–'))}</td></tr>`).join('')}
        </tbody></table></div>
      </div>
      <p class="muted small section-gap">${t('infraSource')}</p>`;
    drawInfraMap();
  }
  // A text label on the map, placed to one side of its point (pl-l, pl-r, pl-t). The text sits in an inner element:
  // Leaflet positions the marker itself with a CSS transform, which would override the side offset.
  const mapLabel = (text, cls) => L.divIcon({ className: 'map-label-anchor', html: `<span class="pipe-label ${cls}">${esc(text)}</span>`, iconSize: [0, 0], iconAnchor: [0, 0] });
  // Land fill for the Infrastruktur map: OpenStreetMap's land polygons (built into data/land/ by scripts/build-infra-land.js).
  // Zoomed out, one light outline for the whole map; from zoom 7, the detailed 4° × 2° tiles in view, loaded as needed.
  // Both keep the coast at full detail around each plant and terminal, so plants on islands (Kollsnes, Sture, Melkøya,
  // Nyhamna) or at the shore sit on land at every zoom. Falls back to the site's base map if the files are missing.
  const LAND_DETAIL_ZOOM = 7;
  async function wireLand(m) {
    // (its own pane under the pipelines: the land arrives after them, and would otherwise be drawn on top)
    if (!m.getPane('land')) m.createPane('land').style.zIndex = 350;
    const renderer = L.canvas({ padding: 0.3, pane: 'land' });
    const style = { stroke: false, fillColor: COLORS.land, fillOpacity: 1, interactive: false, renderer, pane: 'land' };
    const L_ = state.land || (state.land = { tiles: new Map() });
    const get = async (f) => { try { const r = await fetch(dataUrl('land/' + f)); return r.ok ? await r.json() : null; } catch { return null; } };
    if (L_.overview === undefined) { L_.overview = await get('overview.json'); L_.index = L_.overview ? await get('index.json') : null; }
    if (map !== m) return;
    if (!L_.overview) { if (state.coast) L.geoJSON(state.coast, { interactive: false, pane: 'land', style: { stroke: false, fillColor: COLORS.land, fillOpacity: 1 } }).addTo(m); return; }
    const overview = L.geoJSON(L_.overview, { style }).addTo(m);
    const detail = L.layerGroup().addTo(m);
    let shown = ''; let seq = 0;
    m.attributionControl.addAttribution('© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>');
    const update = async () => {
      const my = ++seq;
      const want = m.getZoom() >= LAND_DETAIL_ZOOM && L_.index ? L_.index.tiles.filter((t) => m.getBounds().pad(0.2).intersects([[t.bbox[0], t.bbox[1]], [t.bbox[2], t.bbox[3]]])) : [];
      const key = want.map((t) => t.file).join('|');
      if (key === shown) return;
      await Promise.all(want.filter((t) => !L_.tiles.has(t.file)).map(async (t) => L_.tiles.set(t.file, await get(t.file))));
      if (my !== seq || map !== m) return; // the view moved on while loading
      shown = key; detail.clearLayers();
      for (const t of want) if (L_.tiles.get(t.file)) L.geoJSON(L_.tiles.get(t.file), { style }).addTo(detail);
      overview.setStyle({ fillOpacity: want.length ? 0 : 1 });
    };
    m.on('moveend zoomend', update); update();
  }
  function drawInfraMap() {
    const box = $('#infra-map');
    const P = state.pipelines;
    if (!box || !window.L || !P) return;
    const narrow = box.clientWidth < 560;
    map = L.map(box, { zoomControl: true, scrollWheelZoom: false, attributionControl: true, minZoom: 3, maxZoom: 12, zoomSnap: 0.5, maxBounds: [[46, -30], [83, 50]] }).setView([58, 6], 5);
    map.attributionControl.setPrefix(false);
    map.attributionControl.addAttribution('Sodir');
    wireLand(map);
    // A connector is the last stretch into a plant that Sodir's map leaves out (e.g. Kalstø–Kårstø): drawn as a thin
    // dashed straight line and labelled as such.
    const tip = (p) => `<strong>${esc(p.name)}</strong><br>${esc(t({ gas: 'futMapGas', oil: 'futMapOil', condensate: 'futMapCond' }[p.medium]))}${p.dim ? ` · ${nf(p.dim, 0)}"` : ''}<br>${p.connector ? esc(t('infraConnector', nf(p.gapKm, 1), p.terminal)) : esc([p.from, p.to].filter(Boolean).map(facTitle).join(' → '))}${p.operator ? `<br>${esc(shortCompany(p.operator))}` : ''}`;
    const conn = (f, style) => (f.properties.connector ? { ...style, weight: Math.min(style.weight, 2), opacity: 0.75, dashArray: '2 5' } : style);
    const lineLayer = (features, style) => L.geoJSON({ type: 'FeatureCollection', features }, {
      style: (f) => conn(f, style(f)), onEachFeature: (f, l) => { l.bindTooltip(tip(f.properties), { className: 'fv-tip', sticky: true }); if (f.properties.url) l.on('click', () => window.open(f.properties.url, '_blank', 'noopener')); },
    });
    const gas = P.features.filter((f) => f.properties.medium === 'gas');
    const gasMapped = gas.filter((f) => !f.properties.connector); // for placing labels
    const layers = {
      liquids: lineLayer(P.features.filter((f) => f.properties.medium !== 'gas'), (f) => ({ color: f.properties.medium === 'oil' ? COLORS.oil : COLORS.ngl, weight: f.properties.dim >= 20 ? 2.4 : 1.6, opacity: 0.85, dashArray: f.properties.building ? '4 4' : null })),
      gas: L.layerGroup([
        lineLayer(gas.filter((f) => !TRUNK_LINES.has(f.properties.name)), (f) => ({ color: COLORS.gas, weight: 1.4, opacity: 0.55, dashArray: f.properties.building ? '4 4' : null })),
        lineLayer(gas.filter((f) => TRUNK_LINES.has(f.properties.name)), (f) => ({ color: EXPORT_LINES.has(f.properties.name) ? COLORS.accent : COLORS.gas, weight: Math.max(2.4, (f.properties.dim || 30) / 10), opacity: 0.95, dashArray: f.properties.building ? '5 4' : null })),
      ]),
      platforms: L.layerGroup(), risers: L.layerGroup(), terminals: L.layerGroup(),
    };
    // Labels on the export lines: each placed at sea near a chosen spot (snapped to the nearest point of that line) and
    // on a chosen side, so lines that run side by side (Franpipe and Zeepipe I) keep their labels apart.
    // Phones: terminal labels drop the country (and the "(Baltic Pipe)" note), Easington and Dunkerque move to the left
    // of their marker and the Franpipe label moves south.
    const LABEL_AT = { Langeled: [57.2, 1.7, 'l'], Vesterled: [59.0, 0.7, 't'], 'Europipe I': [56.6, 3.5, 'r'], 'Europipe II': [57.3, 5.6, 'r'], Franpipe: narrow ? [55.6, 2.3, 'l'] : [55.9, 2.4, 'l'], 'Zeepipe I': [53.1, 3.2, 'r'], 'Norpipe Gassledning': [54.6, 6.0, 'r'], 'Baltic Pipe': [55.4, 11.0, 't'] };
    // (phones: the area around Draupner and Sleipner is only a few millimetres wide, so Langeled and Vesterled go unlabelled
    // there – the lines still show and name themselves on touch)
    for (const [name, [la, lo, side]] of Object.entries(LABEL_AT)) {
      if (narrow && (name === 'Langeled' || name === 'Vesterled')) continue;
      let best = null;
      for (const x of gasMapped.filter((g) => g.properties.name === name)) for (const line of x.geometry.coordinates) for (const [lon, lat] of line) {
        const d = (lat - la) ** 2 + ((lon - lo) * Math.cos((la * Math.PI) / 180)) ** 2;
        if (!best || d < best.d) best = { d, lat, lon };
      }
      if (best) L.marker([best.lat, best.lon], { interactive: false, keyboard: false, icon: mapLabel(name.replace(/ Gassledning$/, ''), `pl-${side}`) }).addTo(layers.gas);
    }
    // Platforms and floating units (small squares and diamonds), and the riser platforms of the transport system
    // (larger, labelled once per hub: Draupner E and S are one label). Click: the field page, or Sodir's page.
    const fnText = (fs) => [...new Set(fs.map((x) => (t('instFn') || {})[x] || x.toLowerCase()))].join(', ');
    const fieldOf = (name) => name && state.data.fields.find((f) => f.name.toLowerCase() === name.toLowerCase());
    const labelled = new Set();
    for (const i of P.installations || []) {
      const riser = i.type === 'riser';
      const f = fieldOf(i.field);
      // (the shape sits in an inner element: Leaflet positions the marker with a CSS transform, which would undo a rotation)
      const icon = L.divIcon({ className: 'inst-icon', html: `<span class="${riser ? 'riser-mark' : i.type === 'floating' ? 'inst-float' : 'inst-fixed'}"></span>`, iconSize: riser ? [14, 14] : [8, 8], iconAnchor: riser ? [7, 7] : [4, 4] });
      const m = L.marker([i.lat, i.lon], { icon, keyboard: false, riseOnHover: true }).addTo(riser ? layers.risers : layers.platforms)
        .bindTooltip(`<strong>${esc(i.name)}</strong><br>${esc(t(riser ? 'infraRiser' : i.type === 'floating' ? 'infraFloat' : 'infraFixed'))}${i.system || i.field ? ` · ${esc(i.system || i.field)}` : ''}<br>${esc(fnText(i.functions))}${i.start ? `<br>${t('infraSince', i.start)}${i.depth ? ` · ${t('locDepth', nf(i.depth, 0))}` : ''}` : ''}${i.operator ? `<br>${esc(shortCompany(i.operator))}` : ''}`, { className: 'fv-tip', direction: 'top', offset: [0, riser ? -7 : -4] })
        .on('click', () => { if (f) location.hash = `#/felt/${f.slug}`; else if (i.url) window.open(i.url, '_blank', 'noopener'); });
      // One label per hub: Draupner to the east, Sleipner to the west, so the two (35 km apart) do not collide.
      const hub = i.name.split(' ')[0];
      if (riser && !labelled.has(hub) && hub !== 'Johan') {
        labelled.add(hub);
        L.marker([i.lat, i.lon], { interactive: false, keyboard: false, icon: mapLabel(hub, `riser-label ${hub === 'Sleipner' ? 'pl-l' : 'pl-r'}`) }).addTo(layers.risers);
      }
      void m;
    }
    // Plants in Norway (squares) and receiving terminals abroad (circles).
    // Label sides chosen so terminal names stay clear of the pipeline and hub labels: the UK terminals and Dunkerque to the
    // west (over land), Kollsnes below its marker and Mongstad above (Sture sits between them).
    const TERM_DIR = { 'St Fergus': narrow ? 'bottom' : 'left', Teesside: narrow ? 'right' : 'left', Easington: 'left', Dunkerque: 'left', Kollsnes: 'bottom', Mongstad: 'top', Emden: 'bottom' }; // Emden below, Dornum (30 km north) beside
    const OFFSET = { left: [-7, 0], right: [7, 0], bottom: [0, 6], top: [0, -6] };
    for (const tm of P.terminals) {
      const home = tm.country === 'NO';
      const dir = Object.entries(TERM_DIR).find(([n]) => tm.name.startsWith(n))?.[1] || 'right';
      const icon = L.divIcon({ className: home ? 'plant-mark' : 'term-mark', iconSize: [11, 11], iconAnchor: [5.5, 5.5] });
      L.marker([tm.lat, tm.lon], { icon, keyboard: false }).addTo(layers.terminals)
        .bindTooltip(`${esc(narrow ? tm.name.replace(/ \(.*\)$/, '') : tm.name)}${home || narrow ? '' : ` · ${esc(new Intl.DisplayNames([state.lang === 'en' ? 'en' : 'nb'], { type: 'region' }).of(tm.country))}`}`,
          { permanent: true, direction: dir, offset: OFFSET[dir], className: 'term-label' });
    }
    const order = ['liquids', 'gas', 'platforms', 'risers', 'terminals']; // drawn bottom to top
    const show = () => { for (const k of order) { if (INFRA[k]) layers[k].addTo(map); else map.removeLayer(layers[k]); } };
    show();
    // The North Sea and the continent, up to the Norwegian Sea (zoom out for the Barents Sea).
    map.fitBounds(narrow ? [[50.8, -2.4], [66.2, 18.2]] : [[51, -2.6], [66.8, 14.5]], { padding: [10, 10] });
    $$('.infra-layer').forEach((b) => b.addEventListener('click', () => {
      const k = b.dataset.layer; INFRA[k] = !INFRA[k];
      b.classList.toggle('on', INFRA[k]); b.setAttribute('aria-pressed', String(INFRA[k]));
      for (const x of order) map.removeLayer(layers[x]);
      show();
    }));
  }

  // ----- Location card on field and discovery pages: a map around the asset and the nearest fields and discoveries -----
  const kmBetween = (a, b) => {
    const R = 6371, rad = Math.PI / 180, dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  };
  // Everything that can be on the map: fields not shut down and discoveries, each with its page link.
  function locPlaces() {
    const fields = state.data.fields.filter((f) => Number.isFinite(f.lat) && f.status !== 'Shut down')
      .map((f) => ({ key: 'f:' + f.slug, name: f.name, lat: f.lat, lon: f.lon, href: `#/felt/${f.slug}`, kind: 'field', hc: f.hc, sub: tmap('status', f.status) }));
    const finds = ((state.finds && state.finds.discoveries) || []).filter((d) => Number.isFinite(d.lat))
      .map((d) => ({ key: 'd:' + d.id, name: d.name, lat: d.lat, lon: d.lon, href: `#/funn/${d.id}`, kind: 'find', hc: d.hc, sub: t('searchFind') }));
    return fields.concat(finds);
  }
  // asset: { key, name, lat, lon, hc, area, depth?, host? ({ name, slug, km }) }
  function locCard(a) {
    if (!Number.isFinite(a.lat)) return '';
    const near = locPlaces().filter((p) => p.key !== a.key).map((p) => ({ ...p, km: kmBetween(a, p) })).sort((x, y) => x.km - y.km).slice(0, 6);
    const ns = (v, pos, neg) => `${nf(Math.abs(v), 2)}° ${v >= 0 ? pos : neg}`;
    const sub = [tmap('area', a.area), `${ns(a.lat, 'N', 'S')}, ${ns(a.lon, t('east'), t('west'))}`, a.depth ? t('locDepth', nf(a.depth, 0)) : ''].filter(Boolean).join(' · ');
    return `<div class="card section-gap">
      <div class="card-head"><h2>${t('locTitle')}</h2><span class="muted">${esc(sub)}</span></div>
      <div class="loc-grid">
        <div id="loc-map" class="loc-map" role="img" aria-label="${esc(t('locTitle'))}: ${esc(a.name)}"></div>
        <aside class="loc-side">
          ${a.host ? `<p class="loc-host">${t('locHost', `<a href="#/felt/${esc(a.host.slug)}">${esc(a.host.name)}</a>`, a.host.km, !!a.host.planned)}</p>` : ''}
          <h3>${t('locNear')}</h3>
          <ul class="loc-near">${near.map((p) => `<li><a href="${p.href}">${esc(p.name)}</a><span class="muted">${esc(p.sub)}</span><span class="km">${nf(p.km, 0)} km</span></li>`).join('')}</ul>
        </aside>
      </div>
    </div>`;
  }
  function drawLocMap(a) {
    const box = $('#loc-map');
    if (!box || !window.L) return;
    map = L.map(box, { zoomControl: true, scrollWheelZoom: false, attributionControl: true, minZoom: 3, maxZoom: 11, zoomSnap: 0.5, maxBounds: [[46, -30], [83, 50]] })
      .setView([a.lat, a.lon], 6.5); // a view first: Leaflet needs one before lines are added
    map.attributionControl.setPrefix(false);
    map.attributionControl.addAttribution('<a href="https://www.naturalearthdata.com" target="_blank" rel="noopener">Natural Earth</a> · Sodir');
    if (state.coast) L.geoJSON(state.coast, { interactive: false, style: { stroke: false, fillColor: COLORS.land, fillOpacity: 1 } }).addTo(map);
    // Neighbours: fields as small grey dots, discoveries as dashed rings; hover for the name, click to open.
    for (const p of locPlaces()) {
      if (p.key === a.key) continue;
      const find = p.kind === 'find';
      L.circleMarker([p.lat, p.lon], { radius: find ? 4 : 4.5, color: COLORS.text, weight: 1, opacity: 0.5, fillColor: COLORS.text, fillOpacity: find ? 0 : 0.25, dashArray: find ? '2 2' : null }).addTo(map)
        .bindTooltip(`${esc(p.name)} · ${esc(p.sub)}`, { className: 'fv-tip', direction: 'top' })
        .on('click', () => { location.hash = p.href; });
    }
    // Planned host of a tie-back: a dashed line to it, labelled.
    let host = null;
    if (a.host) host = state.data.fields.find((f) => f.slug === a.host.slug && Number.isFinite(f.lat));
    if (host) {
      L.polyline([[a.lat, a.lon], [host.lat, host.lon]], { color: COLORS.accent, weight: 2, dashArray: '6 5', opacity: 0.9, interactive: false }).addTo(map);
      L.circleMarker([host.lat, host.lon], { radius: 6, color: COLORS.accent, weight: 2, fillColor: COLORS.surface, fillOpacity: 1 }).addTo(map)
        .bindTooltip(esc(host.name), { permanent: true, direction: 'right', offset: [8, 0], className: 'term-label' })
        .on('click', () => { location.hash = `#/felt/${host.slug}`; });
    }
    // The asset itself: a halo, a solid dot in its type colour and its name.
    const c = hcColor({ hc: a.hc || 'OIL', status: 'Producing' });
    L.circleMarker([a.lat, a.lon], { radius: 16, stroke: false, fillColor: c, fillOpacity: 0.18, interactive: false }).addTo(map);
    L.circleMarker([a.lat, a.lon], { radius: 8, color: COLORS.surface, weight: 2.5, fillColor: c, fillOpacity: 1 }).addTo(map)
      .bindTooltip(`<strong>${esc(a.name)}</strong>`, { permanent: true, direction: 'top', offset: [0, -10], className: 'term-label loc-label' });
    // View: the asset (and its host) with enough sea and coast around it to see where it is.
    const pts = [[a.lat, a.lon]]; if (host) pts.push([host.lat, host.lon]);
    map.fitBounds(L.latLngBounds(pts).pad(host ? 0.6 : 0), { padding: [40, 40], maxZoom: 7 });
    if (!host) map.setView([a.lat, a.lon], box.clientWidth < 500 ? 6 : 6.5);
  }

  // Map of the discoveries on the Nye funn page: circles sized by resources, coloured by type; producing fields faint.
  function drawFindsMap(rows) {
    const box = $('#finds-map');
    if (!box || !window.L) return;
    map = L.map(box, { zoomControl: true, scrollWheelZoom: false, attributionControl: true, minZoom: 3, maxZoom: 10, zoomSnap: 0.5, maxBounds: [[46, -30], [83, 50]] }).setView([64, 8], 4);
    map.attributionControl.setPrefix(false);
    map.attributionControl.addAttribution('<a href="https://www.naturalearthdata.com" target="_blank" rel="noopener">Natural Earth</a> · Sodir');
    if (state.coast) L.geoJSON(state.coast, { interactive: false, style: { stroke: false, fillColor: COLORS.land, fillOpacity: 1 } }).addTo(map);
    for (const f of state.data.fields) {
      if (!f.lat || f.status === 'Shut down') continue;
      L.circleMarker([f.lat, f.lon], { radius: 3, color: COLORS.text, weight: 1, opacity: 0.35, fillColor: COLORS.text, fillOpacity: 0.12 }).addTo(map)
        .bindTooltip(`${esc(f.name)} · ${esc(tmap('status', f.status))}`, { className: 'fv-tip', direction: 'top' })
        .on('click', () => { location.hash = `#/felt/${f.slug}`; });
    }
    const pts = [];
    const maxRes = Math.max(...rows.map((r) => r.res), 1);
    for (const r of [...rows].sort((a, b) => b.res - a.res)) {
      const d = r.d;
      if (!d.lat) continue;
      const c = hcColor({ hc: d.hc || 'OIL', status: 'Approved for production' });
      const est = r.res > 0;
      const rad = est ? 4 + 18 * Math.sqrt(r.res / maxRes) : 4;
      L.circleMarker([d.lat, d.lon], { radius: rad, color: c, weight: est ? 1.4 : 1.6, opacity: 0.95, fillColor: c, fillOpacity: est ? 0.45 : 0, dashArray: est ? null : '2 2' }).addTo(map)
        .bindTooltip(`<strong>${esc(d.name)}</strong><br>${esc(shortCompany(d.operator || '–'))} · ${esc(tmap('area', d.area))}<br>${est ? `${nf(r.res, r.res < 10 ? 1 : 0)} ${t('mmboe')}${Number.isFinite(r.npv) ? ` · ${t('colNpv')} ${money(r.npv)}` : ''}` : t('noEstimate')}`, { className: 'fv-tip', direction: 'top', offset: [0, -rad] })
        .on('click', () => { location.hash = `#/funn/${d.id}`; });
      pts.push([d.lat, d.lon]);
    }
    if (pts.length) map.fitBounds(L.latLngBounds(pts), { padding: [30, 30], maxZoom: 7 });
  }

  // ----- historical (whole-life) view -----
  function histAll() {
    const out = new Map();
    if (!state.hist) return out;
    for (const f of state.data.fields) {
      const h = V.valueHistory(f, state.hist, state.a, state.data.lastFullYear, { ...(state.overrides[f.slug] || {}), tiebacks: V.tiebacksOf(f, state.data.fields) });
      if (h) out.set(f.slug, h);
    }
    return out;
  }
  const irrText = (irr) => (irr == null ? '–' : irr < 0 ? '< 0 %' : irr >= 3 ? '> 300 %' : pct(irr * 100, 0));

  function viewHistory(el) {
    if (!state.hist) { el.innerHTML = `<div class="empty">${t('loadError')}</div>`; return; }
    const H = histAll();
    const R = state.hrank || (state.hrank = { sort: 'pre', asc: false, q: '', area: '' });
    const all = [...H.values()];
    const s = (k) => all.reduce((x, r) => x + r[k], 0);
    const pre = s('pre'), preHist = s('preHist'), prod = s('prodTotal'), prodHist = s('prodHist');
    const base = state.hist.cpiBaseYear;
    // shelf time series
    const byYear = new Map();
    for (const r of all) for (const row of r.rows) {
      const o = byYear.get(row.year) || { hist: 0, fc: 0 };
      if (row.hist) o.hist += row.pre; else o.fc += row.pre;
      byYear.set(row.year, o);
    }
    const years = [...byYear.keys()].filter((y) => y >= 1970 && y <= 2060).sort((a, b) => a - b);
    // shelf production by product (million boe per day): Sodir history + forecast × each field's remaining-reserve mix
    const lastY = state.data.lastFullYear, D = V.BOE_PER_SM3 / 365;
    const prodBy = new Map();
    const addP = (y, k, v) => { const o = prodBy.get(y) || { oil: 0, gas: 0, ngl: 0, fOil: 0, fGas: 0, fNgl: 0 }; o[k] += v; prodBy.set(y, o); };
    for (const f of state.data.fields) {
      for (const p of f.prod) if (p[0] <= lastY) { addP(p[0], 'oil', (p[1] + p[4]) * D); addP(p[0], 'gas', p[2] * D); addP(p[0], 'ngl', p[3] * D); }
      const h = H.get(f.slug); if (!h) continue;
      const m = V.mix(f);
      for (const r of h.rows) if (!r.hist && r.year > lastY && r.q > 0) { const q = r.q / 365; addP(r.year, 'fOil', q * m.liquids); addP(r.year, 'fGas', q * m.gas); addP(r.year, 'fNgl', q * m.ngl); }
    }
    const pYears = [...prodBy.keys()].filter((y) => y >= 1970 && y <= 2060).sort((a, b) => a - b);
    const cpi = new Map(state.hist.cpi), cpiNow = cpi.get(base);
    const brentReal = new Map(state.hist.prices.map(([y, b]) => [y, b * cpiNow / cpi.get(y)]));

    let rows = state.data.fields.filter((f) => H.has(f.slug)).map((f) => {
      const h = H.get(f.slug);
      return { f, href: `#/felt/${f.slug}`, name: f.name, area: tmap('area', f.area), areaKey: f.area, start: h.startYear, prodTotal: h.prodTotal, capex: h.capex, pre: h.pre, orig: h.npvPost, irr: h.irr == null ? -2 : h.irr, realised: h.prodTotal > 0 ? h.prodHist / h.prodTotal : 0 };
    }).filter((r) => (!R.q || r.name.toLowerCase().includes(R.q.toLowerCase())) && (!R.area || r.areaKey === R.area));
    const cols = [['name', t('colField')], ['area', t('colArea')], ['start', t('colStart'), 'r'], ['prodTotal', t('colLifeProd'), 'r'], ['capex', t('colCapexReal'), 'r'], ['pre', t('colPre'), 'r'], ['orig', t('colOrig'), 'r'], ['irr', t('colIrr'), 'r'], ['realised', t('colRealised'), 'r']];
    const key = cols.some((c) => c[0] === R.sort) ? R.sort : 'pre';
    rows.sort((a, b) => { const x = a[key], z = b[key]; const c = typeof x === 'string' ? x.localeCompare(z, 'nb') : x - z; return R.asc ? c : -c; });
    const cell = (r, k) => {
      if (k === 'name') return `<a href="${r.href}">${esc(r.name)}</a>`;
      if (k === 'prodTotal') return nf(r.prodTotal, 0);
      if (['capex', 'pre', 'orig'].includes(k)) return `<span class="${r[k] < 0 ? 'neg' : ''}">${money(r[k], { bare: true })}</span>`;
      if (k === 'irr') return irrText(r.irr === -2 ? null : r.irr);
      if (k === 'realised') return pct(r.realised * 100, 0);
      return esc(String(r[k]));
    };
    const src = state.hist.sources;
    el.innerHTML = `
      <section class="hero hero-grid">
        <div>
          <div class="eyebrow">${t('histEyebrow')}</div>
          <h1>${t('histTitle')}</h1>
          <div class="hero-value">${money(pre)}</div>
          <p class="hero-sub">${t('histIntro', base)}</p>
        </div>
      </section>
      <div class="kpis">
        <div class="kpi hl"><div class="l">${t('histKpiPre')}</div><div class="v">${money(pre)}</div><div class="s">${t('histKpiPreSub', pct(preHist / pre * 100, 0))}</div></div>
        <div class="kpi"><div class="l">${t('histKpiTax')}</div><div class="v">${money(s('tax'))}</div><div class="s">${t('histKpiTaxSub')}</div></div>
        <div class="kpi"><div class="l">${t('histKpiCapex')}</div><div class="v">${money(s('capex'))}</div><div class="s">${t('histKpiCapexSub')}</div></div>
        <div class="kpi"><div class="l">${t('histKpiProd')}</div><div class="v">${nf(prod / 1000, 1)}</div><div class="s">${t('histKpiProdSub', pct(prodHist / prod * 100, 0))}</div></div>
      </div>
      <div class="card section-gap">
        <div class="card-head"><h2>${t('histProdChart')}</h2><span class="muted">${t('histProdSub')}</span></div>
        <div class="chart-box" style="height:340px"><canvas id="c-hprod"></canvas></div>
      </div>
      <div class="card section-gap">
        <div class="card-head"><h2>${t('histChart')}</h2><span class="muted">${t('histChartSub', state.cur)}</span></div>
        <div class="chart-box" style="height:340px"><canvas id="c-hist"></canvas></div>
      </div>
      <div class="card section-gap">
        <div class="card-head"><h2>${t('histTable')}</h2></div>
        <div class="filters">
          <input type="search" id="hq" placeholder="${t('search')}" value="${esc(R.q)}" aria-label="${t('search')}">
          <select id="ha" aria-label="${t('filterArea')}"><option value="">${t('filterArea')}</option>${['North sea', 'Norwegian sea', 'Barents sea'].map((a) => `<option value="${a}"${R.area === a ? ' selected' : ''}>${tmap('area', a)}</option>`).join('')}</select>
          <span class="muted" style="align-self:center;margin-left:auto">${rows.length} · ${state.cur} ${t('mn')}/${t('bn')}</span>
        </div>
        <div class="tbl-wrap"><table><thead><tr>${cols.map(([k, l, c]) => {
          const tip = I18N[state.lang].histTips[k](base, pct(state.a.discount * 100, 1));
          return `<th class="sortable ${c || ''} ${key === k ? 'sorted' + (R.asc ? ' asc' : '') : ''}" data-sort="${k}" scope="col">${esc(l)}<button type="button" class="info" data-tip="${esc(tip)}" aria-label="${esc(t('infoLabel'))}: ${esc(l)}">i</button></th>`;
        }).join('')}</tr></thead>
        <tbody>${rows.map((r) => `<tr class="link" data-href="${r.href}">${cols.map(([k, , c]) => `<td class="${c || ''}">${cell(r, k)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
      </div>
      <div class="grid g-2 section-gap">
        <div class="card"><div class="card-head"><h2>${t('histSources')}</h2></div>
          <ul class="src-list">${src.map((x) => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.name)}</a><span>${esc(x.series)}${x.note ? ` · ${esc(x.note)}` : ''}</span></li>`).join('')}</ul></div>
        <div class="card"><div class="card-head"><h2>${t('histLimits')}</h2></div>
          <ul class="src-list plain">${t('histLimitList').map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
      </div>`;
    $$('th[data-sort]', el).forEach((th) => th.addEventListener('click', (e) => { if (e.target.closest('.info')) return; const k = th.dataset.sort; if (R.sort === k) R.asc = !R.asc; else { R.sort = k; R.asc = ['name', 'area', 'start'].includes(k); } route({ keepScroll: true }); }));
    const q = $('#hq', el); let tm;
    q.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(() => { R.q = q.value; route({ keepScroll: true, refocus: '#hq' }); }, 150); });
    $('#ha', el).addEventListener('change', (e) => { R.area = e.target.value; route({ keepScroll: true }); });
    $$('tr.link', el).forEach((tr) => tr.addEventListener('click', (e) => { if (!e.target.closest('a')) location.hash = tr.dataset.href; }));
    if (window.Chart) {
      const soft = (c) => (/^#[0-9a-f]{6}$/i.test(c) ? c + '59' : c);
      const pd = (k) => pYears.map((y) => { const v = prodBy.get(y)[k]; return v > 0.0005 ? v : null; });
      const pBar = (label, k, c, fc) => ({ label, data: pd(k), backgroundColor: fc ? soft(c) : c, borderColor: c, borderWidth: fc ? 1 : 0, stack: 'p', barPercentage: 1, categoryPercentage: 0.9 });
      charts.push(new Chart($('#c-hprod'), {
        type: 'bar',
        data: {
          labels: pYears,
          datasets: [
            pBar(t('histOil'), 'oil', COLORS.oil), pBar(t('histGas'), 'gas', COLORS.gas), pBar(t('histNgl'), 'ngl', COLORS.ngl),
            pBar(t('histOilFc'), 'fOil', COLORS.oil, true), pBar(t('histGasFc'), 'fGas', COLORS.gas, true), pBar(t('histNglFc'), 'fNgl', COLORS.ngl, true),
          ],
        },
        options: {
          maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
          scales: { x: { stacked: true, grid: { display: false }, ticks: yearTicks() }, y: { stacked: true, ticks: { callback: (x) => nf(x, 1) } } },
          plugins: {
            legend: { labels: { filter: (i) => i.datasetIndex < 3 }, onClick: (e, item, lg) => { const ch = lg.chart; [item.datasetIndex, item.datasetIndex + 3].forEach((k) => ch.setDatasetVisibility(k, !ch.isDatasetVisible(k))); ch.update(); } },
            tooltip: { callbacks: {
            label: (c) => (c.raw == null ? null : `${c.dataset.label}: ${nf(c.raw, 2)}`),
            footer: (items) => { const s = items.reduce((x, i) => x + (i.raw || 0), 0); return s ? `${t('histProdTotal')}: ${nf(s, 2)}` : ''; },
          } } },
        },
      }));
      const conv = (v) => toCur(v) / 1000;
      charts.push(new Chart($('#c-hist'), {
        data: {
          labels: years,
          datasets: [
            { type: 'bar', label: t('histRealised'), data: years.map((y) => conv(byYear.get(y).hist) || null), backgroundColor: COLORS.accent, borderRadius: 2, stack: 's', yAxisID: 'y' },
            { type: 'bar', label: t('histForecast'), data: years.map((y) => conv(byYear.get(y).fc) || null), backgroundColor: COLORS.accentSoft, borderColor: COLORS.accent, borderWidth: 1, borderRadius: 2, stack: 's', yAxisID: 'y' },
            { type: 'line', label: t('histBrent'), data: years.map((y) => brentReal.get(y) ?? null), borderColor: COLORS.oil, borderWidth: 2, pointRadius: 0, tension: 0.2, yAxisID: 'y1', spanGaps: false },
          ],
        },
        options: {
          maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
          scales: { x: { stacked: true, grid: { display: false }, ticks: yearTicks() }, y: { stacked: true, ticks: { callback: (x) => nf(x) } }, y1: { position: 'right', grid: { display: false }, ticks: { callback: (x) => '$' + nf(x) } } },
          plugins: { tooltip: { callbacks: { label: (c) => c.raw == null ? null : c.dataset.yAxisID === 'y1' ? `${c.dataset.label}: $${nf(c.raw, 0)}` : `${c.dataset.label}: ${nf(c.raw, 1)} ${t('bn')}` } } },
        },
      }));
    }
  }

  // ----- Wiki (petroleum economics glossary, Investopedia-style) -----
  const WIKI = () => window.FV_WIKI || [];
  const wikiCat = (k) => (window.FV_WIKI_CATS[k] || {})[state.lang] || k;
  const wikiTitle = (e) => e.title[state.lang] || e.title.nb;
  const bySlug = (s) => WIKI().find((e) => e.slug === s);
  // English rendering of formulas written with Norwegian words (longest phrases first) + decimal point
  const EN_FORMULA = [
    ['avregnes mot endelig skatt året etter', 'settled against final tax the year after'], ['Anslått skatt for inntektsåret', 'Estimated tax for the income year'],
    ['Skattepliktig inntekt (olje)', 'Taxable income (oil)'], ['Særskattegrunnlag', 'Special tax base'], ['Fremført verdi', 'Carried-forward value'],
    ['Utbetaling', 'Payout'], ['Underskudd', 'Loss'], ['Skatteverdi', 'Tax value'], ['Normpris', 'Norm price'], ['Solgt volum', 'Volume sold'],
    ['Før 2022', 'Before 2022'], ['Fra 2022', 'From 2022'], ['fremført', 'carried forward'], ['(år 0)', '(year 0)'], ['Termin', 'Instalment'],
    ['Skatt + avgifter + statens kontantstrøm', 'Tax + fees + state cash flow'], ['Faste kostnader + variable kostnader', 'Fixed costs + variable costs'],
    ['netto kontantstrøm siden virkningsdato', 'net cash flow since effective date'], ['Lete- og utbyggingskostnader', 'Exploration and development costs'],
    ['Betaling ved gjennomføring', 'Payment at closing'], ['Produksjon (fat o.e./d)', 'Production (boe/d)'], ['Tilstedeværende volum', 'Volume in place'],
    ['Gjenværende reserver', 'Remaining reserves'], ['Nåverdi etter skatt', 'After-tax present value'], ['Overskudd før skatt', 'Pre-tax profit'],
    ['EV per flytende fat', 'EV per flowing barrel'], ['Risikojustert verdi', 'Risked value'], ['Synergi etter skatt', 'After-tax synergy'],
    ['Synergi før skatt', 'Pre-tax synergy'], ['Verdi etter skatt', 'After-tax value'], ['Utvinnbart volum', 'Recoverable volume'], ['Årlig produksjon', 'Annual production'],
    ['kvalitetsjustering', 'quality adjustment'], ['andre justeringer', 'other adjustments'], ['bankens prisbane', 'bank price deck'], ['Reservetilvekst', 'Reserve additions'],
    ['Utvinningsgrad', 'Recovery factor'], ['Statens andel', 'Government take'], ['Selskapsskatt', 'Corporate tax'], ['Letekostnader', 'Exploration costs'],
    ['Investeringer', 'Investments'], ['Netto gevinst', 'Net gain'], ['Verdi mottatt', 'Value received'], ['Verdi avgitt', 'Value given'], ['2P-reserver', '2P reserves'],
    ['Capex per fat', 'Capex per barrel'], ['Opex per fat', 'Opex per barrel'], ['Markedspris', 'Market price'], ['prosessering', 'processing'], ['belåningsgrad', 'advance rate'],
    ['Lånegrense', 'Borrowing base'], ['Produksjon', 'Production'], ['Inntekter', 'Revenue'], ['utbygging', 'development'], ['Platåår', 'Plateau years'], ['Reserver', 'Reserves'],
    ['Refusjon', 'Refund'], ['Helning', 'Slope'], ['Kostnad', 'Cost'], ['kontanter', 'cash'], ['Skatt', 'Tax'], ['Avskr.', 'Depr.'], ['Inv.', 'Capex'], ['Pris', 'Price'],
    ['mrd. Sm³ gass', 'bn Sm³ gas'], ['mill. fat o.e.', 'MMboe'], ['fat o.e.', 'boe'], ['USD/fat', 'USD/bbl'],
  ];
  function wikiExpr(expr) {
    if (state.lang !== 'en') return expr;
    let s = expr;
    for (const [nb, en] of EN_FORMULA) s = s.split(nb).join(en);
    return s.replace(/(\d),(\d)/g, '$1.$2');
  }
  const wikiLinks = (html) => html.replace(/\[\[([a-z0-9-]+)(?:\|([^\]]+))?\]\]/g, (m, s, text) => {
    const e = bySlug(s);
    return e ? `<a href="#/wiki/${s}">${text || esc(wikiTitle(e))}</a>` : (text || s);
  });
  const sortTitle = (e) => wikiTitle(e).replace(/^[«"(]/, '');

  function viewWiki(el, slug) {
    if (slug) return viewWikiArticle(el, slug);
    const W = state.wiki || (state.wiki = { q: '', cat: '' });
    const fold = (s) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');
    const q = fold(W.q.trim());
    const hits = WIKI().filter((e) => (!W.cat || e.cat === W.cat) &&
      (!q || fold([wikiTitle(e), e.short[state.lang], ...(e.keys[state.lang] || [])].join(' ')).includes(q)))
      .sort((a, b) => sortTitle(a).localeCompare(sortTitle(b), state.lang === 'nb' ? 'nb' : 'en'));
    const groups = new Map();
    for (const e of hits) { const L = sortTitle(e)[0].toUpperCase(); if (!groups.has(L)) groups.set(L, []); groups.get(L).push(e); }
    const featured = WIKI().filter((e) => e.featured);
    el.innerHTML = `
      <section class="wiki-hero">
        <div class="eyebrow">Feltverdi Wiki</div>
        <h1>${t('wikiTitle')}</h1>
        <p class="hero-sub">${t('wikiIntro', WIKI().length)}</p>
        <div class="picker wiki-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
          <input type="search" id="wq" placeholder="${t('wikiSearch')}" value="${esc(W.q)}" aria-label="${t('wikiSearch')}"></div>
        <div class="wiki-cats" role="group" aria-label="${t('wikiCategories')}">
          <button type="button" data-cat="" class="${!W.cat ? 'on' : ''}">${t('wikiAll')}</button>
          ${Object.keys(window.FV_WIKI_CATS).map((k) => `<button type="button" data-cat="${k}" class="${W.cat === k ? 'on' : ''}">${esc(wikiCat(k))}</button>`).join('')}
        </div>
      </section>
      ${!q && !W.cat ? `<section class="section-gap"><h2 class="wiki-h2">${t('wikiFeatured')}</h2>
        <div class="wiki-feature-grid">${featured.map((e) => `<a class="wiki-feature" href="#/wiki/${e.slug}"><span class="wiki-cat-label">${esc(wikiCat(e.cat))}</span><strong>${esc(wikiTitle(e))}</strong><span>${esc(e.short[state.lang])}</span></a>`).join('')}</div></section>` : ''}
      <section class="section-gap">
        <div class="az" aria-label="A–Å">${[...groups.keys()].map((L) => `<button type="button" data-letter="${L}">${L}</button>`).join('')}</div>
        ${hits.length ? [...groups.entries()].map(([L, list]) => `
          <div class="az-group" id="az-${L}"><div class="az-letter">${L}</div>
            <ul class="wiki-list">${list.map((e) => `<li><a href="#/wiki/${e.slug}">${esc(wikiTitle(e))}</a><span class="wiki-cat-label">${esc(wikiCat(e.cat))}</span><p>${esc(e.short[state.lang])}</p></li>`).join('')}</ul>
          </div>`).join('') : `<div class="empty">${t('wikiNoHits')}</div>`}
      </section>`;
    const input = $('#wq', el); let tm;
    input.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(() => { W.q = input.value; route({ keepScroll: true, refocus: '#wq' }); }, 120); });
    $$('[data-cat]', el).forEach((b) => b.addEventListener('click', () => { W.cat = b.dataset.cat; route({ keepScroll: true }); }));
    $$('[data-letter]', el).forEach((b) => b.addEventListener('click', () => { const g = $('#az-' + CSS.escape(b.dataset.letter), el); if (g) window.scrollTo({ top: g.getBoundingClientRect().top + window.scrollY - 120, behavior: 'smooth' }); }));
  }

  function viewWikiArticle(el, slug) {
    const e = bySlug(slug);
    if (!e) return viewNotFound(el);
    const L = state.lang, title = wikiTitle(e);
    const sorted = [...WIKI()].sort((a, b) => sortTitle(a).localeCompare(sortTitle(b), L === 'nb' ? 'nb' : 'en'));
    const i = sorted.indexOf(e), prev = sorted[i - 1], next = sorted[i + 1];
    const sameCat = WIKI().filter((x) => x.cat === e.cat && x !== e);
    const sections = [['what', t('wikiWhat', title)], ['keys', t('wikiKeys')], ['understand', t('wikiUnderstand', title)]]
      .concat(e.formula ? [['formula', t('wikiFormula')]] : []).concat(e.example ? [['example', t('wikiExample')]] : []).concat(e.related && e.related.length ? [['related', t('wikiRelated')]] : []);
    el.innerHTML = `
      <nav class="crumbs" aria-label="Brødsmuler"><a href="#/wiki">Wiki</a><span>›</span><button type="button" class="crumb-cat" data-cat="${e.cat}">${esc(wikiCat(e.cat))}</button><span>›</span><span aria-current="page">${esc(title)}</span></nav>
      <div class="wiki-layout">
        <article class="wiki-article">
          <h1>${esc(title)}</h1>
          <p class="wiki-meta">Feltverdi Wiki · ${esc(wikiCat(e.cat))}</p>
          <section id="sec-what"><h2>${t('wikiWhat', esc(title))}</h2><p class="wiki-lead">${esc(e.short[L])}</p></section>
          <aside id="sec-keys" class="wiki-keys"><h2>${t('wikiKeys')}</h2><ul>${e.keys[L].map((k) => `<li>${esc(k)}</li>`).join('')}</ul></aside>
          <section id="sec-understand"><h2>${t('wikiUnderstand', esc(title))}</h2>${wikiLinks(e.body[L])}</section>
          ${e.formula ? `<section id="sec-formula"><h2>${t('wikiFormula')}</h2>
            <div class="formula" role="math" aria-label="${esc(title)}">${wikiExpr(e.formula.expr)}</div>
            ${e.formula.vars && e.formula.vars.length ? `<p class="formula-where">${t('wikiWhere')}</p><dl class="formula-vars">${e.formula.vars.map(([sym, nb, en]) => `<dt>${wikiExpr(sym)}</dt><dd>${esc(L === 'nb' ? nb : en)}</dd>`).join('')}</dl>` : ''}</section>` : ''}
          ${e.example ? `<section id="sec-example"><h2>${t('wikiExample')}</h2><div class="wiki-example">${wikiLinks(e.example[L])}</div></section>` : ''}
          ${e.feltverdi ? `<p class="wiki-use"><a href="${e.feltverdi}">${t('wikiUse')}</a></p>` : ''}
          ${e.related && e.related.length ? `<section id="sec-related"><h2>${t('wikiRelated')}</h2><div class="wiki-related">${e.related.map(bySlug).filter(Boolean).map((r) => `<a href="#/wiki/${r.slug}"><strong>${esc(wikiTitle(r))}</strong><span>${esc(r.short[L])}</span></a>`).join('')}</div></section>` : ''}
          <nav class="wiki-pager">${prev ? `<a href="#/wiki/${prev.slug}"><span>← ${t('wikiPrev')}</span><strong>${esc(wikiTitle(prev))}</strong></a>` : '<span></span>'}${next ? `<a class="nx" href="#/wiki/${next.slug}"><span>${t('wikiNext')} →</span><strong>${esc(wikiTitle(next))}</strong></a>` : ''}</nav>
        </article>
        <aside class="wiki-side">
          <div class="wiki-toc"><h3>${t('wikiContents')}</h3><ol>${sections.map(([id, label]) => `<li><button type="button" data-sec="${id}">${esc(label)}</button></li>`).join('')}</ol></div>
          <div class="wiki-toc"><h3>${t('wikiMoreIn', esc(wikiCat(e.cat)))}</h3><ul>${sameCat.map((x) => `<li><a href="#/wiki/${x.slug}">${esc(wikiTitle(x))}</a></li>`).join('')}</ul></div>
        </aside>
      </div>`;
    $$('[data-sec]', el).forEach((b) => b.addEventListener('click', () => { const s = $('#sec-' + b.dataset.sec, el); if (s) window.scrollTo({ top: s.getBoundingClientRect().top + window.scrollY - 120, behavior: 'smooth' }); }));
    const cc = $('.crumb-cat', el); if (cc) cc.addEventListener('click', () => { (state.wiki || (state.wiki = { q: '', cat: '' })).cat = cc.dataset.cat; state.wiki.q = ''; location.hash = '#/wiki'; });
  }

  // ----- Deals: ticker + list of NCS transactions -----
  const DEAL_TYPES = ['merger', 'corporate', 'asset', 'swap'];
  // Headline with the price where one is stated: "X buys Y for 4.43 billion USD"
  function dealAmount(v) {
    if (v >= 1000) { const b = v / 1000; const dec = Math.abs(b * 10 - Math.round(b * 10)) < 1e-9 ? (Number.isInteger(b) ? 0 : 1) : 2; return t('amtBn', nf(b, dec)); }
    return t('amtMn', nf(v, Number.isInteger(v) ? 0 : 1));
  }
  function dealHeadline(d) {
    const title = d.title[state.lang];
    if (d.valueUsdM == null) return title;
    const a = dealAmount(d.valueUsdM);
    const kind = d.type === 'swap' ? 'swap' : d.type === 'merger' ? 'merger' : /up to/i.test(d.valueNote.en || '') ? 'upto' : 'for';
    return t('dealHead_' + kind, title, a);
  }
  function dealDate(d) {
    const dt = new Date(d.date + 'T12:00:00');
    const opts = d.datePrecision === 'month' ? { month: 'long', year: 'numeric' } : { day: 'numeric', month: 'short', year: 'numeric' };
    return new Intl.DateTimeFormat(locale(), opts).format(dt);
  }
  // Deal values are shown in nominal USD as reported at announcement
  function renderTicker() {
    const box = $('#ticker');
    if (!box || !state.deals) return;
    const latest = state.deals.deals.slice(0, 5);
    const item = (d) => `<a href="#/deal/${d.id}" class="tick-item"><span class="tick-date">${esc(dealDate(d))}</span><span class="tick-type t-${d.type}">${esc(t('dealType_' + d.type))}</span><span class="tick-title">${esc(d.title[state.lang])}</span>${d.valueUsdM != null ? `<span class="tick-val">USD ${d.valueUsdM >= 1000 ? nf(d.valueUsdM / 1000, 2) + ' ' + t('bn') : nf(d.valueUsdM, Number.isInteger(d.valueUsdM) ? 0 : 1) + ' ' + t('mn')}</span>` : ''}</a>`;
    const items = latest.map(item).join('<span class="tick-sep" aria-hidden="true">•</span>');
    box.innerHTML = `<div class="wrap ticker-inner"><a class="tick-label" href="#/deals">${t('tickerLabel')}</a>
      <div class="tick-viewport"><div class="tick-track"><div class="tick-set">${items}</div><div class="tick-set" aria-hidden="true">${items.replace(/href=/g, 'tabindex="-1" href=')}</div></div></div></div>`;
    box.hidden = false;
  }

  // Assessment block for one deal: verdict, confidence, key metrics (Sodir-based) and written rationale
  function dealAssessment(d, m) {
    const a = d.assessment;
    if (!a) return '';
    const base = state.dealMetrics ? state.dealMetrics.baseYear : 2026;
    const usd = (v) => (v >= 1000 ? `${nf(v / 1000, 2)} ${t('bn')}` : `${nf(v, 0)} ${t('mn')}`);
    const cells = [];
    if (m && m.swap) {
      // Swaps have no single package: show what each party gives (model value in hindsight, plus any cash)
      for (const l of m.legs || []) cells.push([t('dmSwapGives', l.from), `USD ${usd(l.hindsightValue)}${l.cash ? ` + USD ${usd(l.cash)} ${t('dmCash')}` : ''}`, t('dmT_swapGives')]);
      if (m.ratio) cells.push([t('dmSwapRatio', m.buyer), `${nf(m.ratio, 2)}×`, t('dmT_swapRatio')]);
    } else if (m) {
      cells.push([t('dmProd'), `${nf(m.prodKboed, 1)} ${t('kboed')}`]);
      // [label, value, explanation]
      cells.push([t('dmRem'), `${nf(m.remMmboe, 0)} ${t('mmboe')}`]);
      if (m.perFlowing) cells.push([t('dmFlowing'), `USD ${nf(m.perFlowing, 0)}`, t('dmT_flowing')]);
      if (m.perBoe) cells.push([t('dmPerBoe'), `USD ${nf(m.perBoe, 1)} <span class="muted">(${nf(m.perBoePctBrent, 0)} % ${t('dmOfBrent')})</span>`, t('dmT_perBoe')]);
      cells.push([t('dmHindsight', base), `USD ${usd(m.hindsightValue)}`, t('dmT_hindsight')]);
      if (m.findsValueUsdM > 0) cells.push([t('dmFinds'), `USD ${usd(m.findsValueUsdM)} <span class="muted">(${t('dmFindsN', m.finds.filter((x) => !x.undeveloped).length)})</span>`, t('dmT_finds')]);
      if (m.ratio && !m.partial) cells.push([t('dmRatio'), `${nf(m.ratio, 2)}× <span class="muted">(${nf(m.relative, 2)}× ${m.shareDeal ? t('dmOwnCcy') : t('dmMedian')})</span>`, m.shareDeal ? t('dmT_ownCcy') : t('dmT_ratio')]);
      if (m.reserveGrowth && m.year < state.data.lastFullYear) cells.push([t('dmGrowth'), `${nf(m.reserveGrowth, 2)}×`, t('dmT_growth')]);
    }
    return `<div class="deal-assess v-${a.verdict}">
      <div class="da-head"><span class="verdict v-${a.verdict}">${esc(t('verdict_' + a.verdict))}</span></div>
      ${m && m.relative && !m.partial ? `<p class="da-plain">${esc(Math.abs(m.relative - 1) < 0.05 ? t('dealsPlainNear') : t(m.relative > 1 ? 'dealsPlainAbove' : 'dealsPlainBelow', pct(Math.abs(m.relative - 1) * 100, 0)))}</p>` : ''}
      <details class="da-more"><summary>${t('dealsReadMore')}</summary>
      ${cells.length ? `<dl class="da-metrics">${cells.map(([k, v, tip]) => `<div><dt>${esc(k)}${tip ? tipBtn(tip) : ''}</dt><dd>${v}</dd></div>`).join('')}</dl>` : ''}
      <p>${esc(a.text[state.lang])}</p>
      ${m && m.items && m.items.length ? `<p class="da-stakes muted">${t('dmStakes')}: ${m.items.slice(0, 8).map((i) => `<a href="#/felt/${i.slug}">${esc(i.field)}</a> ${nf(i.share, i.share % 1 ? 2 : 0)} %`).join(' · ')}${m.items.length > 8 ? ' …' : ''}</p>` : ''}
      ${(() => { const fz = m ? (m.finds || (m.legs || []).flatMap((l) => l.finds || [])).filter((x) => !x.undeveloped) : []; return fz.length ? `<p class="da-stakes muted">${t('dmFindStakes')}: ${fz.slice(0, 8).map((x) => `<a href="#/funn/${esc(x.id)}">${esc(x.name)}</a> ${nf(x.share, x.share % 1 ? 1 : 0)} %`).join(' · ')}${fz.length > 8 ? ' …' : ''}</p>` : ''; })()}
      </details>
    </div>`;
  }

  function viewDeals(el, focusId) {
    if (!state.deals) { el.innerHTML = `<div class="empty">${t('loadError')}</div>`; return; }
    const D = state.dealsUi || (state.dealsUi = { q: '', type: '', status: '', verdict: '' });
    const all = state.deals.deals;
    const DM = (state.dealMetrics && state.dealMetrics.metrics) || {};
    const fold = (s) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');
    const q = fold(D.q.trim());
    const list = all.filter((d) => (!D.type || d.type === D.type) && (!D.status || d.status === D.status) && (!D.verdict || (d.assessment && d.assessment.verdict === D.verdict)) &&
      (!q || fold([d.title[state.lang], d.summary[state.lang], ...d.parties, ...d.fields].join(' ')).includes(q)));
    const disclosed = all.filter((d) => d.valueUsdM != null);
    const largest = [...disclosed].sort((a, b) => b.valueUsdM - a.valueUsdM)[0];
    const years = [...new Set(all.map((d) => +d.date.slice(0, 4)))].sort((a, b) => a - b);
    const byYear = new Map(years.map((y) => [y, { n: 0, v: 0 }]));
    for (const d of all) { const o = byYear.get(+d.date.slice(0, 4)); o.n++; o.v += d.valueUsdM || 0; }
    const groups = new Map();
    for (const d of list) { const y = d.date.slice(0, 4); if (!groups.has(y)) groups.set(y, []); groups.get(y).push(d); }
    const fieldLink = (n) => { const s = slugify(n); return fieldBySlug(s) ? `<a class="tag" href="#/felt/${s}">${esc(n)}</a>` : `<span class="tag">${esc(n)}</span>`; };
    el.innerHTML = `
      <section class="hero hero-grid">
        <div>
          <div class="eyebrow">${t('dealsEyebrow')}</div>
          <h1>Deals</h1>
          <p class="hero-sub">${t('dealsIntroPlain', all.length, years[0], years[years.length - 1])}</p>
        </div>
      </section>
      <div class="kpis">
        <div class="kpi hl"><div class="l">${t('dealsKpiCount')}</div><div class="v">${all.length}</div><div class="s">${years[0]}–${years[years.length - 1]}</div></div>
        <div class="kpi"><div class="l">${t('dealsKpiValue')}</div><div class="v">USD ${nf(disclosed.reduce((s, d) => s + d.valueUsdM, 0) / 1000, 1)} ${t('bn')}</div><div class="s">${t('dealsKpiValueSub', disclosed.length)}</div></div>
        <div class="kpi"><div class="l">${t('dealsKpiLargest')}</div><div class="v">USD ${nf(largest.valueUsdM / 1000, 1)} ${t('bn')}</div><div class="s">${esc(largest.parties.join(' / '))}</div></div>
        <div class="kpi"><div class="l">${t('dealsKpiPending')}</div><div class="v">${all.filter((d) => d.status === 'pending').length}</div><div class="s">${t('dealsKpiPendingSub')}</div></div>
      </div>
      <div class="grid g-2 section-gap">
        <div class="card">
          <div class="card-head"><h2>${t('dealsChart')}</h2><span class="muted">${t('dealsChartSub')}</span></div>
          <div class="chart-box" style="height:260px"><canvas id="c-deals"></canvas></div>
        </div>
        <div class="card deal-method">
          <div class="card-head"><h2>${t('dealsMethodTitle')}</h2></div>
          ${t('dealsMethodPlain', state.dealMetrics ? nf(state.dealMetrics.baseline, 2) : '–', state.dealMetrics ? state.dealMetrics.n : 0)}
          <div class="verdict-legend">${['cheap', 'fair', 'full', 'expensive'].map((v) => `<span class="verdict v-${v}">${t('verdict_' + v)}</span><span class="muted">${t('verdictPlain_' + v)}</span>`).join('')}</div>
          <details class="dd-caveats"><summary>${t('dealsMethodMore')}</summary>${t('dealsMethod', state.dealMetrics ? nf(state.dealMetrics.baseline, 2) : '–', state.dealMetrics ? state.dealMetrics.n : 0, pct((state.dealMetrics ? state.dealMetrics.discount : 0.08) * 100, 0))}</details>
        </div>
      </div>
      <div class="card section-gap">
        <div class="filters">
          <input type="search" id="dq" placeholder="${t('dealsSearch')}" value="${esc(D.q)}" aria-label="${t('dealsSearch')}">
          <div class="wiki-cats deal-types" role="group" aria-label="${t('dealsTypeLabel')}">
            <button type="button" data-dtype="" class="${!D.type ? 'on' : ''}">${t('wikiAll')}</button>
            ${DEAL_TYPES.map((k) => `<button type="button" data-dtype="${k}" class="${D.type === k ? 'on' : ''}">${t('dealType_' + k)}</button>`).join('')}
          </div>
          <select id="dst" aria-label="Status"><option value="">${t('dealsAllStatus')}</option><option value="completed"${D.status === 'completed' ? ' selected' : ''}>${t('dealStatus_completed')}</option><option value="pending"${D.status === 'pending' ? ' selected' : ''}>${t('dealStatus_pending')}</option></select>
          <select id="dvd" aria-label="${t('dealsVerdictLabel')}"><option value="">${t('dealsAllVerdicts')}</option>${['cheap', 'fair', 'full', 'expensive', 'early', 'na'].map((v) => `<option value="${v}"${D.verdict === v ? ' selected' : ''}>${t('verdict_' + v)}</option>`).join('')}</select>
          <span class="muted" style="align-self:center;margin-left:auto">${list.length} / ${all.length}</span>
        </div>
        ${list.length ? [...groups.entries()].map(([y, ds]) => `
          <div class="deal-year"><div class="az-letter">${y}</div><div class="deal-list">
          ${ds.map((d) => `<article class="deal ${d.id === focusId ? 'focus' : ''}" id="deal-${d.id}">
            <div class="deal-top"><span class="deal-date">${esc(dealDate(d))}</span><span class="tick-type t-${d.type}">${esc(t('dealType_' + d.type))}</span><span class="tag ${d.status === 'completed' ? 'prod' : 'appr'}">${esc(t('dealStatus_' + d.status))}${d.completed && d.status === 'completed' ? ` ${esc(new Intl.DateTimeFormat(locale(), { month: 'short', year: 'numeric' }).format(new Date(d.completed + 'T12:00:00')))}` : ''}</span></div>
            <h3><a class="deal-title" href="#/deal/${d.id}">${esc(dealHeadline(d))}</a></h3>
            <p>${esc(d.summary[state.lang])}</p>
            <div class="deal-meta">
              <div><span class="l">${t('dealsParties')}</span>${d.parties.map((p) => `<span class="tag">${esc(p)}</span>`).join('')}</div>
              ${d.fields.length ? `<div><span class="l">${t('dealsFields')}</span>${d.fields.map(fieldLink).join('')}</div>` : ''}
            </div>
            ${dealAssessment(d, DM[d.id])}
            <div class="deal-foot"><div><span class="deal-val">${d.valueUsdM == null ? t('dealsNoValue') : `USD ${d.valueUsdM >= 1000 ? nf(d.valueUsdM / 1000, 2) + ' ' + t('bn') : nf(d.valueUsdM, Number.isInteger(d.valueUsdM) ? 0 : 1) + ' ' + t('mn')}`}</span> <span class="muted">${esc(d.valueNote[state.lang])}</span>${d.priceAdjusted ? `<span class="muted"> · ${t('dealsAdjPrice', usdStated(d.priceAdjusted.valueUsdM))}</span>` : ''}</div>
              <span class="deal-links"><a href="${esc(d.source)}" target="_blank" rel="noopener">${t('dealsSource')}</a></span></div>
          </article>`).join('')}
          </div></div>`).join('') : `<div class="empty">${t('dealsNoHits')}</div>`}
        <p class="muted" style="font-size:13px;margin:18px 2px 0">${t('dealsNote', state.deals.updated)}</p>
      </div>`;
    const input = $('#dq', el); let tm;
    input.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(() => { D.q = input.value; route({ keepScroll: true, refocus: '#dq' }); }, 150); });
    $$('[data-dtype]', el).forEach((b) => b.addEventListener('click', () => { D.type = b.dataset.dtype; route({ keepScroll: true }); }));
    $('#dst', el).addEventListener('change', (e) => { D.status = e.target.value; route({ keepScroll: true }); });
    $('#dvd', el).addEventListener('change', (e) => { D.verdict = e.target.value; route({ keepScroll: true }); });
    if (window.Chart) {
      charts.push(new Chart($('#c-deals'), {
        data: { labels: years, datasets: [
          { type: 'bar', label: t('dealsChartValue'), data: years.map((y) => byYear.get(y).v / 1000), backgroundColor: COLORS.accent, borderRadius: 3, yAxisID: 'y' },
          { type: 'line', label: t('dealsChartCount'), data: years.map((y) => byYear.get(y).n), borderColor: COLORS.oil, backgroundColor: COLORS.oil, borderWidth: 2, pointRadius: 3, tension: 0.2, yAxisID: 'y1' },
        ] },
        options: { maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
          scales: { x: { grid: { display: false } }, y: { beginAtZero: true, title: { display: true, text: `USD ${t('bn')}` }, ticks: { callback: (x) => nf(x) } }, y1: { position: 'right', beginAtZero: true, grid: { display: false }, ticks: { precision: 0 }, title: { display: true, text: t('dealsChartCount') } } },
          plugins: { tooltip: { callbacks: { label: (c) => c.dataset.yAxisID === 'y' ? `${c.dataset.label}: USD ${nf(c.raw, 1)} ${t('bn')}` : `${c.dataset.label}: ${c.raw}` } } } },
      }));
    }
    if (focusId) {
      const card = $('#deal-' + CSS.escape(focusId), el);
      if (card) { const dm = $('.da-more', card); if (dm) dm.open = true; }
      if (card) setTimeout(() => window.scrollTo({ top: card.getBoundingClientRect().top + window.scrollY - 140, behavior: 'smooth' }), 50);
    }
  }

  // ---------- deal analysis page (#/deal/<id>) ----------
  // Values every stake that changed hands from the deal year: actual years (Sodir volumes and investments, historical prices)
  // plus the Feltverdi forecast. Real USD of the CPI base year, discounted to the deal year. Everything follows the assumptions bar.
  const DD_DECKS = { low: { brent: 55, gasEur: 25 }, high: { brent: 90, gasEur: 45 } };
  const DD_RATES = [0.06, 0.08, 0.10, 0.12];
  function ddCpiF(year) { const c = new Map(state.hist.cpi); return c.get(state.hist.cpiBaseYear) / (c.get(year) || c.get(state.hist.cpiBaseYear)); }
  // Flat deck at the deal year's actual prices (real terms), used as "what the stakes looked worth at the time"
  function ddDeckThen(year) {
    const pr = state.hist.prices.find((p) => p[0] === year) || state.hist.prices.find((p) => p[0] === year - 1);
    if (!pr || year > state.data.lastFullYear) return null;
    const rf = ddCpiF(pr[0]), b = pr[1] * rf, g = pr[2] * rf;
    return { brent: b, gasEur: g * V.MMBTU_PER_BOE_GAS / (V.MWH_PER_BOE_GAS * V.DEFAULTS.eurusd), flat: { b, g } };
  }
  // Aggregated yearly cash flow for a package of stakes [{slug, share}] from `year`
  function ddPackage(items, year, deck, extraOv) {
    const a = { ...state.a, ...(deck ? { brent: deck.brent, gasEur: deck.gasEur, gasDecline: false } : {}) }; // fixed price decks are flat
    const byYear = new Map(), per = [];
    for (const it of items) {
      const f = fieldBySlug(it.slug); if (!f) continue;
      const ov = { ...(state.overrides[f.slug] || {}), ...((items.baseOv || {})[f.slug] || {}), ...((extraOv || {})[f.slug] || {}), tiebacks: V.tiebacksOf(f, state.data.fields) };
      const rows = V.stakeCashflow(f, state.hist, a, state.data.lastFullYear, ov, year, deck && deck.flat ? { flat: deck.flat } : {});
      const s = it.share / 100;
      per.push({ it, f, s, rows });
      const lastQ = Math.max(-Infinity, ...rows.filter((x) => x.q > 0).map((x) => x.year)); // after this: decommissioning
      for (const r of rows) {
        const o = byYear.get(r.year) || { year: r.year, hist: r.hist, q: 0, rev: 0, opex: 0, capex: 0, tax: 0, fcf: 0, taxInh: 0 };
        for (const k of ['q', 'rev', 'opex', 'capex', 'tax', 'fcf', 'taxInh']) o[k] += (r[k] || 0) * s;
        if (r.year > lastQ && !(r.q > 0) && r.capex > 0) { o.capex -= r.capex * s; o.decom = (o.decom || 0) + r.capex * s; }
        byYear.set(r.year, o);
      }
    }
    // Discovery stakes in the package (Nye funn): the discovery model's cash flows, from today's start, at the same
    // assumptions. A discovery that does not pay (NPV ≤ 0) would not be developed and adds nothing.
    const perFind = [];
    for (const x of items.finds || []) {
      // (estimated discoveries outside the Nye funn list come with the deal's metrics: items.estDisc)
      const dd = (items.estDisc || []).find((q) => q.id === x.id) || ((state.finds && state.finds.discoveries) || []).find((q) => q.id === x.id); if (!dd) continue;
      const v = V.valueDiscovery(dd, a, state.data.lastFullYear, findOv(dd.id));
      const s = x.share / 100; const rows = v && v.npv > 0 ? v.years.filter((r) => r.year >= year) : [];
      perFind.push({ x, d: dd, s, rows });
      for (const r of rows) {
        const o = byYear.get(r.year) || { year: r.year, hist: r.year <= state.data.lastFullYear, q: 0, rev: 0, opex: 0, capex: 0, tax: 0, fcf: 0, taxInh: 0 };
        for (const k of ['q', 'rev', 'opex', 'capex', 'tax', 'fcf']) o[k] += (r[k] || 0) * s;
        if (r.decom) o.decom = (o.decom || 0) + r.decom * s; // decommissioning, shown in the hover text on negative bars
        byYear.set(r.year, o);
      }
    }
    // Risked exploration and other estimated values (USD m at the deal year, standard assumptions): booked at the deal year
    if (items.extra) {
      const o = byYear.get(year) || { year, hist: year <= state.data.lastFullYear, q: 0, rev: 0, opex: 0, capex: 0, tax: 0, fcf: 0, taxInh: 0 };
      o.fcf += items.extra * Math.pow(1 + state.a.discount, 0.5); o.extra = items.extra; byYear.set(year, o);
    }
    if (items.taxPos > 0) {
      const o = byYear.get(year) || { year, hist: year <= state.data.lastFullYear, q: 0, rev: 0, opex: 0, capex: 0, tax: 0, fcf: 0, taxInh: 0 };
      o.tax -= items.taxPos; o.fcf += items.taxPos; o.taxPos = items.taxPos; byYear.set(year, o);
    }
    // Buyer's synergies (after tax, real USD m per year – announced low end or the standard rule, see evaluate-deals.js)
    for (const [y, v] of items.syn || []) {
      const o = byYear.get(y) || { year: y, hist: y <= state.data.lastFullYear, q: 0, rev: 0, opex: 0, capex: 0, tax: 0, fcf: 0, taxInh: 0 };
      o.fcf += v; o.syn = (o.syn || 0) + v; byYear.set(y, o);
    }
    return { rows: [...byYear.values()].sort((x, y) => x.year - y.year), per, perFind };
  }
  // Stakes of a deal plus the company tax positions bought with it (real USD at the deal year) and its discovery stakes
  const ddItems = (m, year) => Object.assign([...m.items], { taxPos: (m.taxPositionUsdM || 0) > 0 ? m.taxPositionUsdM : 0, syn: m.synergy ? m.synergy.rows : [], finds: m.finds || [], estDisc: m.estDisc || [], extra: (m.prospectsValueUsdM || 0) + (m.otherValueUsdM || 0) });
  // Risked exploration prospects in a package: chance of success, mean size, value if found and risked value
  function ddProspectTable(list) {
    if (!list || !list.length) return '';
    return `<h3 class="dd-find-h">${t('ddProsp')}</h3><p class="muted dd-small">${t('ddProspSub')}</p>
      <div class="tbl-wrap"><table class="dd-find-tbl"><thead><tr><th>${t('ddProspName')}</th><th class="r">${t('ddProspPg')}</th><th class="r">${t('ddProspSize')}</th><th class="r">${t('ddProspIf')}</th><th class="r">${t('ddProspValue')}</th></tr></thead><tbody>
      ${list.map((p) => `<tr><td>${esc(p.name)}${p.note ? `<span class="muted small find-well">${esc(p.note)}</span>` : ''}</td><td class="r">${pct(p.pg * 100, 0)}</td><td class="r">${nf(p.meanMmboe, 0)}</td><td class="r">${money(p.ifFoundUsdM)}</td><td class="r"><strong>${money(p.valueUsdM)}</strong></td></tr>`).join('')}
      </tbody></table></div>`;
  }
  // How the price was set when it is not a disclosed figure (global deals: Norway's share; undisclosed: a press estimate)
  const ddPriceNote = (m) => (m.priceBasis === 'allocation' && m.alloc ? `<p class="muted dd-small dd-pnote">${t('ddAllocNote', usdStated(m.alloc.totalUsdM), pct(m.alloc.share * 100, 0), usdStated(m.priceUsdM))}</p>`
    : m.priceNote ? `<p class="muted dd-small dd-pnote">${t('ddEstNote', usdStated(m.priceUsdM))} (${esc(m.priceNote)})</p>` : '');
  // Discoveries in a package: share, net resources and value at the deal year (at the page's discount rate)
  function ddFindTable(perFind, year, r) {
    if (!perFind || !perFind.length) return '';
    const rows = perFind.map((p) => ({ p, v: p.rows.reduce((s, x) => s + V.pvCash(x.fcf * p.s, (x.tax || 0) * p.s, x.year - year + 0.5, r), 0) })).sort((a, b) => b.v - a.v);
    const tot = rows.reduce((s, x) => s + x.v, 0);
    return `<h3 class="dd-find-h">${t('ddFinds')}</h3><p class="muted dd-small">${t('ddFindsSub')}</p>
      <div class="tbl-wrap"><table class="dd-find-tbl"><thead><tr><th>${t('colFind')}</th><th class="r">${t('share')}</th><th class="r">${t('ddFindRes')}</th><th class="r">${t('ddFindValue', year)}</th></tr></thead><tbody>
      ${rows.map(({ p, v }) => `<tr${p.d.estimated ? '' : ` class="link" data-href="#/funn/${esc(p.d.id)}"`}><td>${p.d.estimated ? esc(p.d.name) + ` <span class="tag">${t('ddFindEst')}</span>` : `<a href="#/funn/${esc(p.d.id)}">${esc(p.d.name)}</a>`}${p.rows.length ? '' : ` <span class="tag">${t('ddFindNoDev')}</span>`}</td><td class="r">${pct(p.x.share, p.x.share % 1 ? 1 : 0)}</td><td class="r">${nf(p.d.mmboe * p.s, p.d.mmboe * p.s < 10 ? 1 : 0)}</td><td class="r">${money(v)}</td></tr>`).join('')}
      <tr class="tot"><td><strong>${t('ddFindTotal')}</strong></td><td></td><td class="r">${nf(rows.reduce((s, x) => s + x.p.d.mmboe * x.p.s, 0), 0)}</td><td class="r"><strong>${money(tot)}</strong></td></tr>
      </tbody></table></div>`;
  }
  const ddSynPv = (rows, year, r) => rows.reduce((s, x) => s + (x.syn || 0) * Math.pow(1 + r, -(x.year - year + 0.5)), 0);
  // Synergies card: what is assumed, how, and the source
  function ddSynCard(d, m, synPv, V0) {
    const s = d.synergies, rule = !s;
    const counts = { operator: 0, partner: 0 };
    for (const i of m.items) if (counts[i.syn] != null) counts[i.syn]++;
    const corp = d.type === 'corporate' || d.type === 'merger';
    return `<div class="card section-gap dd-syn">
        <div class="card-head"><h2>${t('ddH_syn')}</h2><span class="muted">${t(rule ? 'ddSynRuleTag' : 'ddSynAnnTag')}</span></div>
        ${intro('ddL_syn')}
        <dl class="dd-list"><div><dt><strong>${t('ddSynPv')}</strong></dt><dd><strong>${money(synPv)}</strong> <span class="muted">(${V0 > 0 ? t('ddTaxShare', pct(synPv / V0 * 100, 0)) : '–'})</span></dd></div></dl>
        <p class="dd-small">${rule ? esc(t('ddSynRule', counts.operator, counts.partner, corp)) : esc(s.note[state.lang])}</p>
        ${s ? `<p class="muted dd-small">${t('ddAdjSources')}: ${s.sources.map((u, i) => `<a href="${esc(u)}" target="_blank" rel="noopener">${i + 1}</a>`).join(', ')}</p>` : ''}
        <p class="muted dd-small">${esc(t('ddSynMethod'))}</p>
      </div>`;
  }
  // PV at the deal year of the deductions the buyer takes over (stakes) and of company tax positions
  function ddTaxBenefit(rows, year, r) {
    let inh = 0, pos = 0;
    // Tax saved, so paid (or not paid) half a year after the cash flow, like all tax (V.TAX_LAG)
    for (const x of rows) { const df = Math.pow(1 + r, -(x.year - year + 0.5 + V.TAX_LAG)); inh += (x.taxInh || 0) * df; if (x.taxPos) pos += x.taxPos * df; }
    return { inh, pos, total: inh + pos };
  }
  // Present value at the deal year: mid-year cash flows, with tax paid half a year later (V.pvCash)
  const ddPv = (rows, year, r) => rows.reduce((s, x) => s + V.pvCash(x.fcf, x.tax, x.year - year + 0.5, r), 0);
  // Real after-tax return on a price: the discount rate at which the stakes' PV equals the price
  function ddIrr(rows, year, price) {
    const f = (r) => ddPv(rows, year, r) - price;
    // Scan down from a high rate to the first rate where PV covers the price (the highest root). Very low or negative rates
    // are not meaningful here: late decommissioning costs dominate the PV when the rate approaches or falls below zero.
    if (!(price > 0)) return null;
    if (f(1.5) > 0) return 1.5;
    for (let r = 1.5; r > -0.2; r -= 0.01) {
      if (f(r - 0.01) >= 0) { let lo = r - 0.01, hi = r; for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (f(m) > 0) lo = m; else hi = m; } return (lo + hi) / 2; }
    }
    return null;
  }
  function ddPayback(rows, year, r, price) {
    let c = 0;
    for (const x of rows) { c += V.pvCash(x.fcf, x.tax, x.year - year + 0.5, r); if (c >= price) return x.year; }
    return null;
  }
  // One Brent grid (gas moving in proportion) shared by the value-vs-Brent chart (40–120, at the page's discount rate) and
  // the 8 % break-even (20–300). Each grid point is one package calculation; the PV is close to linear in Brent, so linear
  // interpolation between points is accurate to about a dollar – far cheaper than a bisection of its own.
  const DD_BE_RATE = 0.08, DD_GRID = [20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 140, 160, 200, 250, 300];
  function ddBrentGrid(items, year, extraOv) {
    return DD_GRID.map((b) => [b, ddPackage(items, year, { brent: b, gasEur: state.a.gasEur * b / state.a.brent }, extraOv).rows]);
  }
  const ddBrentCurve = (grid, year, r) => grid.filter(([b]) => b >= 40 && b <= 120).map(([b, rows]) => [b, ddPv(rows, year, r)]);
  function ddBreakeven(curve, price) {
    for (let i = 1; i < curve.length; i++) {
      const [b0, v0] = curve[i - 1], [b1, v1] = curve[i];
      if ((v0 - price) * (v1 - price) <= 0 && v1 !== v0) return b0 + (price - v0) / (v1 - v0) * (b1 - b0);
    }
    return null;
  }
  // Break-even oil price for a required return: the flat future Brent (actual prices for past years) at which the stakes'
  // PV at `rate` equals the price paid. Returns { b } or { below: lo } / { above: hi } outside the grid.
  function ddBreakevenAt(grid, year, price, rate) {
    const pts = grid.map(([b, rows]) => [b, ddPv(rows, year, rate)]);
    if (pts[0][1] >= price) return { below: pts[0][0] };
    if (pts[pts.length - 1][1] < price) return { above: pts[pts.length - 1][0] };
    const b = ddBreakeven(pts, price);
    return b == null ? null : { b };
  }
  // Sources for the tax-benefit estimate (numbered in the method text)
  const TAX_SOURCES = [
    ['Norsk Petroleum – Petroleumsskatt / Petroleum tax', 'https://www.norskpetroleum.no/en/economy/petroleum-tax/'],
    ['Regjeringen (2013) – Redusert friinntekt i petroleumsskatten', 'https://www.regjeringen.no/no/aktuelt/redusert-friinntekt-i-petroleumsskatten/id725999/'],
    ['Regjeringen (2022) – Foreslår omlegging av petroleumsskatten', 'https://www.regjeringen.no/no/aktuelt/foreslar-omlegging-av-petroleumsskatten/id2869684/'],
    ['Skatteetaten – Om petroleumsskattesystemet', 'https://www.skatteetaten.no/rettskilder/type/uttalelser/prinsipputtalelser/om-petroleumsskattesystemet/'],
    ['Lovdata – Forskrift om samtykke til overdragelse etter petroleumsskatteloven § 10', 'https://lovdata.no/dokument/SF/forskrift/2009-07-01-956'],
    ['Sodir FactPages – investeringer per felt / field investments', 'https://factpages.sodir.no/'],
  ];
  function ddTaxCard(d, tb, V0, year, per, r) {
    const tp = d.taxPosition;
    const row = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
    // Which fields the deductions come from (PV at the deal year, buyer's share)
    const byField = (per || []).map((p) => ({ name: p.f.name, slug: p.f.slug, v: p.rows.reduce((s, x) => s + (x.taxInh || 0) * p.s * Math.pow(1 + r, -(x.year - year + 0.5 + V.TAX_LAG)), 0) }))
      .filter((x) => x.v > 0.5).sort((x, y) => y.v - x.v);
    const srcs = TAX_SOURCES.concat(tp ? tp.sources.map((u) => [t('ddTaxSrcDeal'), u]) : []);
    const ref = `<button type="button" class="ref-mark" data-ref="dd-taxref" aria-label="${esc(t('ddTaxRef'))}">[1–${srcs.length}]</button>`;
    return `<div class="card section-gap dd-tax">
        <div class="card-head"><h2>${t('ddH_tax')}</h2><span class="muted">${t('ddTaxSub', year)}</span></div>
        ${intro('ddL_tax')}
        <dl class="dd-list">
          ${row(t('ddTaxInh') + tipBtn(t('ddT_taxInh')), money(tb.inh))}
          ${tp ? row(t('ddTaxPos'), money(tb.pos)) : ''}
          ${row(`<strong>${t('ddTaxTotal')}</strong> ${ref}`, `<strong>${money(tb.total)}</strong> <span class="muted">(${V0 > 0 ? t('ddTaxShare', pct(tb.total / V0 * 100, 0)) : '–'})</span>`)}
        </dl>
        ${tp ? `<p class="muted dd-small">${esc(tp.note[state.lang])} [7]</p>` : ''}
        <details class="dd-taxref" id="dd-taxref">
          <summary>${t('ddTaxRef')}</summary>
          ${byField.length ? `<p class="dd-small"><strong>${t('ddTaxFields')}:</strong> ${byField.slice(0, 6).map((x) => `<a href="#/felt/${x.slug}">${esc(x.name)}</a> ${money(x.v)}`).join(' · ')}${byField.length > 6 ? ' …' : ''}</p>` : ''}
          <ol class="dd-small tax-method">${t('ddTaxMethod', year, pct(r * 100, 0)).map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
          <p class="muted dd-small">${esc(t('ddTaxSimpl'))}</p>
          <p class="dd-small"><strong>${t('ddAdjSources')}</strong></p>
          <ol class="dd-small tax-src">${srcs.map(([n, u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a></li>`).join('')}</ol>
        </details>
      </div>`;
  }
  // "Ambitious" case (deals.json `ambitious`): `addGrossMMboe` extra for the fields as a whole (100 %), on top of the base case.
  // The buyer's net share is its stake in each field, weighted by where the acquired remaining volumes are (net forecast
  // volumes per field). Production rises linearly over `rampYears` from the year after the deal to `peakGrossKboed` (100 %), then
  // declines at the constant yearly rate that makes the total come to `addGrossMMboe`.
  // Sold at the package's own average realised price per boe (so it follows the assumptions bar), with flat incremental
  // opex and capex per boe (capex spent the year before the barrels it supports) and the 78 % marginal tax.
  function ddAmbitious(A, base, year) {
    const baseRows = base.rows;
    const fut = baseRows.filter((x) => !x.hist && x.q > 0);
    const sq = fut.reduce((s, x) => s + x.q, 0);
    if (!A || !sq) return null;
    const avgRev = fut.reduce((s, x) => s + x.rev, 0) / sq;
    const unitRev = new Map(fut.map((x) => [x.year, x.rev / x.q]));
    const mkShape = (dec) => { const sh = []; for (let k = 0; k < 100; k++) { const v = k < A.rampYears ? (k + 1) / A.rampYears : Math.pow(1 - dec, k - A.rampYears + 1); if (v < 0.005) break; sh.push(v); } return sh; };
    const sum = (sh) => sh.reduce((s, v) => s + v, 0);
    // Decline rate so that peak × shape adds up to the total (bisection: a faster decline gives less volume)
    const target = A.addGrossMMboe / (A.peakGrossKboed * 365 / 1000);
    let lo = 0.005, hi = 0.9;
    for (let k = 0; k < 60; k++) { const m = (lo + hi) / 2; if (sum(mkShape(m)) > target) lo = m; else hi = m; }
    const decline = (lo + hi) / 2, shape = mkShape(decline);
    // Net share of the gross extra volumes: stake per field weighted by the buyer's net remaining volumes in that field
    let wn = 0, ws = 0;
    for (const p of base.per) { const net = p.s * p.rows.reduce((s, x) => s + (!x.hist && x.q > 0 ? x.q : 0), 0); wn += net; ws += net * p.s; }
    const shareNet = wn > 0 ? ws / wn : 0;
    const netMMboe = A.addGrossMMboe * shareNet;
    const scale = netMMboe / sum(shape);
    const add = new Map();
    const at = (y) => { let o = add.get(y); if (!o) { o = { q: 0, rev: 0, opex: 0, capex: 0 }; add.set(y, o); } return o; };
    shape.forEach((v, k) => {
      const y = year + 1 + k, q = v * scale, o = at(y);
      o.q += q; o.rev += q * (unitRev.get(y) ?? avgRev); o.opex += q * A.opexBoe;
      at(y - 1).capex += q * A.capexBoe;
    });
    // Tax on the extra volumes under today's rules, like the rest of the model (see investmentDeductions in valuation.js):
    // 78 % on income less opex; the investments are deducted at once in the special tax base (71.8 %, with the 12.4 %
    // uplift) and over six years in the corporate tax base (22 %, worth 22 % × (1 − 71.8 %) after the special tax).
    const dedCit = new Map();
    for (const [y, a] of add) if (a.capex) for (let k = 0; k < 6; k++) dedCit.set(y + k, (dedCit.get(y + k) || 0) + a.capex / 6);
    for (const y of dedCit.keys()) at(y);
    const byYear = new Map(baseRows.map((x) => [x.year, { ...x }]));
    for (const [y, a] of add) {
      const o = byYear.get(y) || { year: y, hist: false, q: 0, rev: 0, opex: 0, capex: 0, tax: 0, fcf: 0, taxInh: 0 };
      const tax = V.MARGINAL * (a.rev - a.opex) - 0.718 * (1 + V.UPLIFT.perm) * a.capex - 0.22 * (1 - 0.718) * (dedCit.get(y) || 0);
      o.q += a.q; o.rev += a.rev; o.opex += a.opex; o.capex += a.capex; o.tax += tax; o.fcf += a.rev - a.opex - a.capex - tax;
      byYear.set(y, o);
    }
    return { rows: [...byYear.values()].sort((x, y) => x.year - y.year), shareNet, netMMboe, decline, peakKboed: scale / 365 * 1000, peakGrossKboed: shareNet > 0 ? scale / shareNet / 365 * 1000 : 0, peakYear: year + A.rampYears };
  }
  const ddUpsideOv = (d) => (d.upside && d.upside.length ? Object.fromEntries(d.upside.map((u) => [u.slug, { remAdd: u.remAdd }])) : null);
  // Sanctioned projects not yet in Sodir's reserves (deals.json `sanctioned`), counted in the deal's base valuation
  const ddSanctionedOv = (d) => (d.sanctioned && d.sanctioned.length ? Object.fromEntries(d.sanctioned.map((u) => [u.slug, { remAdd: u.remAdd }])) : null);
  const signed = (usd) => `${usd >= 0 ? '+' : '−'}${money(Math.abs(usd))}`;
  const gainCls = (v) => (v >= 0 ? 'pos' : 'neg');

  function ddHeader(d) {
    const fieldLink = (n) => { const s = slugify(n); return fieldBySlug(s) ? `<a class="tag" href="#/felt/${s}">${esc(n)}</a>` : `<span class="tag">${esc(n)}</span>`; };
    return `<nav class="crumbs"><a href="#/deals/${esc(d.id)}">${t('ddBack')}</a></nav>
      <section class="hero dd-hero">
        <div class="eyebrow">${esc(dealDate(d))} · ${esc(t('dealType_' + d.type))} · ${esc(t('dealStatus_' + d.status))}</div>
        <h1>${esc(dealHeadline(d))}</h1>
        <p class="hero-sub">${esc(d.summary[state.lang])}</p>
        <div class="deal-meta">
          <div><span class="l">${t('dealsParties')}</span>${d.parties.map((p) => `<span class="tag">${esc(p)}</span>`).join('')}</div>
          ${d.fields.length ? `<div><span class="l">${t('dealsFields')}</span>${d.fields.map(fieldLink).join('')}</div>` : ''}
        </div>
      </section>`;
  }
  // ---- plain-language helpers for the deal pages ----
  const tipBtn = (text) => `<button type="button" class="info" data-tip="${esc(text)}" aria-label="${esc(t('infoLabel'))}">i</button>`;
  const intro = (key, ...args) => `<p class="dd-intro">${esc(t(key, ...args))}</p>`;
  const usdStated = (v) => `USD ${v >= 1000 ? nf(v / 1000, 2) + ' ' + t('bn') : nf(v, Number.isInteger(v) ? 0 : 1) + ' ' + t('mn')}`;
  // Production on the whole shelf in a year (thousand boe per day), for "x % of all production"
  function shelfKboed(year) {
    let s = 0;
    for (const f of state.data.fields) { const p = f.prod.find((r) => r[0] === year); if (p) s += p[5]; }
    return s * BOE * 1000 / 365;
  }
  const listJoin = (arr) => (arr.length > 1 ? `${arr.slice(0, -1).join(', ')}${t('ddP_and')}${arr[arr.length - 1]}` : arr[0] || '');
  const stakeTxt = (i) => t('ddP_what1', pct(i.share, i.share % 1 ? 1 : 0), i.field);
  function ddWhat(items) {
    const its = [...items].sort((a, b) => b.remMmboe - a.remMmboe);
    if (its.length === 1) return stakeTxt(its[0]);
    return t('ddP_whatN', its.length, listJoin(its.slice(0, 3).map((i) => i.field)));
  }
  // "In short": plain sentences generated from the numbers
  // "In short": plain sentences generated from the numbers. The four most important are shown; the rest sit behind
  // "more details" (priority: what was bought → price vs typical → break-even → size, then tax, synergies, multiples, history).
  function ddPlainList(d, m, c) {
    const out = [], add = (p, s) => out.push({ p, s });
    const headline = d.valueUsdM ?? m.priceUsdM;
    add(1, headline != null ? t('ddP_bought', c.buyer, ddWhat(m.items), c.seller, usdStated(headline), m.year) : t('ddP_boughtNoPrice', c.buyer, ddWhat(m.items), c.seller, m.year));
    if (d.priceAdjusted) add(5, t('ddP_adj', usdStated(d.priceAdjusted.valueUsdM), t('ddAdjBasis_' + d.priceAdjusted.basis)));
    if (m.partial) add(2, t('ddP_partial'));
    else if (c.vsTyp != null) add(2, Math.abs(c.vsTyp) < 0.05 ? t('ddP_near') : t(c.vsTyp > 0 ? 'ddP_above' : 'ddP_below', pct(Math.abs(c.vsTyp) * 100, 0)));
    const rate = pct(DD_BE_RATE * 100, 0), from = Math.max(m.year, state.data.lastFullYear + 1);
    if (m.partial && c.price) add(3, t('ddP_be8Partial', rate));
    if (c.be8) {
      const typ = state.dealMetrics.typical, cmp = c.beCmp;
      add(3, c.be8.below != null ? t('ddP_be8Below', rate, c.be8.below, from)
        : c.be8.above != null ? t('ddP_be8Above', rate, c.be8.above, from)
        : t('ddP_be8', rate, nf(c.be8.b, 0), from, typ && typ.be8 != null ? nf(typ.be8, 0) : null, nf(cmp.brent, 0), cmp.then));
      add(9, t('ddP_be8Note', state.hist.cpiBaseYear, m.year > state.data.lastFullYear));
    }
    if (m.prodKboed >= 0.1) {
      const sh = m.prodKboed / shelfKboed(m.year - 1) * 100;
      const yrs = m.remMmboe / (m.prodKboed * 0.365);
      add(4, t('ddP_size', nf(m.prodKboed, m.prodKboed < 10 ? 1 : 0), pct(sh, sh < 1 ? 1 : 0), nf(m.remMmboe, 0), nf(yrs, 0)));
    } else if (m.remMmboe > 0) add(4, t('ddP_sizeNoProd', nf(m.remMmboe, 0)));
    if (c.taxBenefit > 0.5) add(6, t('ddP_tax', money(c.taxBenefit)));
    if (m.synergy) add(6, d.synergies ? t('ddP_synAnn', money(c.synPv), c.buyer) : m.synergy.rows.length ? t('ddP_synRule', money(c.synPv)) : t('ddP_synNone'));
    if (m.perBoe && m.brent) add(7, t('ddP_perBoe', nf(m.perBoe, 1), nf(m.brent, 0)));
    if (c.histSpan && c.price && c.realised > 0) add(8, t('ddP_realised', money(c.realised), pct(c.realised / c.price * 100, 0), c.histSpan[0], c.histSpan[1]));
    out.sort((x, y) => x.p - y.p);
    return { list: out.filter((x) => x.p <= 4).map((x) => x.s), more: out.filter((x) => x.p > 4).map((x) => x.s) };
  }
  // Price scale: cheap – usual – full – expensive, with a marker at price ÷ typical price
  // Verdict band of a price/value ratio relative to the median (same thresholds as scripts/evaluate-deals.js)
  const verdictBand = (rel) => (rel < 0.8 ? 'cheap' : rel <= 1.1 ? 'fair' : rel <= 1.4 ? 'full' : 'expensive');
  function ddGauge(rel, verdict) {
    if (rel == null || !Number.isFinite(rel)) return '';
    // The verdict is set with the standard assumptions; with the user's own (Brent, gas, discount rate …) the live ratio
    // can land in another band – say so instead of showing two contradicting labels.
    const live = verdictBand(rel);
    const differs = ['cheap', 'fair', 'full', 'expensive'].includes(verdict) && live !== verdict;
    const stops = [[0.5, 0], [0.8, 25], [1.1, 50], [1.4, 75], [2.0, 100]];
    let pos = rel <= 0.5 ? 0 : 100;
    for (let i = 1; i < stops.length; i++) if (rel > stops[i - 1][0] && rel <= stops[i][0]) { pos = stops[i - 1][1] + (rel - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]) * 25; break; }
    return `<div class="gauge" role="img" aria-label="${esc(t('ddGaugeNote', nf(rel, 2)))}">
      <div class="gauge-title">${t('ddGaugeTitle')}</div>
      <div class="gauge-track">
        <div class="gauge-bar">${['cheap', 'fair', 'full', 'expensive'].map((v) => `<span class="g-${v}" title="${esc(t('verdict_' + v))}"><i class="gl-long">${esc(t('verdict_' + v))}</i><i class="gl-short">${esc(t('vshort_' + v))}</i></span>`).join('')}</div>
        <div class="gauge-mark" style="left:${pos.toFixed(1)}%"><b>${nf(rel, 2)}×</b></div>
      </div>
      <p class="muted dd-small">${esc(t('ddGaugeNote', nf(rel, 2)))}</p>
      ${differs ? `<p class="dd-small gauge-diff">${esc(t('ddGaugeDiff', t('verdict_' + live), t('verdict_' + verdict)))}</p>` : ''}
    </div>`;
  }
  function ddGlossaryCard() {
    return `<div class="card section-gap dd-gloss">
      <div class="card-head"><h2>${t('ddGlossary')}</h2></div>
      <dl class="gloss">${t('ddGloss').map(([k, v, slug]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)} <a href="#/wiki/${slug}">${t('ddGlossaryMore')}</a></dd></div>`).join('')}</dl>
      <details class="dd-caveats"><summary>${t('ddCaveatsTitle')}</summary><p class="muted dd-small">${t('ddCaveats')}</p></details>
    </div>`;
  }

  function ddConclusion(d, plain = null) {
    const a = d.assessment;
    return `<div class="card dd-conc v-${a ? a.verdict : 'na'}">
        <div class="card-head"><h2>${t('ddShort')}</h2>${a ? `<span class="verdict v-${a.verdict}">${esc(t('verdict_' + a.verdict))}</span>` : ''}</div>
        ${plain && plain.list.length ? `<ul class="dd-plain">${plain.list.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>` : ''}
        ${plain && plain.more && plain.more.length ? `<details class="dd-more"><summary>${t('ddMore', plain.more.length)}</summary><ul class="dd-plain">${plain.more.map((s) => `<li>${esc(s)}</li>`).join('')}</ul></details>` : ''}
        ${plain && plain.gauge ? plain.gauge : ''}
        ${a ? `<h3 class="dd-sub">${t('ddExpert')}</h3><p class="dd-lead">${esc(a.text[state.lang])}</p>` : ''}
        <div class="deal-foot"><div><span class="deal-val">${d.valueUsdM == null ? t('dealsNoValue') : `USD ${d.valueUsdM >= 1000 ? nf(d.valueUsdM / 1000, 2) + ' ' + t('bn') : nf(d.valueUsdM, Number.isInteger(d.valueUsdM) ? 0 : 1) + ' ' + t('mn')}`}</span> <span class="muted">${esc(d.valueNote[state.lang])}</span></div>
          <a href="${esc(d.source)}" target="_blank" rel="noopener">${t('dealsSource')}</a></div>
      </div>`;
  }
  function ddStakeTable(items, per, year, rate, label) {
    const vals = new Map(per.map((p) => [p.it.slug, ddPv(p.rows.map((r) => ({ ...r, fcf: r.fcf * p.s, tax: (r.tax || 0) * p.s })), year, rate)]));
    const tot = [...vals.values()].reduce((s, v) => s + v, 0);
    const sum = (k) => items.reduce((s, i) => s + (i[k] || 0), 0);
    return `<div class="tbl-wrap"><table class="tbl dd-tbl">
      ${label ? `<caption>${esc(label)}</caption>` : ''}
      <thead><tr><th>${t('ddColField')}</th><th class="r num">${t('ddColShare')}</th><th class="r num">${t('ddColProd')}</th><th class="r num">${t('ddColRes')}</th><th class="r num">${t('ddColValue')}</th><th class="r num">${t('ddColPct')}</th></tr></thead>
      <tbody>${items.map((i) => { const v = vals.get(i.slug) ?? 0; return `<tr><td><a href="#/felt/${i.slug}">${esc(i.field)}</a>${i.later ? ` <span class="tag appr dd-later">${t('ddLater')}</span><button type="button" class="info" data-tip="${esc(t('ddLaterTip'))}" aria-label="${esc(t('ddLaterTip'))}">i</button>` : ''}</td><td class="r num">${nf(i.share, i.share % 1 ? 2 : 0)} %</td><td class="r num">${nf(i.prodKboed, 1)} ${t('kboed')}</td><td class="r num">${nf(i.remMmboe, 1)} ${t('mmboe')}</td><td class="r num ${v < 0 ? 'neg' : ''}">${money(v)}</td><td class="r num">${tot > 0 ? pct(v / tot * 100, 0) : '–'}</td></tr>`; }).join('')}</tbody>
      <tfoot><tr><td>${t('ddTotal')}</td><td></td><td class="r num">${nf(sum('prodKboed'), 1)} ${t('kboed')}</td><td class="r num">${nf(sum('remMmboe'), 0)} ${t('mmboe')}</td><td class="r num">${money(tot)}</td><td class="r num">100 %</td></tr></tfoot>
    </table></div>`;
  }

  // Each side's own valuation: buyer's required return + opex synergies vs seller's required return.
  // Defaults: buyer and seller both use the discount rate from the assumptions bar (8 % unless changed), and no extra
  // synergies (the deal's synergies are already in the rows). The user can change all three per deal.
  function ddViewInputs(d) {
    const def = { buyerRate: state.a.discount, sellerRate: state.a.discount, synergy: 0 };
    const own = (state.dealViews || {})[d.id] || {};
    return { def, cur: { ...def, ...own }, custom: Object.keys(own).length > 0 };
  }
  function ddViewsCard(d, year, rows, price, baseline, buyer, seller) {
    const { def, cur, custom } = ddViewInputs(d);
    // Extra opex saved from the year after the deal, like the deal's own synergies; the tax on the saving is paid with the rest
    const synRows = rows.map((x) => { const sv = x.year > year ? cur.synergy * x.opex : 0; return { ...x, fcf: x.fcf + sv * (1 - V.MARGINAL), tax: (x.tax || 0) + sv * V.MARGINAL }; });
    const bMax = ddPv(synRows, year, cur.buyerRate) * baseline;
    // The seller does not get the buyer's synergies
    const sMin = ddPv(rows.map((x) => ({ ...x, fcf: x.fcf - (x.syn || 0) })), year, cur.sellerRate) * baseline;
    const out = price == null ? null : bMax >= sMin ? (price > bMax ? 'Seller' : price < sMin ? 'Buyer' : 'Both') : 'None';
    const lo = Math.min(bMax, sMin, price ?? Infinity) * 0.85, hi = Math.max(bMax, sMin, price ?? 0) * 1.1;
    const pos = (v) => `${Math.max(0, Math.min(100, (v - lo) / (hi - lo) * 100)).toFixed(1)}%`;
    const zoneL = Math.min(bMax, sMin), zoneR = Math.max(bMax, sMin);
    const inp = (k, label, val, step, max) => `<label class="dd-inp"><span>${esc(label)}</span><span class="dd-inp-row"><input type="number" data-dv="${k}" value="${nf(val * 100, 1).replace(',', '.').replace(/\s/g, '')}" step="${step}" min="0" max="${max}" inputmode="decimal"><span>%</span></span></label>`;
    const row = (k, v, cls = '') => `<div><dt>${k}</dt><dd class="${cls}">${v}</dd></div>`;
    const note = d.views && d.views.note ? `<p class="muted dd-small">${t('ddViewsDefault')} ${esc(d.views.note[state.lang])}</p>` : '';
    return `<div class="card section-gap dd-views">
      <div class="card-head"><h2>${t('ddH_views')}</h2><span class="muted">${t('ddViewsSub')}${custom ? ` · <button type="button" class="linkish" data-dv-reset>${t('ddReset')}</button>` : ''}</span></div>
      ${intro('ddL_views')}
      <div class="dd-inps">
        ${inp('buyerRate', t('ddInBuyerRate', buyer), cur.buyerRate, 0.5, 20)}
        ${inp('synergy', t('ddInSyn', buyer), cur.synergy, 1, 40)}
        ${inp('sellerRate', t('ddInSellerRate', seller), cur.sellerRate, 0.5, 20)}
      </div>
      ${note}
      <div class="dd-range" role="img" aria-label="${esc(`${t('ddRangeSeller')} ${money(sMin)}, ${t('ddRangeBuyer')} ${money(bMax)}${price != null ? `, ${t('ddRangePrice')} ${money(price)}` : ''}`)}">
        <div class="dd-range-track"><div class="dd-range-zone ${bMax >= sMin ? 'ok' : 'gap'}" style="left:${pos(zoneL)};width:calc(${pos(zoneR)} - ${pos(zoneL)})"></div></div>
        <div class="dd-mark seller" style="left:${pos(sMin)}"><span>${t('ddRangeSeller')}<br><b>${money(sMin)}</b></span></div>
        <div class="dd-mark buyer" style="left:${pos(bMax)}"><span>${t('ddRangeBuyer')}<br><b>${money(bMax)}</b></span></div>
        ${price != null ? `<div class="dd-mark price" style="left:${pos(price)}"><span>${t('ddRangePrice')}<br><b>${money(price)}</b></span></div>` : ''}
      </div>
      <dl class="dd-list">
        ${row(esc(t('ddBuyerMax', buyer)), money(bMax))}
        ${row(esc(t('ddSellerMin', seller)), money(sMin))}
        ${price != null ? row(esc(t('ddSurplusB', buyer)), signed(bMax - price), gainCls(bMax - price)) : ''}
        ${price != null ? row(esc(t('ddSurplusS', seller)), signed(price - sMin), gainCls(price - sMin)) : ''}
        <div class="dd-tot"><dt>${t('ddSurplusTot')}</dt><dd class="${gainCls(bMax - sMin)}">${signed(bMax - sMin)}</dd></div>
      </dl>
      ${out ? `<p class="dd-lead">${t('ddOut' + out)}</p>` : ''}
      <p class="muted dd-small">${t('ddViewsNote')}</p>
    </div>`;
  }
  function bindDealViews(el, d) {
    $$('[data-dv]', el).forEach((i) => i.addEventListener('change', () => {
      const v = parseFloat(String(i.value).replace(',', '.'));
      if (!Number.isFinite(v)) return;
      const lim = i.dataset.dv === 'synergy' ? 40 : 20;
      state.dealViews = state.dealViews || {};
      state.dealViews[d.id] = { ...(state.dealViews[d.id] || {}), [i.dataset.dv]: Math.min(lim, Math.max(0, v)) / 100 };
      store.set('dv', state.dealViews);
      route({ keepScroll: true });
    }));
    const r = $('[data-dv-reset]', el);
    if (r) r.addEventListener('click', () => { delete state.dealViews[d.id]; store.set('dv', state.dealViews); route({ keepScroll: true }); });
  }

  function viewDealDetail(el, id) {
    const d = state.deals && state.deals.deals.find((x) => x.id === id);
    if (!d) { viewNotFound(el); return; }
    const m = state.dealMetrics && state.dealMetrics.metrics[d.id];
    if (!m || !state.hist || (!m.swap && m.priceUsdM == null && m.hindsightValue == null)) {
      el.innerHTML = ddHeader(d) + ddConclusion(d) + `<div class="card section-gap"><p>${state.hist ? t('ddNoModel') : t('ddNoHist')}</p></div>` + ddGlossaryCard();
      return;
    }
    if (m.duc) { viewDucDetail(el, d, m); return; }
    if (m.swap) { viewSwapDetail(el, d, m); return; }
    // Value counted from (and discounted to) the economic effective date: 1 January of the deal year, or `valYear` where the
    // business passed at completion in a later year (statutory mergers). "Prices then" stays at the announcement year.
    const year = m.valYear || m.year, r = state.a.discount, last = state.data.lastFullYear;
    const upOv = ddUpsideOv(d);
    const price = m.priceUsdM != null ? m.priceUsdM * ddCpiF(year) : null;
    const items = Object.assign(ddItems(m, year), { baseOv: ddSanctionedOv(d) });
    const base = ddPackage(items, year);
    const V0 = ddPv(base.rows, year, r);
    const tb = ddTaxBenefit(base.rows, year, r);
    const synPv = ddSynPv(base.rows, year, r);
    const histRows = base.rows.filter((x) => x.hist);
    const vHist = ddPv(histRows, year, r);
    const thenDeck = ddDeckThen(m.year);
    const vThen = thenDeck ? ddPv(ddPackage(items, year, thenDeck).rows, year, r) : null;
    const up = upOv ? ddPackage(items, year, null, upOv) : null;
    const vUp = up ? ddPv(up.rows, year, r) : null;
    const hasPrice = price != null;
    const gain = hasPrice ? V0 - price : null;
    const irr = hasPrice ? ddIrr(base.rows, year, price) : null;
    const payback = hasPrice ? ddPayback(base.rows, year, r, price) : null;
    const ratio = hasPrice && V0 > 0 ? price / V0 : null;
    const baseline = state.dealMetrics.baseline, typ = state.dealMetrics.typical;
    const buyer = m.buyer || d.parties[0], seller = m.seller || d.parties[1] || '–';
    const pctTxt = (v) => (v == null ? '–' : v >= 1.5 ? '> 150 %' : pct(v * 100, 1));
    // scenarios
    const decks = [['low', DD_DECKS.low, `${t('ddDeckLow')} ($${DD_DECKS.low.brent} / ${fmtGas(DD_DECKS.low.gasEur)})`], ['base', null, `${t('ddDeckBase')} ($${nf(state.a.brent)} / ${fmtGas(state.a.gasEur)})`], ['high', DD_DECKS.high, `${t('ddDeckHigh')} ($${DD_DECKS.high.brent} / ${fmtGas(DD_DECKS.high.gasEur)})`]];
    if (thenDeck) decks.push(['then', thenDeck, `${t('ddDeckThen', m.year)} ($${nf(thenDeck.brent)} / ${fmtGas(thenDeck.gasEur)})`]);
    const scen = decks.map(([k, deck, label]) => ({ k, label, rows: k === 'base' ? base.rows : ddPackage(items, year, deck).rows }));
    if (up) scen.push({ k: 'up', label: t('ddDeckUp'), rows: up.rows });
    const amb = d.ambitious ? ddAmbitious(d.ambitious, base, year) : null;
    if (amb) scen.push({ k: 'amb', label: t('ddDeckAmb', nf(d.ambitious.addGrossMMboe / 1000, 1)), rows: amb.rows });
    const grid = ddBrentGrid(items, year);
    const curve = ddBrentCurve(grid, year, r);
    const be = hasPrice ? ddBreakeven(curve, price) : null;
    const realised = histRows.reduce((s, x) => s + x.fcf, 0);
    const histSpan = histRows.length ? [histRows[0].year, histRows[histRows.length - 1].year] : null;

    // Headline: the model undervalues all deals alike (median price/value = baseline), so the price is judged against
    // "typical market value" = model value × baseline. The raw model NPV is kept as a secondary figure.
    const Vtyp = V0 * baseline;
    const vsTyp = hasPrice && Vtyp > 0 ? price / Vtyp - 1 : null;
    const gainTyp = hasPrice ? Vtyp - price : null;
    const kpis = hasPrice ? `
      <div class="kpis k6 dd-kpis">
        <div class="kpi"><div class="l">${t('ddKpiPaid')}${tipBtn(t('ddT_paid'))}</div><div class="v">${money(price)}</div><div class="s">${t('ddKpiPaidSub', 'USD ' + (m.priceUsdM >= 1000 ? nf(m.priceUsdM / 1000, 2) + ' ' + t('bn') : nf(m.priceUsdM, 0) + ' ' + t('mn')), year)}</div></div>
        <div class="kpi"><div class="l">${t('ddKpiModel')}${tipBtn(t('ddT_model'))}</div><div class="v">${money(V0)}</div><div class="s">${t('ddKpiValueSub', year, pct(r * 100, 0))}</div></div>
        <div class="kpi"><div class="l">${t('ddKpiTypical')}${tipBtn(t('ddT_typical', nf(baseline, 2)))}</div><div class="v">${money(Vtyp)}</div><div class="s">${t('ddKpiTypicalSub', nf(baseline, 2))}</div></div>
        <div class="kpi hl"><div class="l">${t('ddKpiVsTyp')}${tipBtn(t('ddT_vsTyp'))}</div><div class="v ${vsTyp == null ? '' : gainCls(-vsTyp)}">${vsTyp == null || m.partial ? '–' : `${vsTyp >= 0 ? '+' : '−'}${pct(Math.abs(vsTyp) * 100, 0)}`}</div><div class="s">${m.partial ? t('verdict_na') : ratio ? t('ddKpiVsTypSub', nf(ratio, 2), nf(baseline, 2)) : ''}</div></div>
        <div class="kpi"><div class="l">${t('ddKpiIrr')}${tipBtn(t('ddT_irr', pct(r * 100, 0)))}</div><div class="v">${irr == null ? t('ddIrrNone') : pctTxt(irr)}</div><div class="s">${t(irr == null ? 'ddKpiIrrSubNone' : 'ddKpiIrrSub')}${typ && typ.irr != null && !m.partial ? ` · ${t('ddTypicalIrr', pct(typ.irr * 100, 1))}` : ''}</div></div>
        <div class="kpi"><div class="l">${t('ddKpiPayback')}${tipBtn(t('ddT_payback'))}</div><div class="v">${payback || t('ddNotWithin')}</div><div class="s">${t('ddKpiPaybackSub')}</div></div>
      </div>` : `<div class="kpis dd-kpis"><div class="kpi hl"><div class="l">${t('ddKpiValue')}</div><div class="v">${money(V0)}</div><div class="s">${t('ddKpiValueSub', year, pct(r * 100, 0))}</div></div><div class="kpi"><div class="l">${t('ddKpiPaid')}</div><div class="v">–</div><div class="s">${t('dealsNoValue')}</div></div></div>`;

    const row = (k, v, cls = '') => `<div><dt>${k}</dt><dd class="${cls}">${v}</dd></div>`;
    const buyerCard = `<div class="card dd-side">
        <div class="card-head"><h2>${esc(t('ddBuyer', buyer))}</h2></div>
        ${intro('ddL_buyer')}
        <dl class="dd-list">
          ${hasPrice ? row(t('ddPaid'), money(price)) : ''}
          ${row(t('ddGot'), money(V0))}
          ${tb.total > 0.5 ? row(t('ddTaxRow') + tipBtn(t('ddT_taxRow')), `${money(tb.total)} <span class="muted">(${V0 > 0 ? pct(tb.total / V0 * 100, 0) : '–'})</span>`) : ''}
          ${m.synergy ? row(t('ddSynRow') + tipBtn(t('ddT_synRow')), `${money(synPv)} <span class="muted">(${V0 > 0 ? pct(synPv / V0 * 100, 0) : '–'})</span>`) : ''}
          ${histSpan ? row(t('ddRealised', histSpan[0], histSpan[1]) + tipBtn(t('ddT_realised')), `${money(vHist)} <span class="muted">(${V0 > 0 ? pct(vHist / V0 * 100, 0) : '–'})</span>`) : ''}
          ${hasPrice && !m.partial ? row(t('ddVsTypRow') + tipBtn(t('ddT_vsTypRow')), signed(gainTyp), gainCls(gainTyp)) : ''}
          ${hasPrice ? row(`${t('ddGain')} <span class="muted">(${t('ddKpiModel').toLowerCase()})</span>${tipBtn(t('ddT_gain'))}`, signed(gain), gainCls(gain)) : ''}
          ${hasPrice ? row(t('ddIrr') + tipBtn(t('ddT_irr', pct(r * 100, 0))), irr == null ? t('ddIrrNone') : pctTxt(irr)) : ''}
          ${hasPrice ? row(t('ddPayback') + tipBtn(t('ddT_payback')), payback || t('ddNotWithin')) : ''}
          ${vUp != null ? row(`${t('ddUpsideRow')}`, `${money(vUp)}${hasPrice ? ` <span class="${gainCls(vUp - price)}">(${signed(vUp - price)})</span>` : ''}`) : ''}
        </dl>
        ${hasPrice ? `<p>${t('ddBuyerText', money(price), money(V0), signed(gain), (gain >= 0 ? '+' : '−') + pct(Math.abs(gain / price * 100), 0), irr == null ? t('ddIrrNone') : pctTxt(irr), pct(r * 100, 0))}</p>` : ''}
        ${d.upside ? d.upside.map((u) => `<p class="muted dd-small">${t('ddUpsideRow')}: ${esc(u.label[state.lang])}</p>`).join('') : ''}
        ${d.sanctioned ? d.sanctioned.map((u) => `<p class="muted dd-small dd-sanc">${t('ddSanctioned')}: ${esc(u.label[state.lang])}</p>`).join('') : ''}
      </div>`;
    // Seller side: without the buyer's synergies
    const V0s = V0 - synPv, vThenS = vThen != null ? vThen - synPv : null, realisedS = histRows.reduce((t, x) => t + x.fcf - (x.syn || 0), 0);
    const sellerCard = `<div class="card dd-side">
        <div class="card-head"><h2>${esc(t('ddSeller', seller))}</h2></div>
        ${intro('ddL_seller')}
        <dl class="dd-list">
          ${hasPrice ? row(t('ddReceived'), money(price)) : ''}
          ${row(t('ddGaveUp'), money(V0s))}
          ${hasPrice && !m.partial ? row(t('ddVsTypRow') + tipBtn(t('ddT_vsTypRow')), signed(-gainTyp), gainCls(-gainTyp)) : ''}
          ${hasPrice ? row(`${t('ddSellerGain')} <span class="muted">(${t('ddKpiModel').toLowerCase()})</span>`, signed(price - V0s), gainCls(price - V0s)) : ''}
          ${vThenS != null ? row(t('ddThenValue', nf(thenDeck.brent)) + tipBtn(t('ddT_then')), money(vThenS)) : ''}
          ${vThenS != null && hasPrice ? row(t('ddThenGain'), signed(price - vThenS), gainCls(price - vThenS)) : ''}
          ${vThenS != null ? row(t('ddPriceLuck') + tipBtn(t('ddT_luck')), signed(V0s - vThenS), gainCls(V0s - vThenS)) : ''}
          ${histSpan ? row(t('ddForgone', histSpan[0], histSpan[1]) + tipBtn(t('ddT_forgone')), money(realisedS)) : ''}
        </dl>
        ${hasPrice && vThenS != null ? `<p>${t(price >= vThenS ? 'ddSellerTextUp' : 'ddSellerTextDown', money(price), money(V0s), money(vThenS), money(Math.abs(price - vThenS)))}</p>` : ''}
        ${d.type === 'merger' ? `<p class="muted dd-small">${t('ddPaidShares')}</p>` : ''}
      </div>`;

    const scenTable = `<div class="tbl-wrap"><table class="tbl dd-tbl">
      <thead><tr><th>${t('ddDeck')}</th><th class="r num">${t('ddColValue')}</th>${hasPrice ? `<th class="r num">${t('ddColRatio')}</th><th class="r num">${t('ddColRel')}</th><th class="r num">${t('ddColBuyer')}*</th>` : ''}</tr></thead>
      <tbody>${scen.map((s) => { const v = ddPv(s.rows, year, r); const gT = v * baseline - price; return `<tr class="${s.k === 'base' ? 'hl' : ''}"><td>${esc(s.label)}</td><td class="r num">${money(v)}</td>${hasPrice ? `<td class="r num">${v > 0 ? nf(price / v, 2) + '×' : '–'}</td><td class="r num">${v > 0 ? nf(price / v / baseline, 2) + '×' : '–'}</td><td class="r num ${gainCls(gT)}">${signed(gT)}</td>` : ''}</tr>`; }).join('')}</tbody>
      ${hasPrice ? `<caption style="caption-side:bottom;font-weight:400" class="muted dd-small">* ${t('ddVsTypRow')} (${t('ddKpiTypicalSub', nf(baseline, 2))})</caption>` : ''}
    </table></div>`;
    const sensTable = hasPrice ? `<div class="tbl-wrap"><table class="tbl dd-tbl dd-sens">
      <thead><tr><th>${t('ddDeck')}</th>${DD_RATES.map((x) => `<th class="r num">${pct(x * 100, 0)}</th>`).join('')}</tr></thead>
      <tbody>${scen.map((s) => `<tr><td>${esc(s.label)}</td>${DD_RATES.map((x) => { const g = ddPv(s.rows, year, x) * baseline - price; return `<td class="r num ${gainCls(g)}">${signed(g)}</td>`; }).join('')}</tr>`).join('')}</tbody>
    </table></div>` : '';
    const multiples = hasPrice && (m.perFlowing || m.perBoe) ? `<p class="muted">${t('ddMultiples')}: ${m.perFlowing ? `USD ${nf(m.perFlowing, 0)} ${t('ddPerFlowing')}` : ''}${m.perFlowing && m.perBoe ? ' · ' : ''}${m.perBoe ? `USD ${nf(m.perBoe, 1)} ${t('ddPerBoe')} (${nf(m.perBoePctBrent, 0)} % ${t('dmOfBrent')})` : ''}</p>` : '';

    // Break-even Brent for 8 % real return after tax (fixed rate, independent of the discount-rate slider); not for partial packages
    const be8 = hasPrice && !m.partial ? ddBreakevenAt(grid, year, price, DD_BE_RATE) : null;
    const beCmp = thenDeck ? { brent: thenDeck.brent, then: true } : { brent: state.a.brent, then: false };
    const plain = { ...ddPlainList(d, m, { buyer, seller, vsTyp, price, realised, histSpan, taxBenefit: tb.total, synPv, be8, beCmp }), gauge: hasPrice && !m.partial && ratio ? ddGauge(ratio / baseline, d.assessment && d.assessment.verdict) : '' };
    el.innerHTML = ddHeader(d) + ddConclusion(d, plain) + `
      ${m.partial ? `<div class="card dd-warn">${t('ddPartial')}${m.note ? ` <span class="muted">(${esc(m.note)})</span>` : ''}</div>` : ''}
      ${kpis}
      <p class="muted dd-small">${t('ddLive')}</p>
      ${ddPriceNote(m)}
      ${d.priceAdjusted ? `<div class="card section-gap dd-adj">
        <div class="card-head"><h2>${t('ddAdjTitle')}</h2><span class="muted">${t('ddAdjBasis_' + d.priceAdjusted.basis)}</span></div>
        <p class="dd-intro">${esc(d.priceAdjusted.note[state.lang])}</p>
        <p class="muted dd-small">${t('ddAdjLine', usdStated(d.valueUsdM), usdStated(d.priceAdjusted.valueUsdM))} · ${t('ddAdjSources')}: ${d.priceAdjusted.sources.map((u, i) => `<a href="${esc(u)}" target="_blank" rel="noopener">${i + 1}</a>`).join(', ')}</p>
      </div>` : ''}
${ddTaxCard(d, tb, V0, year, base.per, r)}
      ${m.synergy ? ddSynCard(d, m, synPv, V0) : ''}
      <div class="grid g-2 section-gap">${buyerCard}${sellerCard}</div>
      ${ddViewsCard(d, year, base.rows, m.partial ? null : price, baseline, buyer, seller)}
      <div class="card section-gap">
        <div class="card-head"><h2>${t('ddH_dcf')}</h2><span class="muted">${t('ddDcfSub', year, pct(r * 100, 0))}</span></div>
        ${intro('ddL_dcf')}
        <div class="chart-box" style="height:340px"><canvas id="c-dd"></canvas></div>
      </div>
      <div class="grid g-2 section-gap">
        <div class="card">
          <div class="card-head"><h2>${t('ddH_brent')}</h2></div>
          ${intro('ddL_brent')}
          <p class="muted dd-small">${t('ddBrentSub')}</p>
          <div class="chart-box" style="height:260px"><canvas id="c-dd-brent"></canvas></div>
          ${hasPrice ? `<p class="dd-small">${be != null ? t('ddBreakeven', nf(be, 0)) : t('ddBreakevenNone', 40, 120)}</p>` : ''}
        </div>
        <div class="card">
          <div class="card-head"><h2>${t('ddH_scen')}</h2><span class="muted">${t('ddScenSub')} (${pct(r * 100, 0)})</span></div>
          ${intro('ddL_scen')}
          ${scenTable}
          ${amb ? `<p class="muted dd-small">${esc(d.ambitious.note[state.lang])} ${esc(t('ddAmbPeak', nf(amb.netMMboe, 0), pct(amb.shareNet * 100, 0), nf(amb.peakGrossKboed, 0), nf(amb.peakKboed, 0), amb.peakYear, pct(amb.decline * 100, 1)))}</p>` : ''}
          ${multiples}
        </div>
      </div>
      ${hasPrice ? `<div class="card section-gap"><div class="card-head"><h2>${t('ddH_sens')}</h2><span class="muted">${t('ddSensSubT', nf(baseline, 2))}</span></div>${intro('ddL_sens')}${sensTable}</div>` : ''}
      <div class="card section-gap">
        <div class="card-head"><h2>${t('ddH_stakes')}</h2><span class="muted">${t('ddStakesSub', year)}</span></div>
        ${intro('ddL_stakes')}
        ${ddStakeTable(m.items, base.per, year, r)}
        ${ddFindTable(base.perFind, year, r)}
        ${ddProspectTable(m.prospects)}
        ${m.otherValueUsdM && m.otherNote ? `<p class="muted dd-small">${esc(m.otherNote[state.lang] || m.otherNote.nb)}: <strong>${m.otherValueUsdM < 0 ? '−' : '+'}${money(Math.abs(m.otherValueUsdM))}</strong></p>` : ''}
      </div>
      ${ddGlossaryCard()}`;
    bindDealViews(el, d);
    $$('.ref-mark', el).forEach((b) => b.addEventListener('click', () => { const x = document.getElementById(b.dataset.ref); if (x) { x.open = true; x.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }));
    if (!window.Chart) return;
    drawDealDcf($('#c-dd'), year, r, [{ label: '', rows: base.rows, color: COLORS.gas }], price, up ? up.rows : null);
    charts.push(new Chart($('#c-dd-brent'), {
      data: { labels: curve.map((c) => c[0]), datasets: [
        { type: 'line', label: t('ddColValue'), data: curve.map((c) => toCur(c[1])), borderColor: COLORS.accent, backgroundColor: COLORS.accentSoft, fill: true, borderWidth: 2.5, pointRadius: 3, tension: 0.2 },
        ...(hasPrice ? [{ type: 'line', label: t('ddPriceLine'), data: curve.map(() => toCur(price)), borderColor: COLORS.oil, borderDash: [6, 4], borderWidth: 2, pointRadius: 0 }] : []),
      ] },
      options: { maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
        scales: { x: { grid: { display: false }, title: { display: true, text: 'Brent (USD/bbl)' } }, y: { ticks: { callback: (x) => nf(x) }, title: { display: true, text: `${state.cur} ${t('mn')}` } } },
        plugins: { tooltip: { callbacks: { title: (c) => `Brent $${c[0].label}`, label: (c) => `${c.dataset.label}: ${money(c.raw / (state.cur === 'NOK' ? state.a.usdnok : 1))}` } } } },
    }));
  }

  // Cash-flow chart: yearly after-tax cash flow bars (actual vs forecast) and cumulative PV lines, optional price line
  function drawDealDcf(canvas, year, r, series, price, upRows) {
    if (!canvas) return;
    const yrs = new Set(); series.forEach((s) => s.rows.forEach((x) => yrs.add(x.year))); if (upRows) upRows.forEach((x) => yrs.add(x.year));
    const labels = [...yrs].sort((a, b) => a - b);
    const cumLine = (rows) => { const mp = new Map(rows.map((x) => [x.year, x])); let c = 0; return labels.map((y) => { const x = mp.get(y); if (x) c += V.pvCash(x.fcf, x.tax, y - year + 0.5, r); return toCur(c); }); };
    const datasets = [];
    const palette = [COLORS.gas, COLORS.oil];
    const barSeries = {}; // dataset index → series, for the hover text on negative bars
    series.forEach((s, i) => {
      barSeries[datasets.length] = s;
      const mp = new Map(s.rows.map((x) => [x.year, x]));
      const c = s.color || palette[i % 2];
      datasets.push({ type: 'bar', label: s.label ? `${s.label} · ${t('fcf')}` : t('fcf'), data: labels.map((y) => (mp.has(y) ? toCur(mp.get(y).fcf) : null)), yAxisID: 'y', order: 3, borderRadius: 2,
        backgroundColor: labels.map((y) => { const x = mp.get(y); if (!x) return 'transparent'; if (x.fcf < 0) return color(COLORS.neg, x.hist ? 0.9 : 0.45); return color(c, x.hist ? 0.95 : 0.42); }),
        borderColor: labels.map((y) => { const x = mp.get(y); return x && !x.hist ? c : 'transparent'; }), borderWidth: 1 });
      datasets.push({ type: 'line', label: s.label ? `${s.label} · ${t('ddCumPv')}` : t('ddCumPv'), data: cumLine(s.rows), borderColor: series.length > 1 ? c : COLORS.accent, borderWidth: 2.5, pointRadius: 0, tension: 0.2, yAxisID: 'y1', order: 1 });
    });
    if (upRows) datasets.push({ type: 'line', label: t('ddCumPvUp'), data: cumLine(upRows), borderColor: COLORS.accent, borderDash: [3, 3], borderWidth: 2, pointRadius: 0, tension: 0.2, yAxisID: 'y1', order: 1 });
    if (price != null) datasets.push({ type: 'line', label: t('ddPriceLine'), data: labels.map(() => toCur(price)), borderColor: COLORS.oil, borderDash: [6, 4], borderWidth: 2, pointRadius: 0, yAxisID: 'y1', order: 2 });
    const last = state.data.lastFullYear;
    charts.push(new Chart(canvas, {
      data: { labels, datasets },
      options: { maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
        scales: { x: { grid: { display: false }, ticks: yearTicks() },
          y: { ticks: { callback: (x) => nf(x) }, title: { display: true, text: `${t('fcf')} (${state.cur} ${t('mn')})` } },
          y1: { position: 'right', grid: { display: false }, ticks: { callback: (x) => nf(x) }, title: { display: true, text: `${t('ddCumPv')} (${state.cur} ${t('mn')})` } } },
        plugins: { tooltip: { callbacks: { title: (c) => `${c[0].label}${+c[0].label <= last ? ` · ${t('ddHist')}` : ` · ${t('ddFc')}`}`, label: (c) => (c.raw == null ? null : `${c.dataset.label}: ${nf(c.raw, 0)}`),
          afterLabel: (c) => { const s = barSeries[c.datasetIndex]; if (!s) return []; const i = s.rows.findIndex((x) => x.year === +c.label); return i < 0 ? [] : negCfLines(cfEnd(s.rows, i), (x) => `${nf(toCur(x), 0)} ${t('mn')} ${state.cur}`); } } } } },
    }));
  }

  // ---------- Danish deal page (Vår–BlueNord): BlueNord's 36.8 % of the DUC, valued live with Danish tax ----------
  // Model: V.valueDuc (valuation.js) on public/data/duc.json. Value from closing (1 January 2027), at the assumptions bar,
  // against the enterprise value paid. Synergies: announced low end, spread over 2027–2032 (deal-metrics.json).
  function viewDucDetail(el, d, m) {
    if (!state.duc) {
      el.innerHTML = ddHeader(d) + `<div class="loading">${t('loading')}</div>`;
      fetch(dataUrl('duc.json')).then((x) => (x.ok ? x.json() : null)).then((j) => { state.duc = j || false; if (location.hash.startsWith('#/deal/' + d.id)) route({ keepScroll: true }); }).catch(() => { state.duc = false; });
      return;
    }
    const D = state.duc, Dl = D.deal, from = Dl.closingYear, r = state.a.discount;
    const cpiMap = new Map(state.hist.cpi); const cpi2017f = cpiMap.get(state.hist.cpiBaseYear) / cpiMap.get(2017);
    const val = (a, o = {}) => V.valueDuc(D, { ...state.a, ...(a || {}) }, { cpi2017f, from, ...o });
    const synRows = (m.synergy && m.synergy.rows) || [];
    const synPvAt = (rate) => synRows.reduce((s, [y, v]) => s + v * Math.pow(1 + rate, -(y - from + 0.5)), 0);
    const base = val(); const ext = val(null, { ext: true });
    const synPv = synPvAt(r);
    const price = Dl.evUsdM;
    // Best estimate: the licence extension to 2050 weighted by its probability
    const pExt = D.extensionProbability || 0; const blend = (b, e) => b.npv + pExt * (e.npv - b.npv);
    const V0 = blend(base, ext), Vs = V0 + synPv;
    const baseline = state.dealMetrics.baseline, typ = state.dealMetrics.typical;
    const Vtyp = Vs * baseline, vsTyp = price / Vtyp - 1;
    // Paid mainly in Vår shares: the price in Vår's own currency (Vår's model value per dollar of market value, from the build)
    const SD = m.shareDeal || { k: 1, varModelUsdM: 0, varMarketEvUsdM: 0 }; const ccy = price * SD.k / Vs;
    // buyer's real return and break-even Brent at 8 % (gas moving in proportion, flat)
    const npvAt = (rate, extra) => blend(val({ discount: rate, ...(extra || {}) }), val({ discount: rate, ...(extra || {}) }, { ext: true })) + synPvAt(rate);
    const bis = (f, lo, hi, n = 36) => { if (f(lo) * f(hi) > 0) return null; for (let k = 0; k < n; k++) { const mid = (lo + hi) / 2; if (f(lo) * f(mid) <= 0) hi = mid; else lo = mid; } return (lo + hi) / 2; };
    // Share deal: return and break-even on the price in Vår's own currency (price × Vår's model/market multiple)
    const pEff = m.shareDeal ? price * m.shareDeal.k : price;
    const irr = bis((x) => npvAt(x) - pEff, -0.15, 1.5);
    const flatAt = (b) => ({ brent: b, gasEur: state.a.gasEur * b / state.a.brent, gasDecline: false });
    const be8 = bis((b) => npvAt(DD_BE_RATE, flatAt(b)) - pEff, 20, 300, 28);
    const pctTxt = (v) => (v == null ? '–' : v >= 1.5 ? '> 150 %' : pct(v * 100, 1));
    const usdTxt = (v) => `USD ${v >= 1000 ? nf(v / 1000, 2) + ' ' + t('bn') : nf(v, 0) + ' ' + t('mn')}`;

    // Forward curve at announcement (ECB, futures 19 Aug 2026): 2026–2028, flat after
    const fo = state.futures && state.futures.oil.series.find((s) => s.id === 'ecb'), fg = state.futures && state.futures.gas.series.find((s) => s.id === 'ecb');
    const fwdPath = fo && fg ? (y) => { const pick = (s) => { const p = s.points.filter((q) => q[0] <= Math.max(y, s.points[0][0])); return (p[p.length - 1] || s.points[s.points.length - 1])[1]; }; return { brent: pick(fo), gasEur: pick(fg) }; } : null;
    const scen = [
      ['low', `${t('ddDeckLow')} ($${DD_DECKS.low.brent} / ${fmtGas(DD_DECKS.low.gasEur)})`, val({ ...DD_DECKS.low, gasDecline: false })],
      ['base', `${t('ddDeckBase')} ($${nf(state.a.brent)} / ${fmtGas(state.a.gasEur)}${state.a.gasDecline ? ' →' : ''})`, base],
      ['high', `${t('ddDeckHigh')} ($${DD_DECKS.high.brent} / ${fmtGas(DD_DECKS.high.gasEur)})`, val({ ...DD_DECKS.high, gasDecline: false })],
      ...(fwdPath ? [['fwd', t('ducDeckFwd'), val(null, { path: fwdPath })]] : []),
      ['ext', t('ducDeckExt'), ext],
      ...(fwdPath ? [['fwdext', t('ducDeckFwdExt'), val(null, { path: fwdPath, ext: true })]] : []),
    ];

    const kpis = `<div class="kpis k6 dd-kpis">
        <div class="kpi"><div class="l">${t('ducKpiPaid')}${tipBtn(t('ducT_paid'))}</div><div class="v">${money(price)}</div><div class="s">${t('ducKpiPaidSub', usdTxt(Dl.equityUsdM), usdTxt(Dl.adjNibdUsdM))}</div></div>
        <div class="kpi"><div class="l">${t('ducKpiValue')}${tipBtn(t('ducT_value'))}</div><div class="v">${money(V0)}</div><div class="s">${t('ducKpiValueSub', from, pct(r * 100, 0))}</div></div>
        <div class="kpi"><div class="l">${t('ducKpiSyn')}${tipBtn(t('ducT_syn'))}</div><div class="v">${money(Vs)}</div><div class="s">${t('ducKpiSynSub', money(synPv))}</div></div>
        <div class="kpi hl"><div class="l">${t('ducKpiCcy')}${tipBtn(t('ducT_ccy'))}</div><div class="v ${gainCls(-(ccy - 1))}">${ccy >= 1 ? '+' : '−'}${pct(Math.abs(ccy - 1) * 100, 0)}</div><div class="s">${t('ducKpiCcySub', nf(price / Vs, 2), nf(1 / SD.k, 2))}</div></div>
        <div class="kpi"><div class="l">${t('ddKpiIrr')}${tipBtn(t('ddT_irr', pct(r * 100, 0)))}</div><div class="v">${irr == null ? t('ddIrrNone') : irr < 0 ? t('ducIrrNeg') : pctTxt(irr)}</div><div class="s">${m.shareDeal ? t('ducCcyOn') : t('ddKpiIrrSub')}${typ && typ.irr != null ? ` · ${t('ddTypicalIrr', pct(typ.irr * 100, 1))}` : ''}</div></div>
        <div class="kpi"><div class="l">${t('ducKpiBe')}${tipBtn(t('ducT_be'))}</div><div class="v">${be8 == null ? '> $300' : '$' + nf(be8, 0)}</div><div class="s">${t('ducKpiBeSub')}${m.shareDeal ? ' · ' + t('ducCcyOn') : ''}${typ && typ.be8 ? ` · ${t('ducTypicalBe', nf(typ.be8, 0))}` : ''}</div></div>
      </div>`;

    // Transaction: from equity value to enterprise value
    const lineRow = (k, v, cls = '') => `<tr class="${cls}"><td>${k}</td><td class="r num">${v}</td></tr>`;
    const deal = `<div class="card section-gap">
        <div class="card-head"><h2>${t('ducH_deal')}</h2><span class="muted">${t('ducDealSub')}</span></div>
        ${intro('ducL_deal')}
        <div class="grid g-2 duc-two">
          <div class="tbl-wrap"><table class="duc-tbl"><tbody>
            ${lineRow(t('ducShares', nf(Dl.newShares, 1), nf(Dl.perShare.shares, 4)), money(Dl.equityUsdM - Dl.cashUsdM))}
            ${lineRow(t('ducCash', nf(Dl.perShare.cashNok, 2)), money(Dl.cashUsdM))}
            ${lineRow(`<strong>${t('ducEquity')}</strong>`, `<strong>${money(Dl.equityUsdM)}</strong>`, 'tot')}
            ${lineRow(t('ducNibd'), money(Dl.nibdUsdM))}
            ${lineRow(t('ducHybrid'), money(Dl.hybridUsdM))}
            ${lineRow(t('ducQ2Div'), money(Dl.q2DividendUsdM))}
            ${lineRow(`<strong>${t('ducEv')}</strong>`, `<strong>${money(price)}</strong>`, 'tot')}
          </tbody></table></div>
          <dl class="dd-list">
            <div><dt>${t('ducPerBoe')}</dt><dd>USD ${nf(price / m.remMmboe, 1)}</dd></div>
            <div><dt>${t('ducPerFlowing')}</dt><dd>USD ${nf(price * 1e3 / ((Dl.prodGuide2026[0] + Dl.prodGuide2026[1]) / 2), 0)} <span class="muted">(${t('ducPerFlowingSub', nf((Dl.prodGuide2026[0] + Dl.prodGuide2026[1]) / 2, 1))})</span></dd></div>
            <div><dt>${t('ducOwnership')}</dt><dd>9,05 %</dd></div>
            <div><dt>${t('ducSynAnn')}</dt><dd>USD ${Dl.synergiesUsdM[0]}–${Dl.synergiesUsdM[1]} ${t('mn')}</dd></div>
            <div><dt>${t('ducClosing')}</dt><dd>${t('ducClosingV')}</dd></div>
          </dl>
        </div>
        <p class="muted dd-small">${esc(t('ducDealNote'))}</p>
      </div>`;

    // The DUC: hubs and projects
    const P = base.profile;
    const totalRem = P.hubs.reduce((s, h) => s + h.rem2p, 0) + P.projects.filter((p) => !p.contingent).reduce((s, p) => s + p.rem2p, 0);
    const hubs = `<div class="card section-gap">
        <div class="card-head"><h2>${t('ducH_assets')}</h2><span class="muted">${t('ducAssetsSub', nf(D.share, 1))}</span></div>
        ${intro('ducL_assets')}
        <div class="tbl-wrap"><table class="duc-hub-tbl"><thead><tr><th>${t('ducColHub')}</th><th class="r">${t('ducCol2p')}</th><th class="r col-1p">${t('ducCol1p')}</th><th class="r">${t('ducColProd')}</th><th class="r col-liq">${t('ducColLiq')}</th><th class="r col-dec">${t('ducColDecl')}</th></tr></thead><tbody>
          ${P.hubs.map((h) => `<tr><td><strong>${esc(h.name)}</strong><span class="muted small duc-fields">${esc(h.fields.join(', '))}</span><span class="muted small duc-role">${esc(h.role[state.lang] || h.role.nb)}</span></td><td class="r">${nf(h.rem2p, 1)}</td><td class="r col-1p">${nf(h.rem1p, 1)}</td><td class="r">${nf(h.h1_2026, 1)}</td><td class="r col-liq">${pct(h.liquidsShare * 100, 0)}</td><td class="r col-dec">${pct(h.decline * 100, 1)}</td></tr>`).join('')}
          ${P.projects.map((p) => `<tr class="duc-proj"><td>${esc(state.lang === 'en' && p.nameEn ? p.nameEn : p.name)} <span class="tag">${p.contingent ? t('ducProj2c', pct(p.risk * 100, 0), p.start) : t('ducProjStart', p.start)}</span></td><td class="r">${nf(p.rem2p, 1)}</td><td class="r col-1p">${nf(p.rem1p, 1)}</td><td class="r">${t('ducProjPeak', nf(p.first, 1))}</td><td class="r col-liq">${pct(p.liquidsShare * 100, 0)}</td><td class="r col-dec">${pct(p.decline * 100, 0)}</td></tr>`).join('')}
          <tr class="tot"><td><strong>${t('ducTotal')}</strong></td><td class="r"><strong>${nf(totalRem, 1)}</strong></td><td class="r col-1p">${nf([...P.hubs, ...P.projects.filter((p) => !p.contingent)].reduce((s, h) => s + (h.rem1p || 0), 0), 1)}</td><td class="r"><strong>${nf(Dl.prodH1_2026, 1)}</strong></td><td class="r col-liq">${pct((P.hubs.reduce((s, h) => s + h.rem2p * h.liquidsShare, 0) + P.projects.filter((p) => !p.contingent).reduce((s, p) => s + p.rem2p * p.liquidsShare, 0)) / totalRem * 100, 0)}</td><td class="col-dec"></td></tr>
        </tbody></table></div>
        <p class="muted dd-small">${esc(t('ducAssetsNote', D.partners.map(([n, s]) => `${n} ${nf(s, 1)} %`).join(', '), nf(D.resources2c, 1)))}</p>
        <div class="chart-box duc-chart"><canvas id="c-duc-prod"></canvas></div>
      </div>`;

    // Danish tax: present values and the government take
    const pvRow = (k) => base.rows.filter((x) => x.year >= from).reduce((s, x) => s + x[k] * Math.pow(1 + r, -(x.year - from + 0.5)), 0);
    const pvTaxRow = (k) => base.rows.filter((x) => x.year >= from).reduce((s, x) => s + x[k] * Math.pow(1 + r, -(x.year - from + 0.5 + V.TAX_LAG)), 0);
    const pv = { rev: pvRow('rev'), opex: pvRow('opex'), capex: pvRow('capex'), abex: pvRow('abex'), ct: pvTaxRow('ct'), hct: pvTaxRow('hct'), sur: pvTaxRow('sur'), refund: pvTaxRow('refund') };
    const pre = pv.rev - pv.opex - pv.capex - pv.abex; const taxPv = pv.ct + pv.hct + pv.sur - pv.refund;
    const tax = `<div class="card section-gap">
        <div class="card-head"><h2>${t('ducH_tax')}</h2><span class="muted">${t('ducTaxSub', from, pct(r * 100, 0))}</span></div>
        ${intro('ducL_tax')}
        <div class="grid g-2 duc-two">
          <div class="tbl-wrap"><table class="duc-tbl"><tbody>
            ${lineRow(t('ducPvRev'), money(pv.rev))}
            ${lineRow(t('ducPvOpex'), '−' + money(pv.opex))}
            ${lineRow(t('ducPvCapex'), '−' + money(pv.capex))}
            ${lineRow(t('ducPvAbex'), '−' + money(pv.abex))}
            ${lineRow(`<strong>${t('ducPvPre')}</strong>`, `<strong>${money(pre)}</strong>`, 'tot')}
            ${lineRow(t('ducPvCt'), '−' + money(pv.ct))}
            ${lineRow(t('ducPvHct'), '−' + money(pv.hct))}
            ${pv.sur > 0.5 ? lineRow(t('ducPvSur'), '−' + money(pv.sur)) : ''}
            ${lineRow(t('ducPvRefund'), '+' + money(pv.refund))}
            ${lineRow(`<strong>${t('ducPvPost')}</strong>`, `<strong>${money(V0)}</strong>`, 'tot')}
          </tbody></table></div>
          <div>
            <dl class="dd-list">
              <div><dt>${t('ducTake')}</dt><dd><strong>${pct(taxPv / pre * 100, 0)}</strong></dd></div>
              <div><dt>${t('ducKeep')}</dt><dd>${pct(V0 / pre * 100, 0)} <span class="muted">(${t('ducKeepNo')})</span></dd></div>
              <div><dt>${t('ducNoTax')}</dt><dd>${money(0.22 * pre)}</dd></div>
            </dl>
            <ul class="fut-points duc-rules">${t('ducRules')}</ul>
          </div>
        </div>
      </div>`;

    // Scenarios and sensitivity to the discount rate
    const scenTbl = `<div class="tbl-wrap"><table class="dd-tbl"><thead><tr><th>${t('ddDeck')}</th><th class="r num">${t('ducColDuc')}</th><th class="r num">${t('ducColWithSyn')}</th><th class="r num">${t('ducColVsPrice')}</th></tr></thead><tbody>
      ${scen.map(([k, label, v]) => { const w = v.npv + synPv; return `<tr class="${k === 'base' ? 'hl' : ''}"><td>${esc(label)}</td><td class="r num">${money(v.npv)}</td><td class="r num">${money(w)}</td><td class="r num ${gainCls(w - price)}">${signed(w - price)}</td></tr>`; }).join('')}
      </tbody></table></div>`;
    const rateTbl = `<div class="tbl-wrap"><table class="dd-tbl"><thead><tr><th>${t('ducColRate')}</th>${DD_RATES.map((x) => `<th class="r num">${pct(x * 100, 0)}</th>`).join('')}</tr></thead><tbody>
      <tr><td>${t('ducColWithSyn')}</td>${DD_RATES.map((x) => `<td class="r num">${money(npvAt(x))}</td>`).join('')}</tr>
      <tr><td>${t('ducColVsPrice')}</td>${DD_RATES.map((x) => { const g = npvAt(x) - price; return `<td class="r num ${gainCls(g)}">${signed(g)}</td>`; }).join('')}</tr>
      </tbody></table></div>`;
    const scenCard = `<div class="grid section-gap">
        <div class="card"><div class="card-head"><h2>${t('ddH_scen')}</h2><span class="muted">${t('ddScenSub')} (${pct(r * 100, 0)})</span></div>${intro('ducL_scen')}${scenTbl}<div class="section-gap">${rateTbl}</div></div>
      </div>
      <div class="grid g-2 section-gap">
        <div class="card"><div class="card-head"><h2>${t('ddH_dcf')}</h2><span class="muted">${t('ducCfSub', from)}</span></div><div class="chart-box"><canvas id="c-dd"></canvas></div></div>
        <div class="card"><div class="card-head"><h2>${t('ddH_brent')}</h2><span class="muted">${t('ddBrentSub')}</span></div><div class="chart-box"><canvas id="c-dd-brent"></canvas></div></div>
      </div>`;

    const method = `<div class="card section-gap">
        <div class="card-head"><h2>${t('ducH_method')}</h2></div>
        <ul class="fut-points">${t('ducMethod', { opex: nf(D.costs.opexFixed2027, 0), tariff: nf(D.costs.tariffPerBoe, 1), abex: nf(D.costs.abexNominal.reduce((s, x) => s + x[2], 0) / 1000, 2), abexD: nf(D.costs.abexDiscounted / 1000, 2), loss: D.tax.hctLossValue2025, mwh: nf(D.mwhPerBoeGas, 2) })}</ul>
        <p class="muted dd-small">${t('ddAdjSources')}: ${D.sources.map(([n, u], i) => `<a href="${esc(u)}" target="_blank" rel="noopener" title="${esc(n)}">${i + 1}</a>`).join(', ')}</p>
      </div>`;

    const ccyCard = m.shareDeal ? `<div class="card section-gap">
        <div class="card-head"><h2>${t('ducH_ccy')}</h2><span class="muted">${t('ducCcySub')}</span></div>
        ${intro('ducL_ccy')}
        <div class="tbl-wrap"><table class="dd-tbl"><thead><tr><th></th><th class="r num">${t('ducCcyMarket')}</th><th class="r num">${t('ducCcyModel')}</th><th class="r num">${t('ducCcyMult')}</th></tr></thead><tbody>
          <tr><td>${t('ducCcyVar')}</td><td class="r num">${money(SD.varMarketEvUsdM)}</td><td class="r num">${money(SD.varModelUsdM)}</td><td class="r num">${nf(1 / SD.k, 2)}×</td></tr>
          <tr class="hl"><td>${t('ducCcyBn')}</td><td class="r num">${money(price)}</td><td class="r num">${money(Vs)}</td><td class="r num">${nf(price / Vs, 2)}×</td></tr>
        </tbody></table></div>
        <p class="dd-small">${t('ducCcyRes', nf(ccy, 2))}</p>
        <p class="muted dd-small">${t('ducCcyNote', nf(price / Vs / baseline, 2))}</p>
      </div>` : '';
    el.innerHTML = ddHeader(d) + ddConclusion(d) + kpis + deal + ccyCard + hubs + tax + scenCard + method + ddGlossaryCard();
    $$('.ref-mark', el).forEach((b) => b.addEventListener('click', () => { const x = document.getElementById(b.dataset.ref); if (x) { x.open = true; x.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }));
    if (!window.Chart) return;
    // Production by hub (kboe/d, net), the approved projects together; the licence extension as a dashed total line
    const yrs = ext.rows.filter((x) => x.producing).map((x) => x.year);
    const hubColor = { tyra: COLORS.gas, halfdan: COLORS.mixed, dan: COLORS.oil, gorm: COLORS.ngl };
    const series = [...P.hubs.map((h) => ({ label: h.name, c: hubColor[h.id] || COLORS.text, f: (row) => (row ? row.byHub[h.id] || 0 : 0) })),
      { label: t('ducProjects'), c: COLORS.accent, f: (row) => (row ? P.projects.reduce((s, p) => s + (row.byHub[p.id] || 0), 0) : 0) }];
    const baseBy = new Map(base.rows.map((x) => [x.year, x])); const extBy = new Map(ext.rows.map((x) => [x.year, x]));
    charts.push(new Chart($('#c-duc-prod'), {
      data: { labels: yrs, datasets: [
        ...series.map((s) => ({ type: 'bar', label: s.label, data: yrs.map((y) => { const row = baseBy.get(y); return row && row.producing ? s.f(row) / 0.365 : null; }), backgroundColor: color(s.c, 0.8), stack: 'p', borderWidth: 0 })),
        { type: 'line', label: t('ducExtLine'), data: yrs.map((y) => { const row = extBy.get(y); return row ? row.q / 0.365 : null; }), borderColor: COLORS.text, borderDash: [5, 4], borderWidth: 1.8, pointRadius: 0, tension: 0.2 },
      ] },
      options: { maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
        scales: { x: { stacked: true, grid: { display: false }, ticks: yearTicks() }, y: { stacked: true, beginAtZero: true, title: { display: true, text: t('kboed') }, ticks: { callback: (x) => nf(x) } } },
        plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } }, tooltip: { callbacks: { label: (c) => (c.raw == null ? null : `${c.dataset.label}: ${nf(c.raw, 1)} ${t('kboed')}`) } } } },
    }));
    const cfRows = base.rows.filter((x) => x.year >= from).map((x) => ({ year: x.year, fcf: x.fcf + (synRows.find(([y]) => y === x.year) || [0, 0])[1], tax: x.tax, hist: false, q: x.q, rev: x.rev, opex: x.opex, capex: x.capex, abex: x.abex, dk: true }));
    drawDealDcf($('#c-dd'), from, r, [{ label: '', rows: cfRows, color: COLORS.gas }], price, null);
    const curve = [40, 50, 60, 70, 80, 90, 100, 110, 120].map((b) => [b, npvAt(r, flatAt(b))]);
    charts.push(new Chart($('#c-dd-brent'), {
      data: { labels: curve.map((c) => c[0]), datasets: [
        { type: 'line', label: t('ducColWithSyn'), data: curve.map((c) => toCur(c[1])), borderColor: COLORS.accent, backgroundColor: COLORS.accentSoft, fill: true, borderWidth: 2.5, pointRadius: 3, tension: 0.2 },
        { type: 'line', label: t('ducPriceLine'), data: curve.map(() => toCur(price)), borderColor: COLORS.oil, borderDash: [6, 4], borderWidth: 2, pointRadius: 0 },
      ] },
      options: { maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
        scales: { x: { grid: { display: false }, title: { display: true, text: 'Brent (USD/bbl)' } }, y: { ticks: { callback: (x) => nf(x) }, title: { display: true, text: `${state.cur} ${t('mn')}` } } },
        plugins: { tooltip: { callbacks: { title: (c) => `Brent $${c[0].label}`, label: (c) => `${c.dataset.label}: ${money(c.raw / (state.cur === 'NOK' ? state.a.usdnok : 1))}` } } } },
    }));
  }

  // Swaps: each leg is a package one party gives (plus any cash it pays). Net for party P = received − given.
  function viewSwapDetail(el, d, m) {
    const year = m.year, r = state.a.discount;
    const upOv = ddUpsideOv(d);
    const cf = ddCpiF(year);
    const parties = [...new Set(m.legs.flatMap((l) => [l.from, l.to]))];
    const legCalc = (deck, ov) => m.legs.map((l) => { const p = ddPackage(Object.assign([...l.items], { finds: l.finds || [], baseOv: ddSanctionedOv(d), estDisc: m.estDisc || [], extra: (l.prospectsValueUsdM || 0) + (l.otherUsdM || 0) }), year, deck, ov); return { l, rows: p.rows, per: p.per, perFind: p.perFind, cash: (l.cash || 0) * cf }; });
    const netFor = (legs, party, rate = r) => legs.reduce((s, x) => { const v = ddPv(x.rows, year, rate) + x.cash; return s + (x.l.to === party ? v : 0) - (x.l.from === party ? v : 0); }, 0);
    const base = legCalc(null);
    const thenDeck = ddDeckThen(year);
    const decks = [['low', DD_DECKS.low, `${t('ddDeckLow')} ($${DD_DECKS.low.brent} / ${fmtGas(DD_DECKS.low.gasEur)})`], ['base', null, `${t('ddDeckBase')} ($${nf(state.a.brent)} / ${fmtGas(state.a.gasEur)})`], ['high', DD_DECKS.high, `${t('ddDeckHigh')} ($${DD_DECKS.high.brent} / ${fmtGas(DD_DECKS.high.gasEur)})`]];
    if (thenDeck) decks.push(['then', thenDeck, `${t('ddDeckThen', year)} ($${nf(thenDeck.brent)} / ${fmtGas(thenDeck.gasEur)})`]);
    const scen = decks.map(([k, deck, label]) => ({ k, label, legs: k === 'base' ? base : legCalc(deck) }));
    if (upOv) scen.push({ k: 'up', label: t('ddDeckUp'), legs: legCalc(null, upOv) });
    const [A, B] = parties;
    const netA = netFor(base, A);
    const winner = Math.abs(netA) < 0.02 * Math.max(1, ...base.map((x) => Math.abs(ddPv(x.rows, year, r) + x.cash))) ? null : netA > 0 ? A : B;
    const legValue = (x) => ddPv(x.rows, year, r);
    const kpis = `<div class="kpis dd-kpis">
      ${base.map((x) => `<div class="kpi"><div class="l">${esc(t('ddSwapGives', x.l.from))}</div><div class="v">${money(legValue(x) + x.cash)}</div><div class="s">${esc(x.l.items.map((i) => `${i.field} ${nf(i.share, i.share % 1 ? 2 : 0)} %`).join(', '))}${x.cash ? ` + ${t('ddCash').toLowerCase()} ${money(x.cash)}` : ''}</div></div>`).join('')}
      ${parties.map((p) => { const n = netFor(base, p); return `<div class="kpi ${p === winner ? 'hl' : ''}"><div class="l">${esc(t('ddNet', p))}</div><div class="v ${gainCls(n)}">${signed(n)}</div><div class="s">${t('ddSwapKpiSub')}</div></div>`; }).join('')}
    </div>`;
    const sideCard = (p) => {
      const gets = base.filter((x) => x.l.to === p), gives = base.filter((x) => x.l.from === p);
      const line = (x) => `${x.l.items.map((i) => `<a href="#/felt/${i.slug}">${esc(i.field)}</a> ${nf(i.share, i.share % 1 ? 2 : 0)} %`).join(', ')}`;
      const rowsH = (arr, sign) => arr.map((x) => `<div><dt>${line(x)}</dt><dd>${sign}${money(legValue(x))}</dd></div>${x.cash ? `<div><dt>${t('ddCash')}</dt><dd>${sign}${money(x.cash)}</dd></div>` : ''}${x.l.note ? `<div class="dd-note"><dt>${t('ddLegNote')}</dt><dd class="muted">${esc(typeof x.l.note === 'object' ? x.l.note[state.lang] : x.l.note)}</dd></div>` : ''}`).join('');
      const n = netFor(base, p);
      return `<div class="card dd-side"><div class="card-head"><h2>${esc(p)}</h2></div>
        <dl class="dd-list">${rowsH(gets, '+')}${rowsH(gives, '−')}<div class="dd-tot"><dt>${esc(t('ddNet', p))}</dt><dd class="${gainCls(n)}">${signed(n)}</dd></div></dl></div>`;
    };
    const scenTable = `<div class="tbl-wrap"><table class="tbl dd-tbl">
      <thead><tr><th>${t('ddDeck')}</th>${m.legs.map((l) => `<th class="r num">${esc(t('ddSwapGives', l.from))}</th>`).join('')}${parties.map((p) => `<th class="r num">${esc(t('ddNet', p))}</th>`).join('')}</tr></thead>
      <tbody>${scen.map((s) => `<tr class="${s.k === 'base' ? 'hl' : ''}"><td>${esc(s.label)}</td>${s.legs.map((x) => `<td class="r num">${money(ddPv(x.rows, year, r) + x.cash)}</td>`).join('')}${parties.map((p) => { const n = netFor(s.legs, p); return `<td class="r num ${gainCls(n)}">${signed(n)}</td>`; }).join('')}</tr>`).join('')}</tbody>
    </table></div>`;
    const sensTable = `<div class="tbl-wrap"><table class="tbl dd-tbl dd-sens">
      <thead><tr><th>${t('ddDeck')}</th>${DD_RATES.map((x) => `<th class="r num">${pct(x * 100, 0)}</th>`).join('')}</tr></thead>
      <tbody>${scen.map((s) => `<tr><td>${esc(s.label)}</td>${DD_RATES.map((x) => { const n = netFor(s.legs, A, x); return `<td class="r num ${gainCls(n)}">${signed(n)}</td>`; }).join('')}</tr>`).join('')}</tbody>
    </table></div>`;
    const text = winner ? t('ddSwapText', winner, money(Math.abs(netFor(base, winner))), winner) : t('ddSwapEven');
    // "In short" for a swap: who gave what, and who came out ahead
    const gaveTxt = (p) => listJoin(base.filter((x) => x.l.from === p).flatMap((x) => [...x.l.items.map(stakeTxt), ...(x.l.cash ? [t('ddP_cash', usdStated(x.l.cash))] : [])]));
    // Share mergers: a short summary of what each side's shareholders gave (field lists per side are in the tables)
    const plain = { list: [m.merger ? t('ddP_merger', A, B) : t('ddP_swap', A, gaveTxt(A), B, gaveTxt(B)), winner ? t('ddP_swapWin', winner, money(Math.abs(netFor(base, winner)))) : t('ddP_swapEven')], gauge: '' };
    el.innerHTML = ddHeader(d) + ddConclusion(d, plain) + `
      ${kpis}
      <p class="muted dd-small">${t('ddLive')}</p>
      ${intro('ddL_swapSides')}
      <div class="grid g-2">${parties.map(sideCard).join('')}</div>
      <div class="card section-gap"><p class="dd-lead" style="margin-top:0">${esc(text)}</p><p class="muted dd-small" style="margin-bottom:0">${t('ddSwapTax')}</p>
        ${d.upside ? d.upside.map((u) => `<p class="muted dd-small">${t('ddDeckUp')}: ${esc(u.label[state.lang])}</p>`).join('') : ''}${d.sanctioned ? d.sanctioned.map((u) => `<p class="muted dd-small dd-sanc">${t('ddSanctioned')}: ${esc(u.label[state.lang])}</p>`).join('') : ''}</div>
      <div class="card section-gap">
        <div class="card-head"><h2>${t('ddH_dcf')}</h2><span class="muted">${t('ddSwapDcfSub', year, pct(r * 100, 0))}</span></div>
        ${intro('ddL_dcfSwap')}
        <div class="chart-box" style="height:340px"><canvas id="c-dd"></canvas></div>
      </div>
      <div class="grid section-gap">
        <div class="card"><div class="card-head"><h2>${t('ddH_scen')}</h2><span class="muted">${t('ddScenSub')} (${pct(r * 100, 0)})</span></div>${scenTable}</div>
        <div class="card"><div class="card-head"><h2>${t('ddH_sens')}</h2><span class="muted">${esc(t('ddSensSubSwap', A))}</span></div>${intro('ddL_sensSwap')}${sensTable}</div>
      </div>
      <div class="card section-gap">
        <div class="card-head"><h2>${t('ddH_stakes')}</h2><span class="muted">${t('ddStakesSub', year)}</span></div>
        ${base.map((x) => ddStakeTable(x.l.items, x.per, year, r, t('ddSwapGives', x.l.from)) + ddFindTable(x.perFind, year, r) + ddProspectTable(x.l.prospects) + (x.l.otherUsdM ? `<p class="muted dd-small">${esc((x.l.otherNote || {})[state.lang] || '')}: <strong>${x.l.otherUsdM < 0 ? '−' : '+'}${money(Math.abs(x.l.otherUsdM))}</strong></p>` : '')).join('')}
      </div>
      ${ddGlossaryCard()}`;
    if (window.Chart) drawDealDcf($('#c-dd'), year, r, base.map((x) => ({ label: t('ddSwapGives', x.l.from), rows: x.rows })), null, null);
  }

  function viewMethod(el) {
    el.innerHTML = `<article class="prose"><div class="eyebrow">Feltverdi.no</div><h1>${t('methodTitle')}</h1>${window.FV_METHOD[state.lang]}</article>`;
  }
  function viewNotFound(el) { el.innerHTML = `<div class="empty">${t('notFound')} <a href="#/">${t('navHome')}</a></div>`; }

  // ---------- info tooltips (ⓘ icons) ----------
  // One floating tooltip for the whole app, positioned next to the hovered/focused icon (escapes table overflow).
  const tipEl = document.createElement('div');
  tipEl.className = 'fv-tooltip'; tipEl.setAttribute('role', 'tooltip'); tipEl.id = 'fv-tooltip'; tipEl.hidden = true;
  document.body.appendChild(tipEl);
  let tipFor = null;
  function showTip(btn) {
    tipFor = btn;
    tipEl.textContent = btn.dataset.tip;
    tipEl.hidden = false;
    btn.setAttribute('aria-describedby', 'fv-tooltip');
    const r = btn.getBoundingClientRect(), w = tipEl.offsetWidth, h = tipEl.offsetHeight, m = 10;
    let left = Math.min(Math.max(m, r.left + r.width / 2 - w / 2), window.innerWidth - w - m);
    let top = r.bottom + 8;
    if (top + h > window.innerHeight - m) top = r.top - h - 8;
    tipEl.style.left = left + 'px'; tipEl.style.top = top + 'px';
  }
  function hideTip() { if (tipFor) tipFor.removeAttribute('aria-describedby'); tipFor = null; tipEl.hidden = true; }
  document.addEventListener('mouseover', (e) => { const b = e.target.closest && e.target.closest('.info'); if (b) showTip(b); });
  document.addEventListener('mouseout', (e) => { const b = e.target.closest && e.target.closest('.info'); if (b && !b.contains(e.relatedTarget) && document.activeElement !== b) hideTip(); });
  document.addEventListener('focusin', (e) => { if (e.target.classList && e.target.classList.contains('info')) showTip(e.target); });
  document.addEventListener('focusout', (e) => { if (e.target.classList && e.target.classList.contains('info')) hideTip(); });
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('.info');
    if (b) { e.preventDefault(); e.stopPropagation(); if (tipFor === b && !tipEl.hidden) hideTip(); else showTip(b); } // touch: tap toggles
    else if (!tipEl.hidden) hideTip();
  }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hideTip(); });
  window.addEventListener('scroll', hideTip, { passive: true });

  // ---------- large numbers that fit their tiles ----------
  // Key figures stay on one line. Where a tile is too narrow (six tiles in a row, long values such as "NOK 261 mrd"),
  // the numbers in that row are made smaller – all to the same size, so the row stays even.
  const FIT_SEL = '.kpi .v, .life-grid .v';
  const FIT_MIN = 15;
  function fitNumbers(root = document) {
    const groups = new Map();
    for (const el of root.querySelectorAll(FIT_SEL)) {
      if (!el.offsetParent) continue;
      el.style.fontSize = '';
      const row = el.closest('.kpis, .life-grid') || el;
      if (!groups.has(row)) groups.set(row, []);
      groups.get(row).push(el);
    }
    for (const els of groups.values()) {
      let size = Math.min(...els.map((el) => parseFloat(getComputedStyle(el).fontSize)));
      const fits = () => els.every((el) => el.scrollWidth <= el.clientWidth + 0.5);
      for (const el of els) el.style.fontSize = size + 'px';
      while (!fits() && size > FIT_MIN) { size -= 1; for (const el of els) el.style.fontSize = size + 'px'; }
    }
  }
  let fitTimer;
  window.addEventListener('resize', () => { clearTimeout(fitTimer); fitTimer = setTimeout(() => fitNumbers(), 120); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => fitNumbers());

  // ---------- router ----------
  function route(opts = {}) {
    if (!state.data) return;
    const view = $('#view');
    const y = window.scrollY;
    const focusSel = opts.refocus;
    cleanup();
    refreshColors();
    const [, page, arg] = (location.hash || '#/').replace(/^#/, '').split('/');
    let nav = 'home';
    // Field and company pages are reached from Rangering (the Verdsett menu item is gone).
    if (page === 'felt') { nav = 'rank'; viewField(view, arg ? decodeURIComponent(arg) : state.lastField); }
    else if (page === 'selskap') { nav = 'rank'; viewCompany(view, arg ? decodeURIComponent(arg) : state.lastCompany); }
    else if (page === 'rangering') { nav = 'rank'; viewRank(view); }
    else if (page === 'funn' && arg) { nav = 'finds'; viewFind(view, decodeURIComponent(arg)); }
    else if (page === 'funn') { nav = 'finds'; viewFinds(view); }
    else if (page === 'futures') { nav = 'futures'; viewFutures(view); }
    else if (page === 'infrastruktur') { nav = 'infra'; viewInfra(view); }
    else if (page === 'metode') { nav = 'method'; viewMethod(view); }
    else if (page === 'historisk') { nav = 'hist'; viewHistory(view); }
    else if (page === 'wiki') { nav = 'wiki'; viewWiki(view, arg ? decodeURIComponent(arg) : null); }
    else if (page === 'deals') { nav = 'deals'; viewDeals(view, arg ? decodeURIComponent(arg) : null); }
    else if (page === 'deal') { nav = 'deals'; viewDealDetail(view, decodeURIComponent(arg || '')); }
    else if (!page) viewHome(view);
    else viewNotFound(view);
    $$('[data-nav]').forEach((a) => a.classList.toggle('active', a.dataset.nav === nav));
    $('.mnav-more').classList.toggle('active', sheetNavs.includes(nav)); // the page is in the "Mer" sheet
    setSheet(false);
    if (opts.keepScroll) window.scrollTo(0, y); else window.scrollTo(0, 0);
    if (restoreTo) requestAnimationFrame(tryRestore); // a refresh is still putting the reader back where they were
    if (focusSel) { const i = $(focusSel); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }
    fitNumbers();
    markScrollTables();
  }
  // Hide the deals ticker when scrolled down (with a small hysteresis so it doesn't flicker)
  const topBar = $('.top');
  let tickerHidden = false;
  const onScroll = () => {
    const y = window.scrollY;
    if (!tickerHidden && y > 40) { tickerHidden = true; topBar.classList.add('scrolled'); }
    else if (tickerHidden && y < 8) { tickerHidden = false; topBar.classList.remove('scrolled'); }
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  try { window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => route({ keepScroll: true })); } catch { /* old browsers */ }

  // ---------- scroll position kept across a refresh and the browser's Back and Forward ----------
  // The page draws its content after loading the data (and some parts – maps, price history – later still), so the
  // browser's own scroll restoration lands at the top. Instead the position is saved while scrolling – in the history
  // entry itself (history.state, so each visit to a page keeps its own place) and per page in sessionStorage (this tab
  // only) – and on a refresh or Back/Forward it is put back once the page is tall enough: retried as late content
  // arrives, for up to 6 seconds, and given up as soon as the reader scrolls, clicks or types. Following a link to a
  // new page creates a new history entry without a position, so that page starts at the top.
  const SCROLL_KEY = 'fv-scroll';
  let restoreTo = null; // { y, until } while a restore is pending
  try { if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; } catch { /* old browsers */ }
  const saveScroll = () => {
    if (restoreTo) return; // not while the old position is still being put back
    const y = Math.round(window.scrollY);
    try { history.replaceState({ ...(history.state || {}), fvY: y }, ''); } catch { /* rate-limited or blocked */ }
    try { sessionStorage.setItem(SCROLL_KEY, JSON.stringify({ hash: location.hash || '#/', y })); } catch { /* storage blocked */ }
  };
  let saveTimer;
  window.addEventListener('scroll', () => { clearTimeout(saveTimer); saveTimer = setTimeout(saveScroll, 150); }, { passive: true });
  window.addEventListener('pagehide', saveScroll);
  // A click that opens another page (a deal, a field) saves the position right away, before the page changes.
  window.addEventListener('click', () => { clearTimeout(saveTimer); restoreTo = null; saveScroll(); }, true);
  function tryRestore() {
    if (!restoreTo) return;
    if (Date.now() > restoreTo.until) { restoreTo = null; return; }
    window.scrollTo(0, restoreTo.y);
    // There: keep checking for a moment – hiding the deals ticker once scrolled shifts the page by its height.
    if (Math.abs(window.scrollY - restoreTo.y) < 2 && !restoreTo.settle) {
      restoreTo.settle = true; restoreTo.until = Math.min(restoreTo.until, Date.now() + 1200);
      [80, 250, 600, 1100].forEach((ms) => setTimeout(tryRestore, ms));
    }
  }
  const stopRestore = () => { restoreTo = null; };
  ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach((ev) => window.addEventListener(ev, stopRestore, { passive: true }));
  // Page changes: Back/Forward lands on a history entry with a saved position, which is put back; a new page has none.
  window.addEventListener('hashchange', () => {
    const y = history.state && history.state.fvY;
    restoreTo = y > 0 ? { y, until: Date.now() + 6000 } : null;
    route();
  });
  if (window.ResizeObserver) new ResizeObserver(() => tryRestore()).observe(document.body);
  try {
    const navEntry = performance.getEntriesByType('navigation')[0];
    const saved = JSON.parse(sessionStorage.getItem(SCROLL_KEY) || 'null');
    const y = history.state && history.state.fvY > 0 ? history.state.fvY : saved && saved.hash === (location.hash || '#/') ? saved.y : 0;
    if (navEntry && (navEntry.type === 'reload' || navEntry.type === 'back_forward') && y > 0) restoreTo = { y, until: Date.now() + 6000 };
  } catch { /* storage blocked */ }

  // ---------- boot ----------
  applyChrome();
  $('#view').innerHTML = `<div class="loading">${t('loading')}</div>`;
  load().then(() => { route(); tryRestore(); }).catch((e) => { console.error(e); $('#view').innerHTML = `<div class="empty">${t('loadError')}</div>`; });
})();
