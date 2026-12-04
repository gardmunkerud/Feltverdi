// Evaluates each deal in public/data/deals.json against Sodir data and writes public/data/deal-metrics.json.
// For every deal with an identifiable Norwegian asset package:
//  - stakes transferred (seller's field shares on the announcement date, Sodir licence history)
//  - net production the year before, Sodir remaining reserves at the time, Brent that year
//  - price multiples ($ per flowing boe/d, $ per boe of reserves, and $/boe as % of Brent)
//  - hindsight value: after-tax cash flow from the deal year (actual history + Feltverdi forecast),
//    real terms, discounted to the deal year at 8 % real; compared with the price in real terms.
// Usage: node scripts/evaluate-deals.js
const fs = require('fs');
const path = require('path');
const V = require('../public/js/valuation.js');

const root = path.join(__dirname, '..');
const raw = (f) => fs.readFileSync(path.join(root, 'data', 'raw', f), 'utf8').replace(/^﻿/, '');
function parseCsv(t) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(f); f = ''; if (row.length > 1) rows.push(row); row = []; }
    else f += c;
  }
  const [h, ...b] = rows; return b.map((r) => Object.fromEntries(h.map((k, i) => [k.trim(), (r[i] || '').trim()])));
}
const D = (s) => { if (!s) return null; const [d, m, y] = s.split('.').map(Number); return new Date(Date.UTC(y, m - 1, d)); };

const lic = parseCsv(raw('field_licensee_hst.csv'));
const has = (f) => fs.existsSync(path.join(root, 'data', 'raw', f));
const prl = has('licence_licensee_hst.csv') ? parseCsv(raw('licence_licensee_hst.csv')) : [];
const dsc = has('discovery.csv') ? parseCsv(raw('discovery.csv')) : [];
const wlb = parseCsv(raw('wellbore_exploration_all.csv'));
const fieldTbl = parseCsv(raw('field.csv'));
const resv = parseCsv(raw('field_reserves.csv'));
const data = JSON.parse(fs.readFileSync(path.join(root, 'public', 'data', 'fields.json'), 'utf8'));
const H = JSON.parse(fs.readFileSync(path.join(root, 'public', 'data', 'history.json'), 'utf8'));
const deals = JSON.parse(fs.readFileSync(path.join(root, 'public', 'data', 'deals.json'), 'utf8')).deals;
const byName = new Map(data.fields.map((f) => [f.name.toUpperCase(), f]));
const cpi = new Map(H.cpi), brent = new Map(H.prices.map(([y, b]) => [y, b]));
const cpiNow = cpi.get(H.cpiBaseYear);
const BOE = V.BOE_PER_SM3, RATE = 0.08;

