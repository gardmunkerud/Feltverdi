// Peace Scenario model (v3). Computes the market baseline, the status quo (no settlement), the scenario tree (full peace,
// Middle East only, Ukraine only, status quo, escalation), driver bridges, empirical bands, and shelf values with the
// site's own valuation engine on year-by-year price decks.
// Run from the repo root: node peace-loop/model.js  → writes peace-loop/model_out.json and prints a summary.
const fs = require('fs');
const pth = require('path');
const ROOT = pth.join(__dirname, '..');
const Y = [2027, 2028, 2029, 2030, 2031];
const r1 = (x) => Math.round(x * 10) / 10, r2 = (x) => Math.round(x * 100) / 100;
const sum = (a) => a.reduce((s, x) => s + x, 0);
const mean = (a) => sum(a) / a.length;

// ---------------------------------------------------------------------------------------------------------------
// 1. Conventions
const usdDefl = { 2026: 1.030, 2027: 1.057, 2028: 1.081, 2029: 1.105, 2030: 1.128, 2031: 1.151 }; // US CPI, 2025 = 1
const eurDefl = { 2026: 1.026, 2027: 1.048, 2028: 1.069, 2029: 1.090, 2030: 1.112, 2031: 1.134 }; // euro HICP, 2025 = 1
const EURUSD = 1.15, MWH_PER_BOE = 1.75;

// ---------------------------------------------------------------------------------------------------------------
// 2. Market baseline B (a probability-weighted market expectation: it already prices some chance of peace and of escalation)
// Brent Cal-27 from the 30 Nov 2026 curve: Jan 94.9, Feb 90.5, Dec ≈ 77, straight line Feb→Dec.
const cal27 = (94.9 + 11 * (90.5 + 77) / 2) / 12;
const oilAnchors = [
  { y: 2027, id: 'eia', src: 'EIA STEO Nov 2026', nom: 86, w: 1 },
  { y: 2027, id: 'wb', src: 'World Bank CMO Oct 2026', nom: 79, w: 1 },
  { y: 2027, id: 'curve', src: 'Brent curve Cal-27 (30 Nov 2026, Jan 94.9 / Feb 90.5 / Dec 77)', nom: r1(cal27), w: 1 },
  { y: 2028, id: 'curve', src: 'Brent curve Cal-28 ≈ 76 (late-Nov WTI strip 71–72 for late 2028 + Brent–WTI ≈ 4)', nom: 76, w: 2 },
  { y: 2028, id: 'ecb', src: 'ECB futures (19 Aug 2026), pre-October', nom: 73.6, w: 1 },
  { y: 2029, id: 'curve', src: 'Brent curve 2029 ≈ 73 (Aug–Nov notes: 72–75 beyond 2028)', nom: 73, w: 1 },
  { y: 2030, id: 'curve', src: 'Brent curve 2030 ≈ 72.5', nom: 72.5, w: 1 },
  { y: 2031, id: 'curve', src: 'Brent curve 2031 ≈ 72.5', nom: 72.5, w: 1 },
];
const ieaSteps = (y) => 68 + 0.7 * (y - 2025); // IEA WEO 2026 STEPS, real 2025 ($68 → $75 in 2035) – a policy scenario
oilAnchors.forEach((a) => { a.real = r1(a.nom / usdDefl[a.y]); });
const half = (x) => Math.round(x * 2) / 2;
const B = { oil: {}, gas: {} };
for (const y of [2027, 2028]) { const L = oilAnchors.filter((a) => a.y === y); B.oil[y] = half(sum(L.map((a) => a.real * a.w)) / sum(L.map((a) => a.w))); }
// 2029–31: long-dated futures are thin and carry a risk premium; IEA STEPS is a policy scenario. Equal blend.
for (const y of [2029, 2030, 2031]) B.oil[y] = half((oilAnchors.find((a) => a.y === y).real + ieaSteps(y)) / 2);

// TTF: indicative ICE Endex monthly quotes (Oct–Nov 2026 snapshot): Jan-27 84.7 … Dec-27 59.5 → Cal-27 ≈ 68 nominal.
// Cal-28 not observed: Cal-27 × 0.70 (the Cal-28/Cal-27 ratio of the August curve, 30.3 / 43.3) ≈ 47.6 nominal.
const gasAnchors = [
  { y: 2027, src: 'TTF curve Cal-27 ≈ 68 (ICE Endex months, Jan-27 84.7 … Dec-27 59.5, indicative)', nom: 68 },
  { y: 2028, src: 'TTF Cal-28 ≈ Cal-27 × 0.70 (August curve shape)', nom: r1(68 * 30.3 / 43.3) },
  { y: 2028, src: 'Older anchors (pre-October, for reference only): ECB Aug 30.3; National Budget USD 9.2/MMBtu = 27.3', nom: null },
  { y: 2035, src: 'IEA WEO 2026 STEPS EU import price USD 5.7/MMBtu', nom: null, real: 16.9 },
];
gasAnchors.forEach((a) => { if (a.nom != null) a.real = r1(a.nom / eurDefl[a.y]); });
B.gas[2027] = Math.round(gasAnchors[0].real);
B.gas[2028] = Math.round(gasAnchors[1].real);
// 2029–31: Qatar trains 4 and 6 back from mid-2029 (QatarEnergy), North Field East/South and the US wave → fast decline,
// then towards the IEA STEPS 2035 level (€17).
B.gas[2029] = 35; B.gas[2030] = 29; B.gas[2031] = 25;

