// Builds public/data/discoveries.json: discoveries on the Norwegian shelf that have no plan for development and
// operation (PDO) yet, with operator, Sodir's resource estimate and an estimated development cost.
//
// Which discoveries: Sodir's activity status "Production in clarification phase" (resource class 4F),
// "Production likely but unclarified" (5F) and "Production not evaluated" (7F, mostly recent finds).
// "Production is unlikely" is left out – Sodir gives those no resource estimate.
//
// Development cost (real 2025 USD) is estimated from what developments on the shelf have actually cost:
//   - Total investment (history + Sodir's expected future investment) per field, converted to real USD with the
//     yearly USD/NOK rate and US CPI, divided by recoverable volume.
//   - Subsea tie-backs: fitted on fields approved since 2015 (costs fell after the 2010–2014 peak; the fit is tight).
//   - Standalone developments (own platform or FPSO): fitted on fields approved since 2005 (too few recent ones).
//   - Both fits have the form cost = a × volume^b, so the cost per barrel falls with size.
// The concept follows the distance to the nearest field with its own platform or FPSO that is producing or
// approved: a tie-back when within 50 km (80 km for gas, which is cheaper to pipe) and smaller than 300 million boe,
// otherwise a standalone development. Gas discoveries only count hosts that produce gas themselves (and so can
// process and export it). The Barents Sea gets 20 % extra (remoteness, little infrastructure).
// The range shown is ± one standard deviation of the fit (how much real projects have differed from it).
//
// Run: npm run build:discoveries (reads data/raw, which build-data downloads; also run at the end of build-data).
const fs = require('fs');
const path = require('path');

const RAW = path.join(__dirname, '..', 'data', 'raw');
const PUB = path.join(__dirname, '..', 'public', 'data');
const BOE = 6.29; // barrels per Sm³ o.e.
const STATUSES = ['Production in clarification phase', 'Production likely but unclarified', 'Production not evaluated'];
// Subsea-to-shore gas developments: their processing plants are on land (Melkøya, Nyhamna), so Sodir's facility
// register shows only seabed templates – but they are the gas hubs of their areas (Askeladd and Albatross tie into
// Snøhvit). They count as hosts for gas discoveries.
const SHORE_HUBS = new Set(['snohvit', 'ormen-lange']);
const HOST_KM = 50; const HOST_KM_GAS = 80; const TIEBACK_MAX_MMBOE = 300; const BARENTS = 1.2;

function parseCsv(text) {
  const rows = []; let row = []; let field = ''; let q = false;
  text = text.replace(/^﻿/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; } else field += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(field); field = ''; if (row.length > 1 || row[0] !== '') rows.push(row); row = []; }
    else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  const [head, ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] ?? '').trim()])));
}
const read = (name) => parseCsv(fs.readFileSync(path.join(RAW, `${name}.csv`), 'utf8'));
const num = (s) => { const v = parseFloat(String(s).replace(',', '.')); return Number.isFinite(v) ? v : 0; };
const km = (a, b) => {
  const r = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
};

// Fit cost = a × V^b (least squares in logs). Returns { a, b, sd, n }.
function fit(points) {
  const xs = points.map((p) => Math.log(p.mmboe)); const ys = points.map((p) => Math.log(p.usdM));
  const mx = xs.reduce((s, v) => s + v, 0) / xs.length; const my = ys.reduce((s, v) => s + v, 0) / ys.length;
  const b = xs.reduce((s, x, i) => s + (x - mx) * (ys[i] - my), 0) / xs.reduce((s, x) => s + (x - mx) ** 2, 0);
  const a = Math.exp(my - b * mx);
  const sd = Math.sqrt(ys.reduce((s, y, i) => s + (y - Math.log(a) - b * xs[i]) ** 2, 0) / Math.max(1, ys.length - 2));
  return { a: +a.toFixed(3), b: +b.toFixed(4), sd: +sd.toFixed(3), n: points.length };
}

const isStandalone = (f) => { const o = f.fac?.own; return Boolean(o && o.gbs + o.steelLarge + o.steelSmall + o.floater + o.onshore > 0 && !f.fac.tieback); };