// Which seller entities (Sodir names) and which fields, per deal id. Deals without an entry are assessed qualitatively.
const SPEC = {
  '2016-aker-bp-merger': { sellers: ['BP Norge AS'] },
  '2017-akerbp-hess': { sellers: ['Hess Norge AS'] },
  // Price never disclosed; Dagens Næringsliv reported close to NOK 8 bn (USD 935 m) – used as the price (estimate).
  '2017-point-exxonmobil': { sellers: ['ExxonMobil Exploration and Production Norway AS'], fields: ['BALDER', 'RINGHORNE ØST', 'JOTUN'], price: 935, priceNote: 'DN estimate (NOK ~8 bn)' },
  // USD 1.05 bn unconditional (+ up to 250 m contingent) for the whole business; Norway was 70 % of 2016 production
  // (Ormen Lange the anchor), Denmark and the UK 15 % each – the Norwegian part of the price is allocated by that share.
  '2017-ineos-dong': { sellers: ['DONG E&P Norge AS'], alloc: { totalUsdM: 1050, share: 0.70, basis: 'production 2016' } },
  // Neptune paid USD 3.9 bn for 70 % of ENGIE E&P International (672 MMboe 2P, >150 kboe/d). Norway's part of the price
  // by Norway's share of EPI production (Sodir volumes of ENGIE E&P Norge in 2016 against EPI's ~150 kboe/d); the package
  // is 70 % of the Norwegian stakes. ENGIE E&P Norge produced about 89 kboe/d (100 %) in 2016, 59 % of EPI.
  '2017-neptune-engie': { sellers: ['ENGIE E&P Norge AS'], pkgFactor: 0.7, alloc: { totalUsdM: 3900, share: 0.59, basis: 'production 2016' } },
  // Aker BP bought Total's interests in 11 licences with four discoveries (83 MMboe net) for USD 205 m. Trell/Trine are now
  // Tyrving and Alve Nord is a field – valued in hindsight from Total's licence shares (successor method).
  '2018-akerbp-total': { sellers: ['Total E&P Norge AS'], fields: ['TYRVING', 'ALVE NORD'] },
  // Merger: Eni gives 30.4 % of Eni Norge to HitecVision and receives 69.6 % of Point Resources. Fair if Point's share of
  // the combined asset value is 30.4 % (asset level; company debt not included).
  '2018-var-energi-formed': { buyer: 'Eni', valYear: 2018, legs: [
    { from: 'Eni', to: 'HitecVision', holdings: { companies: ['Eni Norge AS'], date: '2018-12-01', factor: 0.304 }, note: { nb: '30,4 % av Eni Norges andeler (desember 2018)', en: '30.4 % of Eni Norge\'s stakes (December 2018)' } },
    { from: 'HitecVision', to: 'Eni', holdings: { companies: ['Point Resources AS'], date: '2018-12-01', factor: 0.696 }, note: { nb: '69,6 % av Point Resources\' andeler (desember 2018)', en: '69.6 % of Point Resources\' stakes (December 2018)' } },
  ] },
  // Harbour paid USD 11.2 bn for Wintershall Dea's portfolio (>300 kboe/d, 1.1 bn boe 2P); Norway c.170 kboe/d (57 %).
  '2023-harbour-wintershalldea': { sellers: ['Wintershall Dea Norge AS'], alloc: { totalUsdM: 11200, share: 0.567, basis: 'production 2023' } },
  // Kistos: 10 % of PL169E, PL956, PL956B for USD 12.9 m (4.3 MMboe net 2P + 2C). The 2C is Ringhorne Nord (10 % of 33 MMboe
  // gross), the 2P part about 1 MMboe in Balder/Ringhorne (0.47 % of Balder's 215 MMboe remaining). Not yet in Sodir.
  '2026-kistos-var-ringhorne': { shares: { BALDER: 0.47 }, finds: { 'RINGHORNE NORD': 10 }, seller: 'Vår Energi' },
  // Equinor–Aker BP: Aker BP pays 23 m and gives 7.5 % of Wisting; gets 19 % of the Ringvei Vest discoveries and 38.16 % of
  // UK P2343 (part of the 2025 Omega Alfa discovery across the border – size not disclosed; a risked estimate).
  '2026-akerbp-equinor-swap': { buyer: 'Aker BP', legs: [
    { from: 'Aker BP', to: 'Equinor', finds: { WISTING: 7.5 }, cash: 23 },
    { from: 'Equinor', to: 'Aker BP', finds: { GROSBEAK: 19, 'RØVER NORD': 19, TOPPAND: 19, SWISHER: 19 },
      prospects: [{ name: 'P2343 (UK, Omega Alfa)', meanMmboe: 20, pg: 0.6, share: 38.16, wellUsdM: 0, lag: 3, hc: 'GAS/CONDENSATE', note: 'cross-border appraisal; size not disclosed' }] },
  ] },
  // DNO–Aker BP (completed 29.12.2025, Sodir): DNO gets 3.5 % of Verdande; Aker BP gets DNO's 28.853 % of Vilje and 9 % of
  // Kveikje (PL293B 29 → 20 %), plus three exploration licences (not valued). No cash.
  '2025-dno-akerbp-swap': { buyer: 'DNO', legs: [
    { from: 'Aker BP', to: 'DNO', shares: { VERDANDE: 3.5 } },
    { from: 'DNO', to: 'Aker BP', shares: { VILJE: 28.853 }, finds: { KVEIKJE: 9 } },
  ] },
  // Aker BP–JAPEX (completed 9.10.2025): JAPEX gets 10 % of Alve Nord and 3.5 % of Verdande and pays 14 m; Aker BP gets 15 %
  // of Kjøttkake, 10 % of Kveikje and 20 % of PL1212S (exploration, not valued).
  '2025-akerbp-japex-swap': { buyer: 'JAPEX', legs: [
    { from: 'Aker BP', to: 'JAPEX', shares: { 'ALVE NORD': 10, VERDANDE: 3.5 } },
    { from: 'JAPEX', to: 'Aker BP', finds: { KJØTTKAKE: 15, KVEIKJE: 10 }, cash: 14 },
  ] },
  '2018-okea-shell': { sellers: ['A/S Norske Shell'], fields: ['DRAUGEN', 'GJØA'] },
  // USD 816 m for 100 % of Faroe; less net cash (GBP 82.6 m ≈ USD 105 m, June 2018) and the UK assets (Blane etc.: 23 % of
  // production but only 2 % of 2P – about 2 MMboe, est. USD 20 m) leaves about USD 691 m for the Norwegian business.
  '2019-dno-faroe': { sellers: ['Faroe Petroleum Norge AS'], price: 691, priceNote: 'USD 816 m less net cash 105 m and UK assets ~20 m' },
  '2019-var-exxonmobil': { sellers: ['ExxonMobil Exploration and Production Norway AS'], }, // cross-check: Breidablikk unit (2021) 34.4 % for Vår, all from ex-Exxon licences 001 CS, 027 FS, 028 C, 169, 169 B1, 169 B2
  '2020-sval-edison': { sellers: ['Edison Norge AS'] },
  '2021-sval-spirit': { sellers: ['Spirit Energy Norway AS', 'Spirit Energy Norge AS'], price: 1100 },
  // Statutory merger paid in cash and shares, with no earlier economic effective date: Lundin kept the 2021 cash flow
  // (the enterprise value uses its net debt at announcement) and the business passed to Aker BP at completion on
  // 30 June 2022, when the shares in the adjusted price were valued. So the stakes are valued from 2022 (valYear).
  // Share merger: Lundin's shareholders got 272 m of 632 m Aker BP shares (43 %) and USD 2.22 bn in cash. For Aker BP's
  // shareholders the deal is fair if 57 % of the combined company is worth what they had: they give 43 % of Aker BP's net
  // assets and 57 % of the cash (paid by the combined company), and get 57 % of Lundin's net assets and of the synergies.
  // Both sides valued with the same model on 29 June 2022 (the day before completion); net debt Q3 2021 (press release):
  // Aker BP 2,174, Lundin 2,647 USD m. Synergies: USD 200 m a year before tax for ten years (PV about 349 m real).
  '2021-akerbp-lundin': { buyer: 'Aker BP', valYear: 2022, merger: true, legs: [
    { from: 'Aker BP', to: 'Lundin Energy', holdings: { companies: ['Aker BP ASA'], date: '2022-06-29', factor: 0.43 }, cash: Math.round(0.57 * 2220), otherUsdM: -Math.round(0.43 * 2174), otherNote: { nb: 'minus 43 % av Aker BPs netto gjeld', en: 'less 43 % of Aker BP’s net debt' }, note: { nb: '43 % av Aker BPs egne andeler, og 57 % av kontantene på 2,22 mrd. dollar', en: '43 % of Aker BP’s own stakes, and 57 % of the 2.22 billion dollars in cash' } },
    { from: 'Lundin Energy', to: 'Aker BP', holdings: { companies: ['Lundin Energy Norway AS', 'Lundin Norway AS'], date: '2022-06-29', factor: 0.57 }, otherUsdM: -Math.round(0.57 * 2647) + Math.round(0.57 * 300), otherNote: { nb: 'minus 57 % av Lundins netto gjeld, pluss 57 % av synergiene', en: 'less 57 % of Lundin’s net debt, plus 57 % of the synergies' }, note: { nb: '57 % av Lundins andeler', en: '57 % of Lundin’s stakes' } },
  ] },
  '2022-okea-wintershalldea': { sellers: ['Wintershall Dea Norge AS'], fields: ['BRAGE', 'IVAR AASEN', 'NOVA'], shares: { BRAGE: 35.2, 'IVAR AASEN': 6.4615, NOVA: 6 } },
  '2023-var-neptune': { sellers: ['Neptune Energy Norge AS'] },
  '2025-dno-sval': { sellers: ['Sval Energi AS', 'Sval Norge AS'] },
  // Ofelia (20 %, PL929) is in the Gjøa Subsea Projects sanctioned in June 2026 (valued from Nye funn with the sanctioned start).
  // Sierra Solberg Rodrigues (PL263) and the exploration licences are not in Nye funn and stay unvalued, so the package is partial.
  // Sierra Solberg Rodrigues (PL263, 49 %): gas-condensate, 25–89 MMboe gross (Vår Energi), planned tie-back to Åsgard/Fenja –
  // estimated at the low-middle of the range (50 MMboe) with the discovery model. The four exploration licences are not valued.
  '2026-var-pandion': { sellers: ['Pandion Energy AS', 'Pandion Energy Norge AS'], fields: ['NOVA'], finds: { OFELIA: 20 },
    estFinds: [{ name: 'Sierra Solberg Rodrigues', mmboe: 50, hc: 'GAS/CONDENSATE', concept: 'tieback', area: 'Norwegian sea', liquids: 0.35, share: 49 }] },
  '2026-var-goliat-fenja': { shares: { GOLIAT: 20, FENJA: 25 }, fields: ['GOLIAT', 'FENJA'], finds: { VIDSYN: 25 }, seller: 'Vår Energi' },
  '2026-var-conocophillips': { sellers: ['ConocoPhillips Skandinavia AS'] },
  // OKEA buys Lime's 33.8434 % of Brage and 17 % of Bestla for USD 190 m, effective 1 January 2027 (so valued from 2027).
  // The earlier owner's carry of 95 % of Brage decommissioning (up to NOK 2,260 m pre-tax) passes from Lime to OKEA and is
  // valued from the model's Brage decommissioning cost. The 16.9 MMboe net 2C (Brage area: infill and near-field resources,
  // not in Nye funn) is valued with the discovery model as a tie-back of about 50 MMboe gross at Lime's Brage share.
  '2026-okea-lime': { shares: { BRAGE: 33.8434, BESTLA: 17 }, valYear: 2027, seller: 'Lime Petroleum',
    estFinds: [{ name: 'Brage area 2C', mmboe: 50, hc: 'OIL/GAS', concept: 'tieback', area: 'North sea', liquids: 0.75, share: 33.8434 }],
    decomCarry: { field: 'brage', share: 33.8434, pct: 0.95, capNokM: 2260, note: { nb: 'Fjerningsavtalen på Brage (95 % av andelens fjerningskostnad dekkes av tidligere eier, inntil 2 260 mill. kroner før skatt)', en: 'Brage decommissioning carry (95 % of the stake’s decommissioning cost covered by an earlier owner, up to NOK 2,260 m before tax)' } } },
  // JAPEX pays 65 m and gives 3.5 % of Verdande; gets 8 % of Goliat (with the sanctioned gas export) and 20 % of the
  // Arkenstone and 10 % of the Rhadamanthys exploration licences (Norwegian Sea), valued as risked prospects: Arkenstone
  // pre-drill 30–250 MMboe gross (mean ~100), 30 % chance, well about USD 70 m (2027); Rhadamanthys no public estimate –
  // a typical Norwegian Sea prospect (mean 50 MMboe, 25 %). The exploration carry JAPEX gives Equinor is not disclosed.
  '2026-equinor-japex-swap': { buyer: 'JAPEX', legs: [
    { from: 'Equinor', to: 'JAPEX', shares: { GOLIAT: 8 },
      prospects: [{ name: 'Arkenstone (20 %)', meanMmboe: 100, pg: 0.3, share: 20, wellUsdM: 70, lag: 2, hc: 'OIL/GAS', area: 'Norwegian sea' },
        { name: 'Rhadamanthys (10 %)', meanMmboe: 50, pg: 0.25, share: 10, wellUsdM: 60, lag: 2, hc: 'OIL/GAS', area: 'Norwegian sea' }], note: { nb: 'I tillegg 20 % i Arkenstone og 10 % i Rhadamanthys (funn/prospekter, ikke verdsatt)', en: 'Plus 20 % of Arkenstone and 10 % of Rhadamanthys (discoveries/prospects, not valued)' } },
    { from: 'JAPEX', to: 'Equinor', shares: { VERDANDE: 3.5 }, cash: 65, note: { nb: 'I tillegg en lete-carry (ikke verdsatt)', en: 'Plus an exploration carry (not valued)' } },
  ] },
  // Danish shelf: BlueNord's 36.8 % of the DUC, valued with V.valueDuc (Danish tax) from public/data/duc.json
  '2026-var-bluenord': { duc: true },
  '2026-var-dno-swap': { buyer: 'Vår Energi', legs: [
    { from: 'Vår Energi', to: 'DNO', shares: { GJØA: 5 }, cash: 17.5 },
    { from: 'DNO', to: 'Vår Energi', shares: { NOVA: 5 }, finds: { 'RINGHORNE NORD': 15 }, note: { nb: 'Inkludert 15 % i Ringhorne Nord, verdsatt som funn (Nye funn)', en: 'Including 15 % of Ringhorne North, valued as a discovery (Nye funn)' } },
  ] },
  // Effective 1 Jan 2025: share changes read from Sodir licence history (31.12.2024 → 01.01.2025)
  '2024-equinor-petoro-swap': { buyer: 'Equinor', legs: [
    { from: 'Petoro', to: 'Equinor', diff: { company: 'Equinor Energy AS', before: '2024-12-31', after: '2025-01-01', sign: 1 }, note: { nb: 'Funnandeler (som Noatun) er verdsatt med modellen fra Nye funn der de finnes i Sodirs lisenshistorikk', en: 'Discovery stakes (such as Noatun) are valued with the Nye funn model where they show in Sodir\'s licence history' } },
    { from: 'Equinor', to: 'Petoro', diff: { company: 'Equinor Energy AS', before: '2024-12-31', after: '2025-01-01', sign: -1 }, note: { nb: 'Funnandeler (som Carmen og Beta) er verdsatt med modellen fra Nye funn der de finnes i Sodirs lisenshistorikk', en: 'Discovery stakes (such as Carmen and Beta) are valued with the Nye funn model where they show in Sodir\'s licence history' } },
  ] },
};
// Buyer / seller labels where parties[0] / parties[1] is not right
const ROLES = { '2026-var-goliat-fenja': { buyer: 'Orlen Upstream Norway / Concedo', seller: 'Vår Energi' }, '2026-kistos-var-ringhorne': { buyer: 'Kistos', seller: 'Vår Energi' } };

