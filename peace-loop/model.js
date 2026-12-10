// Peace Scenario model (v2+). Computes baseline, driver bridges, bands, sub-scenarios and the long-run deck.
// Run: node peace-loop/model.js  → prints tables (markdown) and writes the numbers to peace-loop/model_out.json
const fs = require('fs');
const Y = [2027, 2028, 2029, 2030, 2031];
const r1 = (x) => Math.round(x * 10) / 10;
const sum = (a) => a.reduce((s, x) => s + x, 0);

// ---- Conventions: calendar-year averages, real 2025 money ----
const usdDefl = { 2026: 1.030, 2027: 1.057, 2028: 1.081, 2029: 1.105, 2030: 1.128, 2031: 1.151 }; // US CPI, 2025 = 1
const eurDefl = { 2026: 1.026, 2027: 1.048, 2028: 1.069, 2029: 1.090, 2030: 1.112, 2031: 1.134 }; // euro-area HICP, 2025 = 1
const EURUSD = 1.15, MWH_PER_BOE = 1.75, MWH_PER_MMBTU = 1 / 3.412;

// ---- Baseline anchors (nominal → real 2025) ----
const iea = (y) => 68 + (75 - 68) * (y - 2025) / 10; // IEA WEO 2026 STEPS, real
const oilAnchors = {
  2027: [['EIA STEO Nov 2026', 86, 'nom'], ['World Bank CMO Oct 2026', 79, 'nom'], ['Brent strip Cal-27, 30 Nov 2026 (≈)', 83, 'nom']],
  2028: [['ECB futures (19 Aug 2026)', 73.6, 'nom'], ['Brent strip Cal-28 (≈, extrapolated)', 73, 'nom'], ['IEA STEPS interpolation', iea(2028), 'real']],
};
const real = (y, v, k, d) => (k === 'nom' ? v / d[y] : v);
const oilBase = {};
for (const y of [2027, 2028]) oilBase[y] = Math.round(2 * sum(oilAnchors[y].map(([, v, k]) => real(y, v, k, usdDefl))) / oilAnchors[y].length) / 2;
oilBase[2029] = 70.5; oilBase[2030] = 71.5; oilBase[2031] = 72; // glide to IEA STEPS (70.8 / 71.5 / 72.2)
const gasAnchors = {
  2027: [['ECB futures (19 Aug 2026)', 43.3, 'nom']],
  2028: [['ECB futures (19 Aug 2026)', 30.3, 'nom'], ['Nasjonalbudsjettet 2027: USD 9.2/MMBtu', 9.2 * 3.412 / EURUSD, 'nom']],
};
const gasBase = {};
gasBase[2027] = Math.round(real(2027, 43.3, 'nom', eurDefl) + 4); // + storage adjustment (61 % full vs 74 % a year earlier)
gasBase[2028] = Math.round(sum(gasAnchors[2028].map(([, v, k]) => real(2028, v, k, eurDefl))) / 2 + 4); // + Qatar damage adjustment
gasBase[2029] = 29; gasBase[2030] = 27; gasBase[2031] = 25; // glide to IEA STEPS 2035 EU import price ≈ €17

// ---- Oil: incremental volumes vs baseline (mb/d) ----
const oilVol = {
  iran:   [0, 1.0, 1.25, 1.3, 1.3],
  russia: [0, 0.3, 0.5, 0.5, 0.5],
  gulf:   [0.1, 0.3, 0.1, 0, 0],
  restock:[0, -0.3, -0.2, 0, 0],
  opec:   [0, -0.4, -0.8, -0.9, -0.9],
  shale:  [0, 0, -0.2, -0.4, -0.5],
  demand: [-0.05, -0.15, -0.25, -0.3, -0.3],
};
const OIL_USD_PER_MBD = 4.5; // ≈ 6 % of a $72 price per 1 mb/d (≈ 1 % of world supply)
const DECAY = 0.5;           // half of last year's surplus stock overhang remains
function oilBridge(v, prem, frt) {
  const net = Y.map((_, i) => sum(Object.values(v).map((a) => a[i])));
  const S = []; net.forEach((n, i) => S.push((i ? S[i - 1] * DECAY : 0) + n));
  const vol = S.map((s) => r1(-OIL_USD_PER_MBD * s));
  const tot = Y.map((_, i) => r1(prem[i] + frt[i] + vol[i]));
  return { net: net.map(r1), S: S.map((x) => Math.round(x * 100) / 100), vol, prem, frt, tot };
}
const oilPrem = [-1.5, -4, -3, -2, -1.5];
const oilFrt = [0, -1, -1, -0.5, -0.5];
const OB = oilBridge(oilVol, oilPrem, oilFrt);