// ---------------------------------------------------------------------------------------------------------------
// 3. Scenario deltas against the STATUS QUO (no settlement, conflicts contained). Deltas are computed in a loop because
//    OPEC+ and shale respond to the price.
const OIL_C = 0.06;        // Brent falls 6 % of its level per 1 mb/d of net extra supply (≈ 1 % of world supply)
const DECAY = 0.5;         // half of last year's stock overhang remains (2017–18: OECD surplus stocks cleared in ≈ 2 years)
const SHALE_K = 0.025;     // mb/d less US supply per $1/bbl of last year's price gap (2014–16: −$45 → −1.1 mb/d)
const SHALE_PERSIST = 0.8;
const opecShare = (p) => Math.min(0.9, Math.max(0, Math.min(0.7, Math.max(0.3, 0.3 + (70 - p) * (0.4 / 12))) + K.opecShift)); // 30 % at ≥ $70 → 70 % at ≤ $58
const GAS_C = 0.006;       // TTF falls 0.6 % of its level per bcm/yr of extra LNG (10 bcm ≈ 1.7 % of LNG trade → ≈ 6 %)
const OIL_LINK = 0.125 * 0.3 * 3.412 / EURUSD; // €/MWh per $/bbl
const K = { shale: SHALE_K, link: OIL_LINK, coef: 1, opecShift: 0, coefPath: null, gasC: null }; // mutable for sensitivities and the parameter simulation

// Exogenous volumes for full peace (mb/d and bcm/yr), each with its basis in the analysis.
const FULL = {
  oil: { iran: [0, 1.0, 1.25, 1.3, 1.3], russia: [0, 0.3, 0.5, 0.5, 0.5], gulf: [0.1, 0.3, 0.1, 0, 0], restock: [0, -0.3, -0.2, 0, 0], recon: [0, -0.05, -0.1, -0.15, -0.15] },
  oilPrem: [-1, -0.5, 0, 0, 0], oilFrt: [0, -1, -1, -0.5, -0.5],
  gas: { ruLng: [0, 2, 5, 8, 8], qatar: [0, 0, 2, 0, 0], ship: [1, 2, 1, 0, 0], ukraine: [0, 1, 3, 3, 3], storage: [0, -2, 0, 0, 0] },
  gasPrem: [-2, -2, -1, -0.5, -0.5],
};
// Iran ceiling: exports can at most return from ≈ 0.25 mb/d under the blockade to the pre-war ≈ 1.6 mb/d (+1.35 mb/d).
const IRAN_CAP = 1.35;
const scaleObj = (o, f) => Object.fromEntries(Object.entries(o).map(([k, a]) => [k, a.map((x) => x * (f[k] ?? 1))]));
const mkScen = (FULL) => ({
  full: FULL,
  me: { oil: scaleObj(FULL.oil, { russia: 0, recon: 0.5 }), oilPrem: FULL.oilPrem.map((x) => x * 0.7), oilFrt: FULL.oilFrt, gas: scaleObj(FULL.gas, { ruLng: 0, ukraine: 0, storage: 0.5 }), gasPrem: FULL.gasPrem.map((x) => x * 0.6) },
  ua: { oil: scaleObj(FULL.oil, { iran: 0, gulf: 0, restock: 0.3, recon: 0.5 }), oilPrem: FULL.oilPrem.map((x) => x * 0.3), oilFrt: FULL.oilFrt.map(() => 0), gas: scaleObj(FULL.gas, { qatar: 0, ship: 0, storage: 0.5 }), gasPrem: FULL.gasPrem.map((x) => x * 0.4) },
});
const SCEN = mkScen(FULL);
// Escalation (Hormuz closed again / renewed war): Goldman's risk case ≈ $100 in 2027; the Oct 2026 TTF spike > €100.
const ESC = { oil: [18, 12, 6, 3, 2], gas: [20, 10, 5, 3, 2] };
const PROBS = { full: 0.25, me: 0.2, ua: 0.15, sq: 0.3, esc: 0.1 };
const PROB = PROBS;

function oilDelta(sq, sc, opts = {}) {
  const gross = Y.map((_, i) => sc.oil.iran[i] + sc.oil.russia[i] + sc.oil.gulf[i]);
  const rows = { opec: [], shale: [], net: [], S: [], vol: [], tot: [] };
  let S = 0, shale = 0, prevGap = 0, prevOpec = 0;
  for (let i = 0; i < Y.length; i++) {
    shale = SHALE_PERSIST * shale + K.shale * prevGap; // prevGap ≤ 0
    // OPEC+ reacts to the price it sees (last year's peace price), with a half-year lag in the first year of new barrels
    const pPrev = i ? sq[i - 1] + rows.tot[i - 1] : sq[i];
    let share = opts.opecShare != null ? opts.opecShare : opecShare(pPrev);
    if (i === 1) share *= 0.5;
    const opec = -share * gross[i] + (opts.opecExtra ? opts.opecExtra[i] : 0);
    const net = gross[i] + sc.oil.restock[i] + sc.oil.recon[i] + opec + shale;
    S = DECAY * S + net;
    const vol = -(K.coefPath ? K.coefPath[i] : OIL_C * K.coef) * sq[i] * S * (opts.coefScale || 1);
    const tot = sc.oilPrem[i] + sc.oilFrt[i] + vol;
    rows.opec.push(r2(opec)); rows.shale.push(r2(shale)); rows.net.push(r2(net)); rows.S.push(r2(S)); rows.vol.push(r1(vol)); rows.tot.push(r1(sc.oilPrem[i] + sc.oilFrt[i] + r1(vol)));
    prevGap = tot; prevOpec = opec;
  }
  rows.gross = gross;
  return rows;
}
function gasDelta(sqG, sc, dBrent, extra = {}) {
  const vols = { ...sc.gas, ...extra };
  const net = Y.map((_, i) => sum(Object.values(vols).map((a) => a[i])));
  const vol = net.map((n, i) => r1(-(K.gasC ?? GAS_C) * sqG[i] * n));
  const link = dBrent.map((d) => r1(d * K.link));
  const tot = Y.map((_, i) => r1(sc.gasPrem[i] + vol[i] + link[i]));
  return { net, vol, link, prem: sc.gasPrem, tot };
}
// Status quo SQ solves  B = SQ + Σ p_s · Δ_s(SQ)  (the market baseline is the probability-weighted outcome).
function solve(bO = Y.map((y) => B.oil[y]), bG = Y.map((y) => B.gas[y]), PROB = PROBS, SCEN = mkScen(FULL)) {
  let sqO = bO.slice(), sqG = bG.slice(), D;
  for (let it = 0; it < 50; it++) {
    D = {};
    for (const k of ['full', 'me', 'ua']) { const o = oilDelta(sqO, SCEN[k]); D[k] = { oil: o, gas: gasDelta(sqG, SCEN[k], o.tot) }; }
    const eO = Y.map((_, i) => PROB.full * D.full.oil.tot[i] + PROB.me * D.me.oil.tot[i] + PROB.ua * D.ua.oil.tot[i] + PROB.esc * ESC.oil[i]);
    const eG = Y.map((_, i) => PROB.full * D.full.gas.tot[i] + PROB.me * D.me.gas.tot[i] + PROB.ua * D.ua.gas.tot[i] + PROB.esc * ESC.gas[i]);
    sqO = bO.map((b, i) => b - eO[i]); sqG = bG.map((b, i) => b - eG[i]);
  }
  return { bO, bG, sqO: sqO.map(r1), sqG: sqG.map(r1), D };
}
const S0 = solve();
const { bO, bG, sqO, sqG, D } = S0;
const path = (base, d) => base.map((v, i) => r1(v + d[i]));
const peaceO = path(sqO, D.full.oil.tot), peaceG = path(sqG, D.full.gas.tot);
const scenPaths = {
  full: { oil: peaceO, gas: peaceG }, me: { oil: path(sqO, D.me.oil.tot), gas: path(sqG, D.me.gas.tot) }, ua: { oil: path(sqO, D.ua.oil.tot), gas: path(sqG, D.ua.gas.tot) },
  sq: { oil: sqO, gas: sqG }, esc: { oil: path(sqO, ESC.oil), gas: path(sqG, ESC.gas) },
};
const wO = Y.map((_, i) => r1(sum(Object.keys(PROB).map((k) => PROB[k] * scenPaths[k].oil[i]))));
const wG = Y.map((_, i) => r1(sum(Object.keys(PROB).map((k) => PROB[k] * scenPaths[k].gas[i]))));