function shareDiff({ company, before, after, sign }) {
  const b = stakesAt([company], new Date(before + 'T00:00:00Z')), a = stakesAt([company], new Date(after + 'T00:00:00Z'));
  const out = new Map();
  for (const k of new Set([...a.keys(), ...b.keys()])) { const d = ((a.get(k) || 0) - (b.get(k) || 0)) * sign; if (d > 1e-6) out.set(k, d); }
  return out;
}

function stakesAt(sellers, date, onlyFields) {
  const out = new Map();
  for (const r of lic) {
    if (!sellers.includes(r.cmpLongName)) continue;
    if (onlyFields && !onlyFields.includes(r.fldName)) continue;
    const from = D(r.fldLicenseeFrom), to = D(r.fldLicenseeTo);
    if (from && from > date) continue;
    if (to && to < date) continue;
    out.set(r.fldName, (out.get(r.fldName) || 0) + parseFloat(r.fldCompanyShare));
  }
  return out;
}
// ---- Fields that did not exist at the deal date but grew out of discoveries in the seller's licences ----
// A field formed later (e.g. Breidablikk, 2021) is not in the seller's field stakes on the deal date. We find the production
// licences behind the field (field owner licence + licences of the discovery wells), estimate each licence's tract share
// from the licensees' field shares at field creation (non-negative least squares), and apply the seller's licence shares
// on the deal date. Only discoveries made before the deal are included (later exploration success is not part of the package).
const wlbLicence = new Map(wlb.map((w) => [w.wlbWellboreName, w.wlbProductionLicence]));
function licShares(company, date) {
  const out = new Map();
  for (const r of prl) {
    if (company && r.cmpLongName !== company) continue;
    const from = D(r.prlLicenseeDateValidFrom), to = D(r.prlLicenseeDateValidTo);
    if ((from && from > date) || (to && to < date)) continue;
    const k = r.prlName + '|' + r.cmpLongName;
    out.set(k, (out.get(k) || 0) + parseFloat(r.prlLicenseeInterest || 0));
  }
  return out;
}
const trace = [];
const fieldCreated = new Map();
for (const r of lic) { const d = D(r.fldLicenseeFrom); if (d && (!fieldCreated.has(r.fldName) || d < fieldCreated.get(r.fldName))) fieldCreated.set(r.fldName, d); }
function laterFields(sellers, date, onlyFields, completed) {
  // Successor method: for a field formed after the deal from a discovery made before it, find the discovery licences where
  // the seller held a share on the deal date, identify who took that share over at completion (the buyer, as Sodir records it),
  // and attribute to the deal the buyer's field share at creation × the part of the buyer's licence holding that came from the seller.
  const out = new Map(); if (!prl.length || !dsc.length) return out;
  const year = date.getUTCFullYear();
  const after = completed || new Date(date.getTime() + 365 * 864e5);
  const allAt = (d) => licShares(null, d);
  const atDeal = allAt(date), atDone = allAt(after);
  const shareIn = (m, L, c) => m.get(L + '|' + c) || 0;
  const holders = (m, L) => [...m.keys()].filter((k) => k.startsWith(L + '|')).map((k) => k.slice(L.length + 1));
  for (const [fld, created] of fieldCreated) {
    if (created <= date || (onlyFields && !onlyFields.includes(fld))) continue;
    const ds = dsc.filter((x) => x.fldName === fld && +x.dscDiscoveryYear && +x.dscDiscoveryYear <= year);
    if (!ds.length) continue;
    const L = [...new Set(ds.map((x) => wlbLicence.get(x.wlbName)).filter(Boolean))];
    const atCreate = allAt(created);
    const fieldShare = new Map(lic.filter((r) => r.fldName === fld && D(r.fldLicenseeFrom).getTime() === created.getTime()).map((r) => [r.cmpLongName, parseFloat(r.fldCompanyShare)]));
    let best = 0, how = null;
    for (const l of L) {
      const sell = sellers.reduce((t, c) => t + shareIn(atDeal, l, c), 0);
      if (sell <= 0) continue;
      // buyers: companies whose share in the licence rose between the deal date and completion
      // the seller must actually have left (or reduced in) the licence, and the buyer's gain must match that reduction
      const dropped = sell - sellers.reduce((t, c) => t + shareIn(atDone, l, c), 0);
      if (dropped <= 0.5) continue;
      const buyers = holders(atDone, l).filter((c) => !sellers.includes(c) && Math.abs((shareIn(atDone, l, c) - shareIn(atDeal, l, c)) - dropped) <= 0.2 * dropped);
      for (const c of buyers) {
        const gained = shareIn(atDone, l, c) - shareIn(atDeal, l, c);
        // field share at creation may sit with the buyer or its renamed successor (same company, new Sodir name)
        const fs0 = fieldShare.get(c) ?? [...fieldShare.entries()].find(([n]) => n.split(' ')[0] === c.split(' ')[0])?.[1] ?? 0;
        const holdNow = shareIn(atCreate, l, c) || [...atCreate.entries()].filter(([k]) => k.startsWith(l + '|' + c.split(' ')[0])).reduce((t, [, v]) => t + v, 0);
        if (fs0 <= 0 || holdNow <= 0) continue;
        const est = fs0 * Math.min(1, Math.min(gained, sell) / holdNow);
        if (est > best) { best = est; how = `${fld}: ${c} ${fs0} % × ${Math.min(gained, sell).toFixed(1)}/${holdNow.toFixed(1)} (licence ${l})`; }
      }
    }
    if (best > 0.05) { out.set(fld, Math.round(best * 1000) / 1000); trace.push(how); }
  }
  return out;
}