// ---- Gas: incremental LNG volumes vs baseline (bcm/yr) ----
const gasVol = {
  qatar:  [0, 4, 10, 10, 6],
  russLng:[0, 2, 7, 10, 12],
  ship:   [1, 3, 2, 0, 0],
  storage:[0, -2, 0, 0, 0],
  demand: [0, -2, -4, -5, -5],
};
const GAS_EUR_PER_BCM = [0.25, 0.25, 0.2, 0.175, 0.15];
const OIL_LINK = 0.125 * 0.3 * 3.412 / EURUSD; // €/MWh per $/bbl: 12.5 % slope × 30 % pass-through
function gasBridge(v, prem, dBrent) {
  const net = Y.map((_, i) => sum(Object.values(v).map((a) => a[i])));
  const vol = net.map((n, i) => r1(-n * GAS_EUR_PER_BCM[i]));
  const link = dBrent.map((d) => r1(d * OIL_LINK));
  const tot = Y.map((_, i) => r1(prem[i] + vol[i] + link[i]));
  return { net, vol, prem, link, tot };
}
const gasPrem = [-1, -2.5, -1.5, -1, -1];
const GB = gasBridge(gasVol, gasPrem, OB.tot);

const pathOf = (base, d) => Y.map((y, i) => r1(base[y] + d[i]));
const oilPeace = pathOf(oilBase, OB.tot), gasPeace = pathOf(gasBase, GB.tot);

// ---- Partial peace and timing ----
const scale = (o, f) => Object.fromEntries(Object.entries(o).map(([k, a]) => [k, a.map((x) => x * (f[k] ?? 1))]));
const meOil = oilBridge(scale(oilVol, { russia: 0, opec: 0.6, shale: 0.6, demand: 0.7 }), oilPrem.map((x) => x * 0.7), oilFrt);
const uaOil = oilBridge(scale(oilVol, { iran: 0, gulf: 0, restock: 0.3, opec: 0.3, shale: 0.2, demand: 0.3 }), oilPrem.map((x) => x * 0.3), oilFrt.map(() => 0));
const meGas = gasBridge(scale(gasVol, { russLng: 0, demand: 0.6 }), gasPrem.map((x) => x * 0.6), meOil.tot);
const uaGas = gasBridge(scale(gasVol, { qatar: 0, ship: 0, storage: 0.5, demand: 0.5 }), gasPrem.map((x) => x * 0.4), uaOil.tot);
// 12-month slip: peace only at end-2028 → half the 2027 anticipation, 2028 moves 20 % of the way, the rest shifts one year
const slipOil = [r1(OB.tot[0] * 0.5), r1(OB.tot[0] + (OB.tot[1] - OB.tot[0]) * 0.2), OB.tot[1], OB.tot[2], OB.tot[3]];
const slipGas = [r1(GB.tot[0] * 0.5), r1(GB.tot[0] + (GB.tot[1] - GB.tot[0]) * 0.2), GB.tot[1], GB.tot[2], GB.tot[3]];

// ---- Probability weights (judgement) ----
const P = { full: 0.25, me: 0.2, ua: 0.2, none: 0.35 };
const wOil = Y.map((y, i) => r1(oilBase[y] + P.full * OB.tot[i] + P.me * meOil.tot[i] + P.ua * uaOil.tot[i]));
const wGas = Y.map((y, i) => r1(gasBase[y] + P.full * GB.tot[i] + P.me * meGas.tot[i] + P.ua * uaGas.tot[i]));

// ---- Bands: P10/P90 of the annual average, log-normal around the peace path ----
const sOil = [0.15, 0.22, 0.25, 0.27, 0.28], sGas = [0.25, 0.32, 0.34, 0.35, 0.36], Z = 1.2816;
const band = (p, s, sign) => p.map((v, i) => Math.round(v * Math.exp(sign * Z * s[i])));