// Premium check: how much of the SQ price is risk premium? Compare SQ with a no-conflict reference (Goldman "Hormuz open"
// $75 nominal for 2027 = $71 real; IEA STEPS from 2028) after the volume effect of the barrels peace brings back.
const noConflict = Y.map((y) => (y === 2027 ? r1(75 / usdDefl[2027]) : r1(ieaSteps(y))));
const premCheck = Y.map((y, i) => ({ y, sq: sqO[i], ref: noConflict[i], gap: r1(sqO[i] - noConflict[i]), volPart: r1(-D.full.oil.vol[i]), premInModel: -FULL.oilPrem[i] }));

// Named cases conditional on peace
const pw = oilDelta(sqO, FULL, { opecShare: 0, opecExtra: [0, 0.2, 0.4, 0.3, 0.1] }); // OPEC+ price war
const firm = oilDelta(sqO, { ...FULL, oil: { ...FULL.oil, restock: [0, -0.5, -0.4, -0.2, 0] } }, { opecShare: 0.8 });
const caseO = { priceWar: path(sqO, pw.tot), firm: path(sqO, firm.tot) };
const caseG = { ruPipe: path(sqG, gasDelta(sqG, FULL, D.full.oil.tot, { ruPipe: [0, 0, 15, 20, 20] }).tot), firm: path(sqG, gasDelta(sqG, { ...FULL, gas: { ...FULL.gas, storage: [0, -4, -3, -2, -2] } }, firm.tot).tot) };
// Timing: peace a year later (end-2028) – v5: re-run through the model. Every volume and premium vector moves one year
// later (2027 keeps only the status quo), and OPEC+, shale and the overhang respond as in the central case.
const lag1 = (a) => [0, ...a.slice(0, 4)];
const SLIP = JSON.parse(JSON.stringify(FULL));
for (const g of ['oil', 'gas']) for (const k of Object.keys(SLIP[g])) SLIP[g][k] = lag1(FULL[g][k]);
SLIP.oilPrem = lag1(FULL.oilPrem); SLIP.oilFrt = lag1(FULL.oilFrt); SLIP.gasPrem = lag1(FULL.gasPrem);
const slipOd = oilDelta(sqO, SLIP);
const slipO = slipOd.tot, slipG = gasDelta(sqG, SLIP, slipOd.tot).tot;

// Sensitivities (2028–31 average Brent / TTF, full peace) – a tornado table
const avg4 = (a) => mean(a.slice(1));
function variant(mod) {
  const sc = JSON.parse(JSON.stringify(FULL)); const o = mod(sc) || {};
  const od = oilDelta(sqO, sc, o); const gd = gasDelta(sqG, sc, od.tot);
  return { oil: r1(avg4(path(sqO, od.tot))), gas: r1(avg4(path(sqG, gd.tot))) };
}
const tornado = [
  ['Iran ramp −0.5 / +0.35 mb/d (cap)', variant((s) => { s.oil.iran = s.oil.iran.map((x) => Math.max(0, x - 0.5)); }), variant((s) => { s.oil.iran = s.oil.iran.map((x, i) => (i ? Math.min(IRAN_CAP, x + 0.5) : x)); })],
  ['OPEC+ offset 30 % / 70 %', variant(() => ({ opecShare: 0.3 })), variant(() => ({ opecShare: 0.7 }))],
  ['Price per mb/d ±33 % (4 % / 8 %)', variant(() => ({ coefScale: 4 / 6 })), variant(() => ({ coefScale: 8 / 6 }))],
  ['Premium removal 0 / 2× ', variant((s) => { s.oilPrem = s.oilPrem.map(() => 0); s.gasPrem = s.gasPrem.map(() => 0); }), variant((s) => { s.oilPrem = s.oilPrem.map((x) => 2 * x); s.gasPrem = s.gasPrem.map((x) => 2 * x); })],
  ['Russian LNG 0 / +50 %', variant((s) => { s.gas.ruLng = s.gas.ruLng.map(() => 0); }), variant((s) => { s.gas.ruLng = s.gas.ruLng.map((x) => x * 1.5); })],
].map(([name, lo, hi]) => ({ name, lo, hi }));
const central = { oil: r1(avg4(peaceO)), gas: r1(avg4(peaceG)) };