// ---- Discoveries in the package (the Nye funn list: discoveries without a PDO, valued with the same model) ----
// Company deals: every listed discovery in which the seller held a licence share on the deal date (discovered by then).
// Asset deals and swaps: only the discoveries named for the deal (spec `finds` by name, or a licence-history diff).
// Shares are the licence shares (the discovery's licence, as on the Nye funn page). Values: the discovery model's cash flows
// at today's start (PDO lead and build time from now), real USD, discounted to the deal's valuation year at 8 % real.
const FINDS = fs.existsSync(path.join(root, 'public', 'data', 'discoveries.json'))
  ? JSON.parse(fs.readFileSync(path.join(root, 'public', 'data', 'discoveries.json'), 'utf8')).discoveries.filter((x) => x.mmboe > 0 && x.licence && x.concept) : [];
const findById = new Map(FINDS.map((x) => [x.id, x]));
// A discovery that does not pay at the assumptions (NPV ≤ 0) would not be developed: it adds nothing (not a negative value).
const findRowsCache = new Map();
const findRows = (x, deck) => {
  const k = x.id + (deck ? '|' + deck.brent : '');
  if (!findRowsCache.has(k)) { const v = V.valueDiscovery(x, deck || {}, data.lastFullYear, {}); findRowsCache.set(k, v && v.npv > 0 ? v.years : []); }
  return findRowsCache.get(k);
};
const r3 = (v) => Math.round(v * 1000) / 1000;
function findStakesAt(sellers, date) {
  const held = new Map(); for (const c of sellers) for (const [k, v] of licShares(c, date)) held.set(k, (held.get(k) || 0) + v);
  const year = date.getUTCFullYear(); const out = [];
  for (const x of FINDS) {
    if (x.year && x.year > year) continue; // discovered after the deal: not part of the package
    const s = sellers.reduce((t, c) => t + (held.get(x.licence + '|' + c) || 0), 0);
    if (s > 0.01) out.push({ id: x.id, name: x.name, share: r3(s) });
  }
  return out;
}
function findsByName(byName, est = []) {
  const e = (est || []).map((x) => { const q = estFind(x); return { id: q.id, name: q.name, share: x.share, estimated: true }; });
  return e.concat(Object.entries(byName || {}).flatMap(([n, s]) => { const x = FINDS.filter((q) => q.name.toUpperCase() === n.toUpperCase()); return x.length === 1 ? [{ id: x[0].id, name: x[0].name, share: s }] : []; }));
}
function findDiff({ company, before, after, sign }) {
  const b = licShares(company, new Date(before + 'T00:00:00Z')), a = licShares(company, new Date(after + 'T00:00:00Z'));
  const out = [];
  for (const x of FINDS) { const k = x.licence + '|' + company; const d = ((a.get(k) || 0) - (b.get(k) || 0)) * sign; if (d > 0.01) out.push({ id: x.id, name: x.name, share: r3(d) }); }
  return out;
}
// Hindsight value of the discovery stakes at year vy, and the list with each stake's net resources and value
function evalFinds(list, vy) {
  let v = 0;
  const items = list.map((it) => {
    const x = findById.get(it.id); const s = it.share / 100;
    const val = findRows(x).reduce((t, r) => t + V.pvCash(r.fcf * s, (r.tax || 0) * s, r.year - vy + 0.5, RATE), 0);
    v += val;
    return { ...it, mmboe: Math.round(x.mmboe * s * 10) / 10, valueUsdM: Math.round(val), ...(findRows(x).length ? {} : { undeveloped: true }) };
  }).sort((p, q) => q.valueUsdM - p.valueUsdM);
  return { v, items };
}

// ---- Estimates for assets outside Sodir's lists (best estimates from public sources, stated per deal) ----
// estFind: a discovery not in the Nye funn list (e.g. Sierra Solberg Rodrigues), valued with the same discovery model:
//   { name, mmboe (gross), hc, concept ('tieback'|'standalone'), area, status, liquids (share of oil/condensate) }
// prospect: an undrilled prospect, risked: chance of success × value if found (a discovery of the mean size, found after
//   lag years) − the share of the exploration well after the 78 % tax refund on exploration costs.
const DMODEL = FINDS.length ? JSON.parse(fs.readFileSync(path.join(root, 'public', 'data', 'discoveries.json'), 'utf8')).model : null;
function estFind(e) {
  const m = DMODEL[e.concept]; const mid = m.a * Math.max(e.mmboe, 1) ** m.b * (e.area === 'Barents sea' ? 1.2 : 1);
  const oe = e.mmboe / BOE, liq = e.liquids ?? (/OIL/.test(e.hc) ? 0.8 : 0.3);
  const gasOnly = !/OIL/.test(e.hc);
  const x = { id: 'est:' + e.name, name: e.name, mmboe: e.mmboe, hc: e.hc, concept: e.concept, area: e.area || 'North sea', status: e.status || 'Production likely but unclarified',
    rec: { oil: gasOnly ? 0 : oe * liq, cond: gasOnly ? oe * liq : 0, gas: oe * (1 - liq), ngl: 0, oe }, capex: { usdM: Math.round(mid), low: Math.round(mid * Math.exp(-m.sd)), high: Math.round(mid * Math.exp(m.sd)) }, estimated: true };
  findById.set(x.id, x);
  return x;
}
function prospectValue(p, vy) {
  const x = estFind({ name: p.name, mmboe: p.meanMmboe, hc: p.hc || 'OIL/GAS', concept: p.concept || 'tieback', area: p.area, liquids: p.liquids });
  const rows = (V.valueDiscovery(x, {}, data.lastFullYear, {}) || { years: [] }).years;
  const ifFound = rows.reduce((t, r) => t + V.pvCash(r.fcf, r.tax || 0, r.year + (p.lag || 0) - vy + 0.5, RATE), 0);
  const v = p.pg * Math.max(0, ifFound) * p.share / 100 - p.wellUsdM * p.share / 100 * (1 - V.MARGINAL) - (p.carryUsdM || 0) * (1 - V.MARGINAL);
  return { name: p.name, share: p.share, pg: p.pg, meanMmboe: p.meanMmboe, ifFoundUsdM: Math.round(ifFound * p.share / 100), valueUsdM: Math.round(v), note: p.note || null };
}
// Field and discovery stakes of a company on a date (company deals and mergers), optionally scaled (e.g. 30.4 %)
function holdingsAt(companies, date, factor = 1) {
  const st = stakesAt(companies, date); for (const [k, v] of st) st.set(k, v * factor);
  const fz = findStakesAt(companies, date).map((x) => ({ ...x, share: r3(x.share * factor) }));
  return { st, fz };
}