// ---- Named sub-scenarios (conditional on peace) ----
const pw = oilBridge({ ...oilVol, opec: [0, 0.2, 0.4, 0.3, 0.1] }, oilPrem, oilFrt); // OPEC+ price war: no cuts, UAE/Saudi add barrels
const oilPriceWar = pathOf(oilBase, pw.tot);
const gasRuPipe = pathOf(gasBase, gasBridge({ ...gasVol, ruPipe: [0, 0, 15, 20, 20] }, gasPrem, OB.tot).tot); // TurkStream/Ukraine transit partly back from 2029
const oilFirm = pathOf(oilBase, oilBridge({ ...oilVol, opec: [0, -0.6, -1.1, -1.2, -1.2], restock: [0, -0.5, -0.4, -0.2, 0] }, oilPrem.map((x) => x * 0.6), oilFrt).tot);
const gasFirm = pathOf(gasBase, gasBridge({ ...gasVol, demand: [0, -4, -8, -9, -9] }, gasPrem.map((x) => x * 0.6), OB.tot).tot);

// ---- Long-run deck (real 2025): baseline glides to IEA STEPS 2035, the peace gap halves each year after 2031 ----
const LY = [2032, 2033, 2034, 2035];
const oilLR = LY.map((y) => r1(72 + (75 - 72) * (y - 2031) / 4));
const gasLR = LY.map((y) => r1(25 + (17 - 25) * (y - 2031) / 4));
const gapO = LY.map((y, i) => (y === 2035 ? 0 : r1(OB.tot[4] * Math.pow(0.5, i + 1)))), gapG = LY.map((y, i) => (y === 2035 ? 0 : r1(GB.tot[4] * Math.pow(0.5, i + 1))));

const out = { Y, usdDefl, eurDefl, EURUSD, MWH_PER_BOE, OIL_USD_PER_MBD, DECAY, GAS_EUR_PER_BCM, OIL_LINK: r1(OIL_LINK * 1000) / 1000,
  oilAnchors, gasAnchors, oilBase, gasBase, oilVol, gasVol, OB, GB, oilPeace, gasPeace,
  oilP10: band(oilPeace, sOil, -1), oilP90: band(oilPeace, sOil, 1), gasP10: band(gasPeace, sGas, -1), gasP90: band(gasPeace, sGas, 1), sOil, sGas,
  meOil: meOil.tot, uaOil: uaOil.tot, meGas: meGas.tot, uaGas: uaGas.tot, slipOil, slipGas, P, wOil, wGas,
  oilPriceWar, gasRuPipe, oilFirm, gasFirm, LY, oilLR, gasLR, gapO, gapG };
fs.writeFileSync(__dirname + '/model_out.json', JSON.stringify(out, null, 1));
const avg = (a, i0, i1) => sum(a.slice(i0, i1 + 1)) / (i1 - i0 + 1);
console.log('oil base', Y.map((y) => oilBase[y]), 'peace', oilPeace, 'P10', out.oilP10, 'P90', out.oilP90);
console.log('oil bridge', OB);
console.log('gas base', Y.map((y) => gasBase[y]), 'peace', gasPeace, 'P10', out.gasP10, 'P90', out.gasP90);
console.log('gas bridge', GB);
console.log('ME oil', meOil.tot, 'UA oil', uaOil.tot, 'ME gas', meGas.tot, 'UA gas', uaGas.tot, 'slip', slipOil, slipGas);
console.log('weighted', wOil, wGas, 'pricewar', oilPriceWar, 'firm', oilFirm, 'rupipe', gasRuPipe, 'gasfirm', gasFirm);
console.log('LR', oilLR, gapO, gasLR, gapG);
const bo = Y.map((y) => oilBase[y]), bg = Y.map((y) => gasBase[y]);
console.log('28-31 avg oil base/peace', avg(bo, 1, 4), avg(oilPeace, 1, 4), ((avg(oilPeace, 1, 4) / avg(bo, 1, 4) - 1) * 100).toFixed(1) + '%',
  'gas', avg(bg, 1, 4), avg(gasPeace, 1, 4), ((avg(gasPeace, 1, 4) / avg(bg, 1, 4) - 1) * 100).toFixed(1) + '%');
console.log('anchors real', Object.fromEntries([2027, 2028].map((y) => [y, oilAnchors[y].map(([n, v, k]) => [n, r1(real(y, v, k, usdDefl))])])),
  Object.fromEntries([2027, 2028].map((y) => [y, gasAnchors[y].map(([n, v, k]) => [n, r1(v), r1(real(y, v, k, eurDefl))])])));