// ---------------------------------------------------------------------------------------------------------------
// 4. Bands from history: real annual averages (World Bank Pink Sheet via history.json, US CPI to 2025 money).
const H = JSON.parse(fs.readFileSync(pth.join(ROOT, 'public/data/history.json'), 'utf8'));
const cpi = new Map(H.cpi.map(([y, v]) => [y, v]));
const realH = H.prices.map(([y, b, g]) => ({ y, b: b * cpi.get(2025) / cpi.get(y), g: g * cpi.get(2025) / cpi.get(y) }));
const sd = (a) => { const m = mean(a); return Math.sqrt(sum(a.map((x) => (x - m) ** 2)) / (a.length - 1)); };
function hSigma(key, from, h) {
  const rows = realH.filter((r) => r.y >= from);
  const ch = []; for (let i = h; i < rows.length; i++) ch.push(Math.log(rows[i][key] / rows[i - h][key]));
  return sd(ch);
}
const sigB = Y.map((y) => r2(hSigma('b', 1987, y - 2026)));
const sigG = Y.map((y) => r2(hSigma('g', 2005, y - 2026)));
const lc = (key) => realH.filter((r) => r.y >= 2005).map((r, i, a) => (i ? Math.log(r[key] / a[i - 1][key]) : null)).slice(1);
const cb = lc('b'), cg = lc('g');
const rho = r2(sum(cb.map((x, i) => (x - mean(cb)) * (cg[i] - mean(cg)))) / ((cb.length - 1) * sd(cb) * sd(cg)));
// Historical moves include geopolitical regime shifts, which the scenario tree now models explicitly. Within a scenario
// we use 75 % of the historical σ (judgement), and the tree adds the rest.
const WITHIN = 0.75;
const RHO_CRISIS = 0.95;
let seed = 12345; const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const gauss = () => { let u = 0, v = 0; while (u === 0) u = rnd(); v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
function simulate(n, pick) {
  const o = Y.map(() => []), g = Y.map(() => []);
  for (let k = 0; k < n; k++) {
    const s = pick();
    // v5 crisis regime: in the escalation branch oil and gas move together (ρ = 0.95, as in 2022) with full historical σ
    const cr = s === 'esc', rr = cr ? RHO_CRISIS : rho, wf = cr ? 1 : WITHIN;
    for (let i = 0; i < Y.length; i++) {
      const z1 = gauss(), z2 = rr * z1 + Math.sqrt(1 - rr * rr) * gauss();
      o[i].push(scenPaths[s].oil[i] * Math.exp(wf * sigB[i] * z1 - 0.5 * (wf * sigB[i]) ** 2));
      g[i].push(scenPaths[s].gas[i] * Math.exp(wf * sigG[i] * z2 - 0.5 * (wf * sigG[i]) ** 2));
    }
  }
  const q = (arr, p) => { const s = arr.slice().sort((a, b) => a - b); return s[Math.floor(p * (s.length - 1))]; };
  const qs = (A) => ({ p10: A.map((a) => Math.round(q(a, 0.1))), p50: A.map((a) => Math.round(q(a, 0.5))), p90: A.map((a) => Math.round(q(a, 0.9))), mean: A.map((a) => r1(mean(a))) });
  return { oil: qs(o), gas: qs(g), rawO: o };
}
const keys = Object.keys(PROB); const cdf = []; keys.reduce((c, k) => { cdf.push([c + PROB[k], k]); return c + PROB[k]; }, 0);
const MCpeace = simulate(20000, () => 'full');
const MCall = simulate(20000, () => { const u = rnd(); return (cdf.find(([c]) => u <= c) || cdf[cdf.length - 1])[1]; });
const pctOf = (arrs, vals) => vals.map((v, i) => Math.round(100 * arrs[i].filter((x) => x <= v).length / arrs[i].length));
const priceWarPct = pctOf(MCpeace.rawO, caseO.priceWar);
const firmPct = pctOf(MCpeace.rawO, caseO.firm);

// ---------------------------------------------------------------------------------------------------------------
// 5. Long-run deck and shelf values (site valuation engine, post-tax NPV at 8 % real, NOK at USD/NOK 10)
const GAS26 = (() => { const eur = H.ytd.gas * 3.412 / EURUSD / eurDefl[2026]; return Math.round((10 * eur + 2 * 72 / eurDefl[2026]) / 12); })();
const LY = [2032, 2033, 2034, 2035];
const lrBase = (v31, end) => LY.map((y) => r1(v31 + (end - v31) * (y - 2031) / 4));
const gapHalve = (g31) => LY.map((y, i) => (y === 2035 ? 0 : r1(g31 * Math.pow(0.5, i + 1))));
const LR = {
  oil: { base: lrBase(bO[4], 75), sq: lrBase(sqO[4], 75) }, gas: { base: lrBase(bG[4], 17), sq: lrBase(sqG[4], 17) },
};
LR.oil.sq = LR.oil.base.map((v, i) => r1(v + gapHalve(sqO[4] - bO[4])[i])); LR.gas.sq = LR.gas.base.map((v, i) => r1(v + gapHalve(sqG[4] - bG[4])[i]));
LR.oil.peace = LR.oil.base.map((v, i) => r1(v + gapHalve(peaceO[4] - bO[4])[i]));
LR.gas.peace = LR.gas.base.map((v, i) => r1(v + gapHalve(peaceG[4] - bG[4])[i]));
const deck = (o, g, lo, lg) => ({ brent: Object.fromEntries([[2026, 94], ...Y.map((y, i) => [y, o[i]]), ...LY.map((y, i) => [y, lo[i]])]), gasEur: Object.fromEntries([[2026, GAS26], ...Y.map((y, i) => [y, g[i]]), ...LY.map((y, i) => [y, lg[i]])]) });
const decks = { baseline: deck(bO, bG, LR.oil.base, LR.gas.base), sq: deck(sqO, sqG, LR.oil.sq, LR.gas.sq), peace: deck(peaceO, peaceG, LR.oil.peace, LR.gas.peace) };
const V = require(pth.join(ROOT, 'public/js/valuation.js'));
const FD = JSON.parse(fs.readFileSync(pth.join(ROOT, 'public/data/fields.json'), 'utf8'));
const shelf = (a) => { let s = 0; for (const v of V.valueAll(FD.fields, { ...V.DEFAULTS, gasDecline: false, ...a }, FD.lastFullYear).values()) s += v.npv; return s; };
const NOK = (usdMM, fx = 10) => Math.round(usdMM * fx / 1000); // NOK bn
const shift = (dk, db, dg) => ({ brent: Object.fromEntries(Object.entries(dk.brent).map(([y, v]) => [y, v + db])), gasEur: Object.fromEntries(Object.entries(dk.gasEur).map(([y, v]) => [y, v + dg])) });
const val = {
  defaults: NOK(shelf({ gasDecline: true })),
  baseline: NOK(shelf({ pricePath: decks.baseline })),
  sq: NOK(shelf({ pricePath: decks.sq })),
  peace: NOK(shelf({ pricePath: decks.peace })),
  peaceFx: NOK(shelf({ pricePath: decks.peace, usdnok: 10.2 }), 10.2),
  perBrent: NOK(shelf({ pricePath: shift(decks.baseline, 1, 0) })) - NOK(shelf({ pricePath: decks.baseline })),
  perGas: NOK(shelf({ pricePath: shift(decks.baseline, 0, 1) })) - NOK(shelf({ pricePath: decks.baseline })),
};
// Gas-heavy vs oil-heavy: value change peace vs baseline for fields by gas share of remaining reserves
const mixOf = (f) => V.mix(f).gas;
const groups = { gas: [], oil: [] };
const vb = V.valueAll(FD.fields, { ...V.DEFAULTS, gasDecline: false, pricePath: decks.baseline }, FD.lastFullYear);
const vp = V.valueAll(FD.fields, { ...V.DEFAULTS, gasDecline: false, pricePath: decks.peace }, FD.lastFullYear);
for (const f of FD.fields) { const b = vb.get(f.slug), p = vp.get(f.slug); if (!b || b.npv <= 0) continue; (mixOf(f) >= 0.5 ? groups.gas : groups.oil).push([b.npv, p.npv]); }
const grpChg = (g) => r1((sum(g.map((x) => x[1])) / sum(g.map((x) => x[0])) - 1) * 100);
val.gasHeavy = grpChg(groups.gas); val.oilHeavy = grpChg(groups.oil);

// ---------------------------------------------------------------------------------------------------------------
// 6. Robustness (v4)
const avgPeace = (S) => ({ oil: r1(avg4(path(S.sqO, S.D.full.oil.tot))), gas: r1(avg4(path(S.sqG, S.D.full.gas.tot))), dOil: r1(avg4(path(S.sqO, S.D.full.oil.tot)) - avg4(S.bO)), dGas: r1(avg4(path(S.sqG, S.D.full.gas.tot)) - avg4(S.bG)), sqGapOil: r1(avg4(S.sqO) - avg4(S.bO)), sqGapGas: r1(avg4(S.sqG) - avg4(S.bG)) });
// (a) probability grid: full peace 15/25/35 %, escalation 5/10/20 %; the rest split in the central proportions
const grid = [];
for (const pf of [0.15, 0.25, 0.35]) for (const pe of [0.05, 0.1, 0.2]) {
  const rest = 1 - pf - pe, k = rest / 0.65;
  const S = solve(undefined, undefined, { full: pf, me: 0.2 * k, ua: 0.15 * k, sq: 0.3 * k, esc: pe });
  grid.push({ pf, pe, ...avgPeace(S) });
}
// (b) risk premium in the market path: M ± $3 (Brent) and ± €5 (TTF)
const shiftArr = (a, x) => a.map((v) => v + x);
const premSens = [['−3 $ / −5 €', -3, -5], ['+3 $ / +5 €', 3, 5]].map(([n, o, g]) => ({ name: n, ...avgPeace(solve(shiftArr(bO, o), shiftArr(bG, g))) }));
// (c) low gas market path: Cal-28 from the older observed anchors (ECB Aug €30.3, National Budget €27.3 → ≈ €27 real)
const bGlow = [B.gas[2027], 27, 25, 23, 21];
const Slow = solve(undefined, bGlow);
const gasLow = { base: bGlow, sq: Slow.sqG, peace: path(Slow.sqG, Slow.D.full.gas.tot), ...avgPeace(Slow) };
// (d) peace in H1 2027 instead of at year-end
const EARLY = JSON.parse(JSON.stringify(FULL));
EARLY.oil.iran[0] = 0.4; EARLY.oil.russia[0] = 0.15; EARLY.oil.gulf[0] = 0.25; EARLY.oil.restock[0] = -0.2; EARLY.oilPrem[0] = -2.5; EARLY.oilFrt[0] = -0.5;
EARLY.gas.ship[0] = 1.5; EARLY.gas.ruLng[0] = 0.5; EARLY.gas.ukraine[0] = 0.5; EARLY.gasPrem[0] = -3.5;
const eo = oilDelta(sqO, EARLY); const early = { oil: path(sqO, eo.tot), gas: path(sqG, gasDelta(sqG, EARLY, eo.tot).tot) };
// (e) extra tornado rows: shale calibration (2014–16: 0.025; 2020: ≈ 0.045) and oil-link pass-through 15 % / 45 %
const withK = (k, fn) => { const old = { ...K }; Object.assign(K, k); const r = fn(); Object.assign(K, old); return r; };
tornado.push({ name: 'Shale response 2014–16 / 2020 calibration', lo: variant(() => ({})), hi: withK({ shale: 0.045 }, () => variant(() => ({}))) });
tornado.push({ name: 'Oil-to-gas pass-through 15 % / 45 %', lo: withK({ link: OIL_LINK / 2 }, () => variant(() => ({}))), hi: withK({ link: OIL_LINK * 1.5 }, () => variant(() => ({}))) });

// ---------------------------------------------------------------------------------------------------------------
// 7. Valuation extras (v4): year-by-year NOK deltas, low-gas market path, permanent post-2035 peace effect
const byYear = (dk) => { const m = new Map(); for (const v of V.valueAll(FD.fields, { ...V.DEFAULTS, gasDecline: false, pricePath: dk }, FD.lastFullYear).values()) for (const r of v.years || []) { const e = m.get(r.year) || { rev: 0, tax: 0, pv: 0 }; e.rev += r.rev || 0; e.tax += r.tax || 0; e.pv += r.pv || 0; m.set(r.year, e); } return m; };
const yb = byYear(decks.baseline), yp = byYear(decks.peace);
const yearly = [];
for (let y = 2026; y <= 2040; y++) { const b = yb.get(y) || { rev: 0, tax: 0, pv: 0 }, p = yp.get(y) || { rev: 0, tax: 0, pv: 0 }; yearly.push({ y, dRev: Math.round((p.rev - b.rev) * 10 / 1000 * 10) / 10, dTax: Math.round((p.tax - b.tax) * 10 / 1000 * 10) / 10, dPv: Math.round((p.pv - b.pv) * 10 / 1000 * 10) / 10 }); }
let restPv = 0; for (const [y, b] of yb) if (y > 2040) restPv += ((yp.get(y) || { pv: 0 }).pv - b.pv) * 10 / 1000;
const deckLow = (o, g) => deck(o, g, LR.oil.base, lrBase(g[4], 17));
val.baselineGasLow = NOK(shelf({ pricePath: deck(bO, gasLow.base, LR.oil.base, lrBase(21, 17)) }));
val.peaceGasLow = NOK(shelf({ pricePath: deck(peaceO, gasLow.peace, LR.oil.peace, lrBase(gasLow.peace[4], 17).map((v, i) => r1(v + (i === 3 ? 0 : 0)))) }));
const permDeck = JSON.parse(JSON.stringify(decks.peace)); permDeck.brent[2035] -= 3; permDeck.gasEur[2035] -= 1;
val.peacePermanent = NOK(shelf({ pricePath: permDeck }));
val.yearly = yearly; val.restPv = Math.round(restPv * 10) / 10;

// ---------------------------------------------------------------------------------------------------------------
// 8. v5: full-uncertainty range, combined cases, market-path construction, probabilities, cost deflation
const peaceDeckOf = (S, bOx = bO, bGx = bG) => { const pO = path(S.sqO, S.D.full.oil.tot), pG = path(S.sqG, S.D.full.gas.tot);
  return deck(pO, pG, lrBase(bOx[4], 75).map((v, i) => r1(v + gapHalve(pO[4] - bOx[4])[i])), lrBase(bGx[4], 17).map((v, i) => r1(v + gapHalve(pG[4] - bGx[4])[i]))); };
const withAll = (k, fn) => { const old = { ...K }; Object.assign(K, k); try { return fn(); } finally { Object.assign(K, old); } };
// (a) a draw of every hand-set parameter at once
const tri = (a, m, b) => { const u = rnd(), c = (m - a) / (b - a); return u < c ? a + Math.sqrt(u * (b - a) * (m - a)) : b - Math.sqrt((1 - u) * (b - a) * (b - m)); };
const uni = (a, b) => a + (b - a) * rnd();
function drawFull(p) {
  const F = JSON.parse(JSON.stringify(FULL));
  F.oil.iran = F.oil.iran.map((x, i) => (i ? Math.min(IRAN_CAP, Math.max(0, x + p.iran)) : x));
  F.oil.russia = F.oil.russia.map((x) => x * p.russia);
  F.oil.restock = F.oil.restock.map((x, i) => x + p.restock * [0, -0.2, -0.2, -0.2, 0][i]);
  F.oilPrem = F.oilPrem.map((x) => x * p.prem); F.gasPrem = F.gasPrem.map((x) => x * p.prem);
  F.gas.ruLng = F.gas.ruLng.map((x) => x * p.ruLng);
  return F;
}
const runDraw = (p) => withAll({ coef: p.coef, opecShift: p.opecShift, shale: p.shale, link: OIL_LINK * p.link }, () => {
  const rest = 1 - p.pf - p.pe, k = rest / 0.65;
  return solve(undefined, undefined, { full: p.pf, me: 0.2 * k, ua: 0.15 * k, sq: 0.3 * k, esc: p.pe }, mkScen(drawFull(p)));
});
const surprise = (p) => withAll({ coef: p.coef, opecShift: p.opecShift, shale: p.shale, link: OIL_LINK * p.link }, () => {
  const F = drawFull(p), od = oilDelta(sqO, F), gd = gasDelta(sqG, F, od.tot);
  return { dOil: r1(avg4(path(sqO, od.tot)) - avg4(bO)), dGas: r1(avg4(path(sqG, gd.tot)) - avg4(bG)) };
});
const NDRAW = 2000; const sim = { dOil: [], dGas: [], pOil: [], pGas: [] };
seed = 777;
for (let n = 0; n < NDRAW; n++) {
  const p = { iran: uni(-0.5, 0.5), russia: uni(0.4, 1.2), restock: uni(0, 1), prem: uni(0, 2), ruLng: uni(0, 1.5), coef: tri(3, 6, 10) / 6,
    opecShift: uni(-0.2, 0.2), shale: uni(0.015, 0.045), link: uni(0.5, 1.5), pf: uni(0.15, 0.35), pe: uni(0.05, 0.2) };
  const S = runDraw(p), a = avgPeace(S);
  sim.dOil.push(a.dOil); sim.dGas.push(a.dGas); sim.pOil.push(a.oil); sim.pGas.push(a.gas);
  // "surprise" view: the market (and so SQ) keeps the central parameters; reality draws different ones
  const sp = surprise(p); sim.sOil = sim.sOil || []; sim.sGas = sim.sGas || []; sim.sOil.push(sp.dOil); sim.sGas.push(sp.dGas);
}
const qq = (arr, p) => { const s = arr.slice().sort((a, b) => a - b); return r1(s[Math.floor(p * (s.length - 1))]); };
const full = {
  n: NDRAW,
  dOil: { p10: qq(sim.dOil, 0.1), p50: qq(sim.dOil, 0.5), p90: qq(sim.dOil, 0.9), pos: r1(100 * sim.dOil.filter((x) => x >= 0).length / NDRAW) },
  dGas: { p10: qq(sim.dGas, 0.1), p50: qq(sim.dGas, 0.5), p90: qq(sim.dGas, 0.9), pos: r1(100 * sim.dGas.filter((x) => x >= 0).length / NDRAW) },
  oil: { p10: qq(sim.pOil, 0.1), p90: qq(sim.pOil, 0.9) }, gas: { p10: qq(sim.pGas, 0.1), p90: qq(sim.pGas, 0.9) },
  sOil: { p10: qq(sim.sOil, 0.1), p50: qq(sim.sOil, 0.5), p90: qq(sim.sOil, 0.9), pos: r1(100 * sim.sOil.filter((x) => x >= 0).length / NDRAW) },
  sGas: { p10: qq(sim.sGas, 0.1), p50: qq(sim.sGas, 0.5), p90: qq(sim.sGas, 0.9), pos: r1(100 * sim.sGas.filter((x) => x >= 0).length / NDRAW) },
};
// (b) combined low-effect and high-effect cases (all parameters at the end of their range in the same direction)
const LOWP = { iran: -0.5, russia: 0.4, restock: 1, prem: 0, ruLng: 0, coef: 3 / 6, opecShift: 0.2, shale: 0.045, link: 0.5, pf: 0.35, pe: 0.05 };
const HIGHP = { iran: 0.5, russia: 1.2, restock: 0, prem: 2, ruLng: 1.5, coef: 10 / 6, opecShift: -0.2, shale: 0.015, link: 1.5, pf: 0.15, pe: 0.2 };
const combo = Object.fromEntries([['low', LOWP], ['high', HIGHP]].map(([k, p]) => { const S = runDraw(p); const a = avgPeace(S);
  const dk = withAll({}, () => peaceDeckOf(S)); return [k, { ...a, surprise: surprise(p), oilPath: path(S.sqO, S.D.full.oil.tot), gasPath: path(S.sqG, S.D.full.gas.tot), value: NOK(shelf({ pricePath: dk })) }]; }));
// (c) how the market path is built: curve-only and agency-only Brent; equal weights in 2028
const curveO = [2027, 2028, 2029, 2030, 2031].map((y) => r1(oilAnchors.find((a) => a.y === y && a.id === 'curve').real));
const agencyO = [r1((oilAnchors[0].real + oilAnchors[1].real) / 2), ...[2028, 2029, 2030, 2031].map((y) => r1(ieaSteps(y)))];
const eqW28 = half(mean(oilAnchors.filter((a) => a.y === 2028).map((a) => a.real)));
const mBuild = [['curve', curveO], ['agency', agencyO], ['eqw', bO.map((v, i) => (i === 1 ? eqW28 : v))]].map(([k, o]) => { const S = solve(o); return { k, m: o, mAvg: r1(avg4(o)), ...avgPeace(S) }; });
// (d) probabilities: implied marginals and dependence between the two settlements
const pME = PROBS.full + PROBS.me, pUA = PROBS.full + PROBS.ua;
const probs = { pME, pUA, joint: PROBS.full, indep: r2(pME * pUA), phi: r2((PROBS.full - pME * pUA) / Math.sqrt(pME * (1 - pME) * pUA * (1 - pUA))) };
// (e) NCS: peace-driven cost deflation (upstream costs follow oil with an elasticity of ≈ 0.4 → ≈ 2 % lower 2028–33)
const costScale = Object.fromEntries([2027, 2028, 2029, 2030, 2031, 2032, 2033, 2034].map((y) => [y, [0.995, 0.98, 0.98, 0.98, 0.98, 0.985, 0.99, 0.995][y - 2027]]));
val.peaceCost = NOK(shelf({ pricePath: decks.peace, costScale }));
val.baselineAlt = { gasLowSame: val.baselineGasLow };
// value of the weak corner when the status quo is NOT re-solved (surprise view)
{ const F = drawFull(LOWP); const r = withAll({ coef: LOWP.coef, opecShift: LOWP.opecShift, shale: LOWP.shale, link: OIL_LINK * LOWP.link }, () => { const od = oilDelta(sqO, F); return { o: path(sqO, od.tot), g: path(sqG, gasDelta(sqG, F, od.tot).tot) }; });
  combo.low.valueSurprise = NOK(shelf({ pricePath: deck(r.o, r.g, LR.oil.base.map((v, i) => r1(v + gapHalve(r.o[4] - bO[4])[i])), LR.gas.base.map((v, i) => r1(v + gapHalve(r.g[4] - bG[4])[i]))) })); }

// ---------------------------------------------------------------------------------------------------------------
// 9. v6: gas path shapes, OPEC+ price floor, coefficient variants, value decomposition
// (a) gas market-path shapes (level AND shape), each run through the tree and the valuation
const gasShapes = [
  ['central', 'Central: Cal-28 ≈ Cal-27 × 0.70, then LNG-wave glide', bG],
  ['front', 'Front-loaded fall (LNG wave arrives early)', [bG[0], 38, 28, 24, 22]],
  ['slow', 'Slow fall (LNG wave delayed, Qatar late)', [bG[0], 47, 42, 36, 30]],
  ['cal27', 'Cal-27 from a straight line Jan→Dec (€72.1 nominal)', [Math.round(72.1 / eurDefl[2027]), ...bG.slice(1)]],
  ['low', 'Low level (older ECB / National Budget anchors)', bGlow],
].map(([k, name, g]) => { const S = solve(undefined, g); const a = avgPeace(S);
  const mDeck = deck(bO, g, LR.oil.base, lrBase(g[4], 17)); const pDeck = peaceDeckOf(S, bO, g);
  return { k, name, m: g, ...a, vM: NOK(shelf({ pricePath: mDeck })), vP: NOK(shelf({ pricePath: pDeck })) }; });
gasShapes.forEach((x) => { x.vChg = r1((x.vP / x.vM - 1) * 100); });
// (b) OPEC+ defends a floor of $68 (real) under peace – the breakeven argument made binding
const FLOOR = 68;
const floorO = peaceO.map((v) => Math.max(v, FLOOR));
const floorG = path(sqG, gasDelta(sqG, FULL, floorO.map((v, i) => r1(v - sqO[i]))).tot);
const floorDeck = deck(floorO, floorG, LR.oil.base.map((v, i) => r1(v + gapHalve(floorO[4] - bO[4])[i])), LR.gas.base.map((v, i) => r1(v + gapHalve(floorG[4] - bG[4])[i])));
const floorCase = { o: floorO, g: floorG, dOil: r1(avg4(floorO) - avg4(bO)), dGas: r1(avg4(floorG) - avg4(bG)), value: NOK(shelf({ pricePath: floorDeck })) };
// (c) oil and gas coefficient variants, fully re-solved and valued
const coefVariants = [
  ['oil6', 'Oil 6 % (central: short-run elasticities, years 1–2 of the new barrels)', {}],
  ['oil45', 'Oil 4.5 % in all years', { coef: 0.75 }],
  ['oil3', 'Oil 3 % in all years (medium-run demand elasticity 0.26)', { coef: 0.5 }],
  ['oilH', 'Oil by horizon: 6 % in 2027–28, 5 % in 2029, 4 % in 2030–31', { coefPath: [0.06, 0.06, 0.05, 0.04, 0.04] }],
  ['gas04', 'Gas 0.4 % per bcm', { gasC: 0.004 }],
].map(([k, name, kk]) => withAll(kk, () => { const S = solve(); const a = avgPeace(S); return { k, name, ...a, value: NOK(shelf({ pricePath: peaceDeckOf(S) })) }; }));
// (d) why the shelf is worth 1,462 here and 1,270 at the site defaults: swap the deck in segments
const YS = Array.from({ length: 2070 - 2026 + 1 }, (_, i) => 2026 + i);
const defA = { ...V.DEFAULTS };
const defDeck = { brent: Object.fromEntries(YS.map((y) => [y, defA.brent])), gasEur: Object.fromEntries(YS.map((y) => [y, V.gasEurAt(defA, y)])) };
const mk = (fromMarket) => ({ brent: Object.fromEntries(YS.map((y) => [y, fromMarket(y) ? (decks.baseline.brent[y] ?? decks.baseline.brent[2035]) : defDeck.brent[y]])), gasEur: Object.fromEntries(YS.map((y) => [y, fromMarket(y) ? (decks.baseline.gasEur[y] ?? decks.baseline.gasEur[2035]) : defDeck.gasEur[y]])) });
const decomp = [
  ['Site default deck (flat $65; €35 → $40/boe in 2050)', NOK(shelf({ pricePath: defDeck }))],
  ['+ market prices 2026–27', NOK(shelf({ pricePath: mk((y) => y <= 2027) }))],
  ['+ market prices 2028–31', NOK(shelf({ pricePath: mk((y) => y <= 2031) }))],
  ['+ glide 2032–35', NOK(shelf({ pricePath: mk((y) => y <= 2035) }))],
  ['+ end-state after 2035 ($75, €17) = market path', NOK(shelf({ pricePath: mk(() => true) }))],
].map(([name, v], i, a) => ({ name, v }));
decomp.forEach((d, i) => { d.step = i ? decomp[i].v - decomp[i - 1].v : null; });
// (e) long-run convergence: price gap needed to clear the 2031 net extra supply with long-run elasticities
const net31 = D.full.oil.net[4];
const lrGap = { net31, pctSupply: r2(net31 / 104 * 100), elas: 0.26 + 0.25, gapPct: r1(net31 / 104 * 100 / 0.51), gapUsd: r1(net31 / 104 / 0.51 * 75) };

const out = { gasShapes, floorCase, FLOOR, coefVariants, decomp, lrGap, full, combo, mBuild, probs, IRAN_CAP, RHO_CRISIS, Y, grid, premSens, gasLow, early, GAS26, usdDefl, eurDefl, EURUSD, MWH_PER_BOE, OIL_C, DECAY, SHALE_K, GAS_C, OIL_LINK: r2(OIL_LINK * 1000) / 1000, cal27: r1(cal27),
  oilAnchors, gasAnchors, B, bO, bG, sqO, sqG, peaceO, peaceG, wO, wG, PROB, ESC, FULL, D, scenPaths, premCheck, noConflict,
  caseO, caseG, slipO, slipG, tornado, central, sigB, sigG, rho, WITHIN, MCpeace: { oil: MCpeace.oil, gas: MCpeace.gas }, MCall: { oil: MCall.oil, gas: MCall.gas },
  priceWarPct, firmPct, LY, LR, decks, val };
fs.writeFileSync(pth.join(__dirname, 'model_out.json'), JSON.stringify(out, null, 1));
console.log('B oil', bO, 'SQ', sqO, 'peace', peaceO, 'w', wO);
console.log('B gas', bG, 'SQ', sqG, 'peace', peaceG, 'w', wG);
console.log('oil full', JSON.stringify(D.full.oil));
console.log('gas full', JSON.stringify(D.full.gas));
console.log('ME', scenPaths.me.oil, scenPaths.me.gas, 'UA', scenPaths.ua.oil, scenPaths.ua.gas, 'ESC', scenPaths.esc.oil, scenPaths.esc.gas);
console.log('premCheck', JSON.stringify(premCheck));
console.log('cases', JSON.stringify({ caseO, caseG, slipO, slipG, priceWarPct, firmPct }));
console.log('tornado', JSON.stringify(tornado), 'central', central);
console.log('sig', sigB, sigG, 'rho', rho, 'MCpeace', JSON.stringify(MCpeace.oil), JSON.stringify(MCpeace.gas));
console.log('MCall', JSON.stringify(MCall.oil), JSON.stringify(MCall.gas));
console.log('LR', JSON.stringify(LR));
console.log('val', JSON.stringify(val));
console.log('grid', JSON.stringify(grid)); console.log('premSens', JSON.stringify(premSens)); console.log('gasLow', JSON.stringify(gasLow)); console.log('early', JSON.stringify(early)); console.log('GAS26', GAS26); console.log('tornado+', JSON.stringify(tornado.slice(-2)));
console.log('anchors', JSON.stringify(oilAnchors.map((a) => [a.y, a.nom, a.real])), JSON.stringify(gasAnchors.map((a) => [a.y, a.nom, a.real])));