function reservesAt(fieldName, year) {
  let best = null;
  for (const r of resv) if (r.fldName === fieldName && +r.fldVersion <= year && (!best || +r.fldVersion > +best.fldVersion)) best = r;
  return best ? parseFloat(best.fldRemainingOE) : 0;
}

// Hindsight value of a stake bought in the deal year: actual years (Sodir production and investment, historical prices,
// fixed opex anchored to the production rate at the time of the deal) + Feltverdi forecast from next year. Real USD, 8 % real.
// Same engine as the deal pages (V.stakeCashflow), so tax deductions from investments made before the deal – which the
// buyer takes over – are included; `inh` is their present value.
// Sanctioned projects not yet in Sodir's reserves (deals.json `sanctioned`: [{ slug, remAdd }], gross MMboe), counted in the
// base valuation of that deal – e.g. Goliat gas export in the Goliat deals. Set per deal in the main loop.
let SANCTIONED = {};
const addOv = (f) => (SANCTIONED[f.slug] ? { remAdd: SANCTIONED[f.slug] } : {});
function hindsightValue(f, s, year, synPct = 0, synRows = null) {
  let v = 0, inh = 0;
  for (const r of V.stakeCashflow(f, H, {}, data.lastFullYear, { tiebacks: V.tiebacksOf(f, data.fields), ...addOv(f) }, year)) {
    const df = Math.pow(1 + RATE, -(r.year - year + 0.5));
    v += V.pvCash(r.fcf * s, (r.tax || 0) * s, r.year - year + 0.5, RATE); inh += (r.taxInh || 0) * s * df * Math.pow(1 + RATE, -V.TAX_LAG); // tax paid half a year later
    if (synRows && r.q > 0) synRows.set(r.year, (synRows.get(r.year) || 0) + (synPct > 0 && r.year > year ? synPct * (r.opex || 0) * s * (1 - V.MARGINAL) : 0));
  }
  return { v, inh };
}

// ---- Synergies (buyer's view) ----
// Announced synergies (deals.json `synergies`, low end of any stated range; an after-tax NPV, a pre-tax amount per year or an
// undiscounted after-tax total) take precedence. Otherwise a standard rule:
// opex on the acquired stakes falls by 10 % where the buyer already held a share of the field on the deal date, 15 % where
// the buyer operates the field, plus 3 % for corporate deals (overhead) – from the year after the deal, after tax (78 %).
const SYN_RULE = { partner: 0.10, operator: 0.15, corporate: 0.03, announcedYears: 10 };
// Buyer entities in Sodir's licensee history (regex on company name), per deal
const BUYERS = {
  '2016-aker-bp-merger': /^Det norske/, '2017-akerbp-hess': /^Aker BP/, '2018-okea-shell': /^OKEA/, '2019-dno-faroe': /^DNO/,
  '2019-var-exxonmobil': /^(Vår Energi|Point Resources|Eni Norge)/, '2020-sval-edison': /^Sval/, '2021-sval-spirit': /^Sval/,
  '2021-akerbp-lundin': /^Aker BP/, '2022-okea-wintershalldea': /^OKEA/, '2023-var-neptune': /^Vår Energi/, '2025-dno-sval': /^DNO/,
  '2026-var-pandion': /^Vår Energi/, '2026-var-goliat-fenja': /^(Orlen|PGNiG|Concedo)/, '2026-var-conocophillips': /^Vår Energi/,
  '2026-okea-lime': /^OKEA/,
};
// Value to the buyer of a decommissioning carry that comes with the stakes: the carried part of the stake's modelled
// decommissioning cost (capped, at USD/NOK 10 like the model's NOK costs), less the tax deduction the buyer then forgoes.
function carryValue(c, vy) {
  const f = data.fields.find((x) => x.slug === c.field); if (!f) return 0;
  const rows = V.stakeCashflow(f, H, {}, data.lastFullYear, { tiebacks: V.tiebacksOf(f, data.fields) }, vy);
  const last = rows[rows.length - 1]; if (!last || last.q > 0) return 0;
  const cost = Math.min(last.capex * c.share / 100 * c.pct, c.capNokM / 10);
  return V.pvCash(cost * (1 - V.MARGINAL), cost * V.MARGINAL, last.year - vy + 0.5, RATE);
}
function buyerStakes(re, date) {
  const names = [...new Set(lic.map((r) => r.cmpLongName))].filter((n) => re.test(n));
  return mergeParts(stakesAt(names, date));
}
function synergyPct(d, re, pre, f) {
  let p = 0, why = 'none';
  if (re && re.test(f.operator || '')) { p = SYN_RULE.operator; why = 'operator'; }
  else if ((pre.get(f.name.toUpperCase()) || 0) > 0.01) { p = SYN_RULE.partner; why = 'partner'; }
  if (d.type === 'corporate' || d.type === 'merger') p += SYN_RULE.corporate;
  return { p, why };
}

// Sodir fields that Feltverdi shows as one asset (e.g. Hugin, Munin, Fulla → Yggdrasil): a stake in a part
// counts as that part's weight of the merged field.
const PARTS = require('./merge-fields').partMap(data.fields);
function mergeParts(stakes) {
  const out = new Map();
  for (const [name, sh] of stakes) {
    const p = PARTS.get(name);
    const key = p ? p.name : name;
    out.set(key, (out.get(key) || 0) + (p ? sh * p.weight : sh));
  }
  return out;
}