function calibrate(fields, hist) {
  const fx = new Map(hist.usdnok); const cpi = new Map(hist.cpi);
  const cpiNow = cpi.get(2025) ?? [...cpi.values()].at(-1);
  const fxNow = fx.get(2025) ?? 10.5;
  const pts = [];
  for (const f of fields) {
    if (!f.approved || f.approved < 2005 || !f.rec || f.rec.oe <= 0.3) continue;
    let usd = 0;
    for (const [y, mnok] of f.inv || []) usd += (mnok / (fx.get(y) || fxNow)) * (cpiNow / (cpi.get(y) || cpiNow));
    if (f.invExp) usd += f.invExp.mnok / fxNow;
    if (usd <= 0) continue;
    pts.push({ name: f.name, year: f.approved, mmboe: f.rec.oe * BOE, usdM: usd, standalone: isStandalone(f) });
  }
  const tieback = fit(pts.filter((p) => !p.standalone && p.year >= 2015));
  const standalone = fit(pts.filter((p) => p.standalone));
  return { tieback, standalone, basis: { tieback: 'subsea tie-backs approved 2015–', standalone: 'standalone developments approved 2005–' } };
}

function build() {
  const fieldsData = JSON.parse(fs.readFileSync(path.join(PUB, 'fields.json'), 'utf8'));
  const fields = fieldsData.fields || fieldsData;
  const hist = JSON.parse(fs.readFileSync(path.join(PUB, 'history.json'), 'utf8'));
  const model = calibrate(fields, hist);

  const reserves = new Map(read('discovery_reserves').map((r) => [r.dscNpdidDiscovery, r]));
  // Current licensees of each production licence (no end date): [[company, share %]], largest first.
  const licensees = new Map();
  for (const r of read('licence_licensee_hst')) {
    if (r.prlLicenseeDateValidTo) continue;
    if (!licensees.has(r.prlName)) licensees.set(r.prlName, []);
    licensees.get(r.prlName).push([r.cmpLongName, num(r.prlLicenseeInterest)]);
  }
  for (const l of licensees.values()) l.sort((x, y) => y[1] - x[1]);
  const wells = new Map(read('wellbore_exploration_all').map((w) => [w.wlbNpdidWellbore, w]));
  const hosts = fields.filter((f) => (isStandalone(f) || SHORE_HUBS.has(f.slug)) && ['Producing', 'Approved for production'].includes(f.status) && Number.isFinite(f.lat))
    .map((f) => ({ name: f.name, slug: f.slug, lat: f.lat, lon: f.lon, gas: f.hc !== 'OIL' }));

  // Development cost from the fitted model: tie-back or standalone, by size; Barents Sea developments cost more.
  const costOf = (concept, mmboe, area) => {
    const m = model[concept];
    const mid = m.a * Math.max(mmboe, 1) ** m.b * (area === 'Barents sea' ? BARENTS : 1);
    return { usdM: Math.round(mid), low: Math.round(mid * Math.exp(-m.sd)), high: Math.round(mid * Math.exp(m.sd)) };
  };

  const out = [];
  for (const d of read('discovery')) {
    if (!STATUSES.includes(d.dscCurrentActivityStatus)) continue;
    const res = reserves.get(d.dscNpdidDiscovery);
    const w = wells.get(d.wlbNpdidWellbore);
    const lat = w ? num(w.wlbNsDecDeg) : null; const lon = w ? num(w.wlbEwDecDeg) : null;
    const oe = res ? num(res.dscRecoverableOe) : null;
    const mmboe = oe != null ? oe * BOE : null;
    const label = (d.dscName.match(/\(([^)]+)\)/) || [])[1] || d.dscName;
    const gas = /GAS/.test(d.dscHcType) && !/OIL/.test(d.dscHcType);
    let host = null;
    if (lat) {
      // A gas discovery needs a host that handles and exports gas (an oil-only field such as Goliat cannot take it).
      for (const h of hosts) { if (gas && !h.gas) continue; const dist = km({ lat, lon }, h); if (!host || dist < host.km) host = { name: h.name, slug: h.slug, km: dist }; }
    }
    let concept = null; let cost = null;
    if (mmboe != null && mmboe > 0) {
      const tie = host && host.km <= (gas ? HOST_KM_GAS : HOST_KM) && mmboe < TIEBACK_MAX_MMBOE;
      concept = tie ? 'tieback' : 'standalone';
      cost = costOf(concept, mmboe, d.nmaName);
    }
    out.push({
      id: d.dscNpdidDiscovery, name: label, wellName: d.dscName, slugName: d.dscName,
      status: d.dscCurrentActivityStatus, hc: d.dscHcType || null, area: d.nmaName, operator: d.cmpLongName || null,
      year: num(d.dscDiscoveryYear) || null, licence: d.dscOwnerName || null,
      // Owners: the licensees of the production licence that holds the discovery (unit areas are not split out).
      owners: /^PRODUCTION LICEN[CS]E$/.test(d.dscOwnerKind) ? licensees.get(d.dscOwnerName) || [] : [],
      lat: lat ? +lat.toFixed(4) : null, lon: lon ? +lon.toFixed(4) : null, waterDepth: w ? num(w.wlbWaterDepth) || null : null,
      resClass: res?.dscReservesRC || null,
      rec: res ? { oil: num(res.dscRecoverableOil), gas: num(res.dscRecoverableGas), ngl: num(res.dscRecoverableNGL), cond: num(res.dscRecoverableCondensate), oe } : null,
      mmboe: mmboe != null ? +mmboe.toFixed(1) : null,
      concept, host: host ? { name: host.name, slug: host.slug, km: Math.round(host.km) } : null,
      capex: cost, url: d.dscFactPageUrl,
    });
  }
  // Manual corrections Sodir has not registered yet (data/discovery-overrides.json), e.g. a new operator after a deal.
  let fixes = {};
  try { fixes = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'discovery-overrides.json'), 'utf8')); } catch { /* none */ }
  for (const d of out) {
    const x = fixes[d.id];
    if (!x) continue;
    if (x.operator) { d.sodirOperator = d.operator; d.operator = x.operator; console.log(`Override for ${d.name}: operator ${d.sodirOperator} → ${d.operator}`); }
    // A host the licensees have announced (field slug): a tie-back to that field, whatever the nearest host is.
    if (x.host) {
      const f = fields.find((g) => g.slug === x.host);
      if (!f) throw new Error(`discovery-overrides: unknown host field "${x.host}" for ${d.name}`);
      d.host = { name: f.name, slug: f.slug, km: Number.isFinite(f.lat) && d.lat ? Math.round(km({ lat: d.lat, lon: d.lon }, f)) : null, planned: true };
      d.concept = 'tieback';
      if (d.mmboe > 0) d.capex = costOf('tieback', d.mmboe, d.area);
      console.log(`Override for ${d.name}: host ${d.host.name} (${d.host.km} km), tie-back`);
    }
    // A sanctioned development (PDO submitted / FID taken, not yet registered by Sodir): its announced first full year of
    // production, used by the valuation instead of the generic PDO lead and build time.
    if (x.firstYear) { d.firstYear = x.firstYear; d.sanctioned = true; console.log(`Override for ${d.name}: sanctioned, first full production year ${x.firstYear}`); }
    if (x.note) d.note = x.note;
  }
  out.sort((a, b) => (b.mmboe ?? -1) - (a.mmboe ?? -1));
  const file = path.join(PUB, 'discoveries.json');
  fs.writeFileSync(file, JSON.stringify({ generated: new Date().toISOString().slice(0, 10), source: 'Sokkeldirektoratet (Sodir) FactPages, NLOD', model, discoveries: out }));
  const withRes = out.filter((d) => d.mmboe != null);
  console.log(`Discoveries without PDO: ${out.length} (${withRes.length} with Sodir resource estimate, ${Math.round(withRes.reduce((s, d) => s + d.mmboe, 0))} MMboe; estimated development cost ${Math.round(withRes.reduce((s, d) => s + (d.capex?.usdM || 0), 0) / 1000)} bn USD)`);
  console.log(`Cost model: tie-back ${model.tieback.a}×V^${model.tieback.b} (n=${model.tieback.n}, sd ${model.tieback.sd}); standalone ${model.standalone.a}×V^${model.standalone.b} (n=${model.standalone.n}, sd ${model.standalone.sd})`);
  return out;
}

module.exports = { build, calibrate, fit };
if (require.main === module) build();