// year = announcement year (multiples: production the year before, reserves at the time); vy = the year the value is
// counted from and discounted to (the economic effective date, normally 1 January of the announcement year)
function evalPackage(stakesIn, year, later = new Set(), syn = null, vy = year) {
  const stakes = mergeParts(stakesIn);
  let prod = 0, rem = 0, hindsight = 0, taxInh = 0, remNow = 0, prodAfter = 0;
  const items = [], synRows = new Map();
  for (const [name, sh] of stakes) {
    const f = byName.get(name); if (!f || sh <= 0) continue;
    const s = sh / 100;
    const p = f.prod.find((r) => r[0] === year - 1); const q = p ? p[5] * BOE * s : 0;
    const r0 = reservesAt(name, year - 1) * BOE * s + (SANCTIONED[f.slug] || 0) * s; // plus a sanctioned project not yet in Sodir's reserves
    prod += q; rem += r0;
    const sp = syn ? syn(f) : { p: 0, why: 'none' };
    const hv = hindsightValue(f, s, vy, sp.p, synRows);
    hindsight += hv.v; taxInh += hv.inh;
    prodAfter += f.prod.filter((r) => r[0] >= year && r[0] <= data.lastFullYear).reduce((t, r) => t + r[5] * BOE * s, 0);
    remNow += (f.rem ? f.rem.oe : 0) * BOE * s;
    items.push({ field: f.name, slug: f.slug, ...(later.has(name) ? { later: true } : {}), share: Math.round(sh * 1000) / 1000, prodKboed: Math.round(q / 0.365 * 10) / 10, remMmboe: Math.round(r0 * 10) / 10, ...(syn ? { syn: sp.why } : {}) });
  }
  return { prod, rem, hindsight, taxInh, remNow, prodAfter, synRows, items: items.sort((a, z) => z.remMmboe - a.remMmboe) };
}
// Yearly after-tax synergy cash flow (real USD m) for a deal; announced synergies replace the rule. Announced amounts are
// in money of the announcement year and are converted to real USD of the CPI base year (realF), like the price.
// Annual synergies run from the year after the announcement; the PV is taken at the valuation year vy.
function dealSynergy(d, year, realF, synRows, vy = year) {
  const a = d.synergies;
  const prodYears = [...synRows.keys()].sort((x, y) => x - y); // years with production in the package
  let rows;
  if (a && a.basis === 'postTaxNpv') rows = [[vy, a.lowUsdM * realF * Math.pow(1 + RATE, 0.5)]]; // PV at the deal date
  else if (a && a.basis === 'preTaxAnnual') {
    const yrs = prodYears.filter((y) => y > year).slice(0, a.years || SYN_RULE.announcedYears);
    rows = yrs.map((y) => [y, a.lowUsdM * realF * (1 - V.MARGINAL)]);
  } else if (a && a.basis === 'postTaxTotal') {
    // An after-tax sum "over time" (not discounted): spread evenly over `years` (default 10) from the year after the deal
    const yrs = prodYears.filter((y) => y > year).slice(0, a.years || SYN_RULE.announcedYears);
    rows = yrs.map((y) => [y, a.lowUsdM * realF / yrs.length]);
  } else rows = [...synRows.entries()].filter(([, v]) => v > 0.005).sort((x, y) => x[0] - y[0]);
  rows = rows.map(([y, v]) => [y, Math.round(v * 100) / 100]);
  const pv = rows.reduce((t, [y, v]) => t + v * Math.pow(1 + RATE, -(y - vy + 0.5)), 0);
  return { basis: a ? 'announced' : 'rule', pvUsdM: Math.round(pv), rows };
}

// ---- Danish deal (Vår–BlueNord): the DUC model ----
// Value from closing (1 Jan 2027) at the standard assumptions, 8 % real, against the enterprise value at announcement
// (equity value plus BlueNord's net interest-bearing debt incl. the hybrid bond and the Q2 2026 dividend). Synergies:
// the low end of the announced range, after tax, spread evenly over 2027–2032. BlueNord's tax losses are in the model.
const DUC = JSON.parse(fs.readFileSync(path.join(root, 'public', 'data', 'duc.json'), 'utf8'));
const cpi2017f = cpiNow / cpi.get(2017);
function ducMetrics(d) {
  const D = DUC.deal; const from = D.closingYear;
  const val = (a = {}, o = {}) => V.valueDuc(DUC, a, { cpi2017f, from, ...o });
  const baseV = val(); const extV = val({}, { ext: true });
  // Best estimate: the licence extension to 2050 weighted by its probability (the government has invited the DUC to apply)
  const pExt = DUC.extensionProbability || 0; const base = { ...baseV, npv: baseV.npv + pExt * (extV.npv - baseV.npv) };
  const synYears = []; for (let y = from; y <= 2032; y++) synYears.push(y);
  const synRows = synYears.map((y) => [y, Math.round(D.synergiesUsdM[0] / synYears.length * 100) / 100]);
  const synPv = synRows.reduce((t, [y, v]) => t + v * Math.pow(1 + RATE, -(y - from + 0.5)), 0);
  const hindsight = base.npv + synPv; const price = D.evUsdM;
  // buyer's real return and break-even Brent (gas in proportion, flat) at 8 %
  const at = (r, b) => (b ? val({ brent: b, gasEur: V.DEFAULTS.gasEur * b / V.DEFAULTS.brent, gasDecline: false, discount: r }) : val({ discount: r })).npv + synRows.reduce((t, [y, v]) => t + v * Math.pow(1 + r, -(y - from + 0.5)), 0);
  const irr = at(1.5) > price ? 1.5 : bisect((x) => at(x) - price, -0.15, 1.5, 40);
  // Paid mainly in Vår Energi shares: judge the price in Vår's own currency. Vår is valued with the same model (its Sodir
  // stakes and discoveries on the announcement date, from closing) and against its market enterprise value at announcement
  // (share price implied by the deal × shares before the issue, plus net debt Q2 2026). Fair if Vår paid the same multiple
  // of model value for BlueNord as the market puts on Vår itself.
  const H = holdingsAt(['Vår Energi ASA'], new Date(d.date + 'T00:00:00Z'));
  const vp = evalPackage(H.st, from); const vf = evalFinds(H.fz, from);
  const varModel = vp.hindsight + vf.v;
  const perShare = (D.equityUsdM - D.cashUsdM) / D.newShares, sharesBefore = D.newShares / 0.0995;
  const varMarketEv = perShare * sharesBefore + D.varNibdUsdM;
  const k = varModel / varMarketEv; // model value per dollar of market value, for Vår
  const rel = { varModelUsdM: Math.round(varModel), varMarketEvUsdM: Math.round(varMarketEv), varMarketCapUsdM: Math.round(perShare * sharesBefore), varNibdUsdM: D.varNibdUsdM, k: Math.round(k * 1000) / 1000, priceInModelUsdM: Math.round(price * k), ratio: Math.round(price * k / hindsight * 100) / 100 };
  const be = bisect((b) => at(RATE, b) - price, 20, 300, 30);
  const b = brent.get(2026) ?? brent.get(2025);
  const rem = DUC.hubs.reduce((t, h) => t + h.rem2p, 0) + DUC.projects.filter((p) => !p.contingent).reduce((t, p) => t + p.rem2p, 0); // 2P only
  return {
    year: 2026, valYear: from, duc: true, partial: false, note: null, items: [], finds: [], findsValueUsdM: 0,
    prodKboed: D.prod2025kboed, remMmboe: Math.round(rem * 10) / 10, brent: b,
    priceUsdM: price, headlineUsdM: d.valueUsdM, priceBasis: 'ev', priceReal: price,
    perFlowing: Math.round(price * 1e6 / (D.prod2025kboed * 1000)), perBoe: Math.round(price / rem * 100) / 100, perBoePctBrent: Math.round(price / rem / b * 1000) / 10,
    hindsightValue: Math.round(hindsight), ducValueUsdM: Math.round(base.npv), taxInheritedUsdM: 0, taxPositionUsdM: 0,
    synergy: { basis: 'announced', pvUsdM: Math.round(synPv), rows: synRows },
    ratio: Math.round(price / hindsight * 100) / 100, reserveGrowth: null, shareDeal: rel, extProb: pExt, ducBaseUsdM: Math.round(baseV.npv), ducExtUsdM: Math.round(extV.npv),
    ref: { irr: irr == null ? null : Math.round(irr * 1000) / 1000, be8: be == null ? null : Math.round(be) },
  };
}
function bisect(f, lo, hi, n = 30) { if (f(lo) * f(hi) > 0) return null; for (let k = 0; k < n; k++) { const mid = (lo + hi) / 2; if (f(lo) * f(mid) <= 0) hi = mid; else lo = mid; } return (lo + hi) / 2; }

const out = {};
for (const d of deals) {
  const spec = SPEC[d.id];
  if (!spec) continue;
  const date = new Date(d.date + 'T00:00:00Z'), year = +d.date.slice(0, 4), vy = spec.valYear || year;
  SANCTIONED = Object.fromEntries((d.sanctioned || []).map((x) => [x.slug, x.remAdd]));
  if (spec.duc) { out[d.id] = ducMetrics(d); continue; }
  if (spec.legs) {
    const legs = spec.legs.map((L) => {
      const H = L.holdings ? holdingsAt(L.holdings.companies, new Date(L.holdings.date + 'T00:00:00Z'), L.holdings.factor) : null;
      const st = H ? H.st : L.diff ? shareDiff(L.diff) : new Map(Object.entries(L.shares || {}));
      const r = evalPackage(st, vy);
      const fz = evalFinds(H ? H.fz : L.diff ? findDiff(L.diff) : findsByName(L.finds, L.estFinds), vy);
      const pr = (L.prospects || []).map((p) => prospectValue(p, vy));
      const prV = pr.reduce((t, p) => t + p.valueUsdM, 0);
      const realL = cpiNow / (cpi.get(vy) || cpiNow);
      const othV = (L.otherUsdM || 0) * realL; // e.g. a share of company net debt (negative) or of synergies
      return { from: L.from, to: L.to, cash: L.cash || 0, note: L.note || null, ...(L.otherUsdM ? { otherUsdM: Math.round(othV), otherNote: L.otherNote || null } : {}), items: r.items, finds: fz.items, findsValueUsdM: Math.round(fz.v), prospects: pr, prospectsValueUsdM: prV,
        prodKboed: Math.round(r.prod / 0.365 * 10) / 10, remMmboe: Math.round(r.rem * 10) / 10, hindsightValue: Math.round(r.hindsight + fz.v + prV + othV), taxInheritedUsdM: Math.round(r.taxInh) };
    });
    // Buyer's view (the party paying cash, or the one named): price = what it gives + the cash it pays, measured in real
    // money of the valuation year; value = what it receives. Lets swaps be judged on the same price/value scale.
    const buyer = spec.buyer || (legs.find((l) => l.cash > 0) || legs[0]).from;
    const realF = cpiNow / (cpi.get(vy) || cpiNow);
    const gives = legs.filter((l) => l.from === buyer).reduce((t, l) => t + l.hindsightValue + l.cash * realF, 0);
    const gets = legs.filter((l) => l.to === buyer).reduce((t, l) => t + l.hindsightValue + l.cash * realF, 0);
    out[d.id] = { year, ...(vy !== year ? { valYear: vy } : {}), swap: true, ...(spec.merger ? { merger: true } : {}), buyer, swapGivesUsdM: Math.round(gives), swapGetsUsdM: Math.round(gets), ratio: gets > 0 ? Math.round(gives / gets * 100) / 100 : null, legs, brent: brent.get(year) ?? brent.get(year - 1), items: legs.flatMap((l) => l.items), ...(d.sanctioned ? { sanctioned: SANCTIONED } : {}) };
    continue;
  }
  const stakes = spec.shares ? new Map(Object.entries(spec.shares)) : stakesAt(spec.sellers, date, spec.fields);
  if (spec.pkgFactor) for (const [k, v] of stakes) stakes.set(k, v * spec.pkgFactor);
  const later = spec.shares ? new Map() : laterFields(spec.sellers, date, spec.fields, d.completed ? new Date(d.completed + 'T00:00:00Z') : null);
  for (const [k, v] of Object.entries(spec.extra || {})) later.set(k, v);
  for (const [k, v] of later) if (!stakes.has(k)) stakes.set(k, v);
  const re = BUYERS[d.id], pre = re ? buyerStakes(re, date) : new Map();
  const { prod, rem, hindsight: fieldValue, taxInh, remNow, prodAfter, synRows, items } = evalPackage(stakes, year, new Set(later.keys()), d.synergies ? null : (f) => synergyPct(d, re, pre, f), vy);
  if (!items.length) continue;
  // Adjusted price (shares valued at completion, tax assets taken out) when public; otherwise the headline price.
  // Global deals: the Norwegian part of the price, allocated by Norway's share (spec.alloc: { totalUsdM, share, basis }).
  const price = spec.alloc ? Math.round(spec.alloc.totalUsdM * spec.alloc.share) : spec.price ?? (d.priceAdjusted ? d.priceAdjusted.valueUsdM : d.valueUsdM);
  const realF = cpiNow / (cpi.get(vy) || cpiNow); // price in money of the valuation year (the adjusted price is valued at completion)
  // Company tax positions bought with the company (e.g. losses carried forward), where public – value at the deal date
  const taxPos = d.taxPosition ? d.taxPosition.valueUsdM * realF : 0;
  const synergy = dealSynergy(d, year, realF, synRows, vy);
  // Discoveries: all the seller held for company deals (no field list); for asset deals only those named in the spec
  const fz = evalFinds((spec.sellers && !spec.fields && !spec.shares ? findStakesAt(spec.sellers, date) : findsByName(spec.finds)).concat(findsByName(null, spec.estFinds)).map((x) => (spec.pkgFactor ? { ...x, share: r3(x.share * spec.pkgFactor) } : x)), vy);
  const pr = (spec.prospects || []).map((p) => prospectValue(p, vy)); const prV = pr.reduce((t, p) => t + p.valueUsdM, 0);
  const carry = spec.decomCarry ? carryValue(spec.decomCarry, vy) : 0;
  const otherV = (spec.otherValueUsdM || 0) * realF + carry;
  const hindsight = fieldValue + fz.v + prV + otherV + taxPos * Math.pow(1 + RATE, -(0.5 + V.TAX_LAG)) + synergy.pvUsdM; // tax position used in the deal year, paid like tax (half a year after mid-year), as on the deal pages
  const b = brent.get(year) ?? brent.get(year - 1);
  const m = {
    year, ...(vy !== year ? { valYear: vy } : {}), ...(ROLES[d.id] || {}), partial: !!spec.partial, note: spec.note || null, items,
    prodKboed: Math.round(prod / 0.365 * 10) / 10, remMmboe: Math.round(rem), brent: b,
    priceUsdM: price, headlineUsdM: d.valueUsdM, priceBasis: spec.alloc ? 'allocation' : d.priceAdjusted ? d.priceAdjusted.basis : spec.price != null ? 'estimate' : 'headline', ...(spec.alloc ? { alloc: spec.alloc } : {}), ...(spec.priceNote ? { priceNote: spec.priceNote } : {}), priceReal: price != null ? Math.round(price * realF) : null,
    perFlowing: price != null && prod > 0 ? Math.round(price * 1e6 / (prod / 0.365 * 1000)) : null,
    perBoe: price != null && rem > 0 ? Math.round(price / rem * 100) / 100 : null,
    perBoePctBrent: price != null && rem > 0 && b ? Math.round(price / rem / b * 1000) / 10 : null,
    hindsightValue: Math.round(hindsight), // real USD of the CPI base year, at the deal year (incl. tax deductions taken over and discoveries)
    finds: fz.items, findsValueUsdM: Math.round(fz.v), // discovery stakes in the package (Nye funn) and their value at the deal year
    ...(pr.length ? { prospects: pr, prospectsValueUsdM: prV } : {}), ...(otherV ? { otherValueUsdM: Math.round(otherV), otherNote: spec.otherNote || (spec.decomCarry && spec.decomCarry.note) } : {}),
    taxInheritedUsdM: Math.round(taxInh), // PV of deductions from the seller's past investments in the stakes
    taxPositionUsdM: taxPos ? Math.round(taxPos) : 0, // company tax positions (real)
    ...(d.sanctioned ? { sanctioned: SANCTIONED } : {}), // sanctioned additions counted in the base (gross MMboe per field)
    synergy, // buyer's synergies: after-tax real USD m per year (announced, low end, or the standard rule) and PV at 8 %
    ratio: price != null && hindsight > 0 ? Math.round(price * realF / hindsight * 100) / 100 : null,
    reserveGrowth: rem > 0 ? Math.round((prodAfter + remNow) / rem * 100) / 100 : null,
  };
  out[d.id] = m;
}
// Baseline: median price/value ratio of complete packages with a disclosed price. Systematic model gaps (upside,
// buyers' price decks and required returns) affect all deals alike, so each deal is judged relative to this.
// Deals marked 'early' (value depends on things not yet in Sodir's reserves) do not set the norm.
const verdictOf = (id) => (deals.find((x) => x.id === id) || {}).assessment?.verdict;
// Swaps are valued with the same model on both sides (the model's caution cancels out): judged on their raw ratio and
// kept out of the median.
const ratios = Object.entries(out).filter(([id, m]) => m.ratio && !m.partial && !m.swap && !m.shareDeal && verdictOf(id) !== 'early').map(([, m]) => m.ratio).sort((a, b) => a - b);
const baseline = ratios.length ? (ratios.length % 2 ? ratios[(ratios.length - 1) / 2] : (ratios[ratios.length / 2 - 1] + ratios[ratios.length / 2]) / 2) : 1;
for (const m of Object.values(out)) m.relative = m.shareDeal ? m.shareDeal.ratio : m.ratio && !m.partial ? (m.swap ? m.ratio : Math.round(m.ratio / baseline * 100) / 100) : null;
// (share deals are judged in the buyer's own currency – see ducMetrics – and kept out of the median, like swaps)
// Estimated discoveries used by a deal (not in Nye funn), stored so the deal pages can value them live
for (const m of Object.values(out)) {
  const ids = new Set([...(m.finds || []), ...(m.legs || []).flatMap((l) => l.finds || [])].map((x) => x.id).filter((id) => String(id).startsWith('est:')));
  if (ids.size) m.estDisc = [...ids].map((id) => findById.get(id));
}

// Reference figures for the deal pages, at the standard assumptions: break-even Brent for 8 % real after tax and the
// buyer's real return on the price. Each deal page compares its own (live) numbers with the median across deals, so a
// raw model figure (the model values all deals below market) is read against what a typical deal on the shelf needs.
const bySlug = new Map(data.fields.map((f) => [f.slug, f]));
function pkgFcf(m, year, deck) {
  const by = new Map();
  const add = (y, f, t) => { const o = by.get(y) || { f: 0, t: 0 }; o.f += f; o.t += t; by.set(y, o); };
  for (const it of m.items) {
    const f = bySlug.get(it.slug); if (!f) continue;
    for (const r of V.stakeCashflow(f, H, deck || {}, data.lastFullYear, { tiebacks: V.tiebacksOf(f, data.fields), ...((m.sanctioned || {})[f.slug] ? { remAdd: m.sanctioned[f.slug] } : {}) }, year)) add(r.year, r.fcf * it.share / 100, (r.tax || 0) * it.share / 100);
  }
  for (const it of m.finds || []) { const x = findById.get(it.id); if (!x) continue; for (const r of findRows(x, deck)) add(r.year, r.fcf * it.share / 100, (r.tax || 0) * it.share / 100); }
  if (m.taxPositionUsdM) add(year, m.taxPositionUsdM, -m.taxPositionUsdM);
  for (const [y, v] of m.synergy.rows) add(y, v, 0);
  return [...by.entries()].map(([y, o]) => [y, o.f, o.t]);
}
// Present value with tax paid half a year after the cash flow (V.pvCash), as on the deal pages
const pvAt = (rows, year, r) => rows.reduce((t, [y, v, tax]) => t + V.pvCash(v, tax, y - year + 0.5, r), 0);
const refs = [];
for (const [id, m] of Object.entries(out)) {
  if (m.swap || m.priceReal == null || m.partial) continue;
  if (m.duc) { if (verdictOf(id) !== 'early') refs.push(m.ref); continue; }
  const vy = m.valYear || m.year;
  const base = pkgFcf(m, vy);
  // highest rate at which the PV still covers the price (same convention as the deal pages)
  // (capped at 150 % like the pages, where the PV still covers the price even at that rate)
  let irr = pvAt(base, vy, 1.5) > m.priceReal ? 1.5 : null;
  if (irr == null) for (let r = 1.5; r > -0.2; r -= 0.01) if (pvAt(base, vy, r - 0.01) >= m.priceReal) { irr = bisect((x) => pvAt(base, vy, x) - m.priceReal, r - 0.01, r); break; }
  const fb = (b) => pvAt(pkgFcf(m, vy, { brent: b, gasEur: V.DEFAULTS.gasEur * b / V.DEFAULTS.brent }), vy, RATE) - m.priceReal;
  const be = fb(10) >= 0 ? 10 : fb(300) < 0 ? 300 : bisect(fb, 10, 300, 16); // clamped to the range shown on the pages
  m.ref = { irr: irr == null ? null : Math.round(irr * 1000) / 1000, be8: be == null ? null : Math.round(be) };
  if (verdictOf(id) !== 'early') refs.push(m.ref);
}
const med = (a) => { a = a.filter((x) => x != null).sort((x, y) => x - y); return a.length ? (a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2) : null; };
const typical = { irr: med(refs.map((x) => x.irr)), be8: med(refs.map((x) => x.be8)), n: refs.length };
console.log('Typical deal at standard assumptions:', typical, refs);
fs.writeFileSync(path.join(root, 'public', 'data', 'deal-metrics.json'), JSON.stringify({ generated: new Date().toISOString().slice(0, 10), baseYear: H.cpiBaseYear, discount: RATE, baseline: Math.round(baseline * 100) / 100, n: ratios.length, typical, metrics: out }, null, 1));
if (trace.length) console.log('Later fields:\n  ' + trace.join('\n  '));
for (const [id, m] of Object.entries(out)) {
  if (m.swap) { console.log(`${id.padEnd(28)} swap ` + m.legs.map((l) => `${l.from}→${l.to}: ${l.items.map((i) => i.field + ' ' + i.share + '%').join(', ')} value ${l.hindsightValue} cash ${l.cash}`).join(' | ')); continue; }
  console.log(`${id.padEnd(28)} prod ${String(m.prodKboed).padStart(6)} kboe/d  rem ${String(m.remMmboe).padStart(5)} MMboe  Brent ${m.brent}  price ${m.priceUsdM ?? '-'} (real ${m.priceReal ?? '-'})  $/flow ${m.perFlowing ?? '-'}  $/boe ${m.perBoe ?? '-'} (${m.perBoePctBrent ?? '-'}% Brent)  hindsight ${m.hindsightValue} (tax ${m.taxInheritedUsdM}+${m.taxPositionUsdM}, syn ${m.synergy.basis} ${m.synergy.pvUsdM})  ratio ${m.ratio ?? '-'}  growth ${m.reserveGrowth}`);
}
