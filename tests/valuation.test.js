// Tests for the valuation engine (node --test). Uses synthetic fields plus a check against the built data file.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const V = require('../public/js/valuation.js');

const LAST = 2025;
function field(over = {}) {
  return {
    slug: 'test', name: 'Test', status: 'Producing', hc: 'OIL', owners: [['A AS', 60], ['B ASA', 40]], operator: 'A AS',
    rem: { oil: 10, gas: 0, ngl: 0, cond: 0, oe: 10 }, rec: { oil: 50, gas: 0, ngl: 0, cond: 0, oe: 50 },
    prod: [[2023, 2.4, 0, 0, 0, 2.4], [2024, 2.2, 0, 0, 0, 2.2], [2025, 2.0, 0, 0, 0, 2.0]],
    inv: [[2022, 1500], [2023, 1500], [2024, 1500]],
    ...over,
  };
}

test('with reserve growth ×1.0 the decline produces (about) the remaining reserves', () => {
  const v = V.valueField(field(), { reserveGrowth: 1 }, LAST);
  const remBoe = 10 * V.BOE_PER_SM3;
  assert.ok(Math.abs(v.cum - remBoe) / remBoe < 0.02, `cum ${v.cum} vs ${remBoe}`);
  assert.ok(v.npv > 0);
  assert.ok(v.endYear > 2026 && v.endYear < 2070);
});

test('higher prices and lower discount rate increase value; higher opex decreases it', () => {
  const f = field();
  const base = V.valueField(f, {}, LAST).npv;
  assert.ok(V.valueField(f, { brent: 95 }, LAST).npv > base);
  assert.ok(V.valueField(f, { discount: 0.05 }, LAST).npv > base);
  assert.ok(V.valueField(f, {}, LAST, { opexBoe: 25 }).npv < base);
});

test('after-tax margin is roughly 22 % of the pre-tax margin (78 % marginal tax)', () => {
  const v = V.valueField(field(), { discount: 0.0001 }, LAST);
  const ops = v.years.filter((y) => y.q > 0);
  const pre = ops.reduce((s, y) => s + y.rev - y.opex - y.capex, 0);
  const post = ops.reduce((s, y) => s + y.fcf, 0);
  assert.ok(Math.abs(post / pre - 0.22) < 0.02, `ratio ${post / pre}`);
});

test('gas is priced from EUR/MWh, net of the transport tariff', () => {
  const gasField = field({ hc: 'GAS', rem: { oil: 0, gas: 10, ngl: 0, cond: 0, oe: 10 } });
  const p = V.realisedPrice(gasField, { ...V.DEFAULTS, gasEur: 35, eurusd: 1.15 });
  // 1.75 MWh/boe = 159 Sm3 at ~11.0 kWh (Gassco deliveries); MMBtu factor must match it
  assert.ok(Math.abs(p - (35 * 1.75 * 1.15 - V.GAS_TARIFF)) < 1e-9);
  assert.ok(Math.abs(V.MMBTU_PER_BOE_GAS - V.MWH_PER_BOE_GAS * 3.412) < 0.01);
});

test('NOK costs: a weaker krone lowers opex in USD; the default rate leaves the calibrated level unchanged', () => {
  const f = field();
  const base = V.valueField(f, {}, LAST), weak = V.valueField(f, { usdnok: 12 }, LAST);
  assert.ok(Math.abs(weak.opexBoe - base.opexBoe * 10 / 12) < 1e-9, `${weak.opexBoe} vs ${base.opexBoe}`);
  assert.ok(weak.npv > base.npv);
  // a user override in USD/boe is not rescaled
  assert.strictEqual(V.valueField(f, { usdnok: 12 }, LAST, { opexBoe: 15 }).opexBoe, 15);
});

test('historical gas revenue is net of the transport tariff, as in the forecast', () => {
  const H = { prices: [[2024, 80, 10], [2025, 70, 12]], usdnok: [[2024, 10], [2025, 10]], cpi: [[2024, 100], [2025, 100]], cpiBaseYear: 2025 };
  const g = field({ hc: 'GAS', rem: { oil: 0, gas: 10, ngl: 0, cond: 0, oe: 10 }, prod: [[2024, 0, 2, 0, 0, 2], [2025, 0, 2, 0, 0, 2]] });
  const r = V.valueHistory(g, H, {}, LAST).rows.find((x) => x.year === 2025);
  assert.ok(Math.abs(r.rev - 2 * V.BOE_PER_SM3 * (12 * V.MMBTU_PER_BOE_GAS - V.GAS_TARIFF)) < 1e-6, `rev ${r.rev}`);
});

test('history.json CPI has no year with a gap counted as zero (rises every year since 2000)', () => {
  const H = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'public', 'data', 'history.json'), 'utf8'));
  const c = H.cpi.filter(([y]) => y >= 2000);
  for (let i = 1; i < c.length; i++) assert.ok(c[i][1] > c[i - 1][1] * 0.97, `CPI ${c[i][0]} ${c[i][1]} vs ${c[i - 1][1]}`);
});

test('shut-down fields and fields without reserves are worth zero', () => {
  assert.strictEqual(V.valueField(field({ status: 'Shut down' }), {}, LAST).npv, 0);
  assert.strictEqual(V.valueField(field({ rem: { oil: 0, gas: 0, ngl: 0, cond: 0, oe: 0 } }), {}, LAST).npv, 0);
});

test('approved fields start next year after a development year', () => {
  const v = V.valueField(field({ status: 'Approved for production', prod: [] }), {}, LAST);
  assert.strictEqual(v.kind, 'new');
  assert.strictEqual(v.years[0].q, 0);
  assert.ok(v.years[0].capex > 0);
  assert.ok(v.years[1].q > 0);
});

test('plateau fields hold production flat, then decline, and still match reserves', () => {
  const f = field({ rem: { oil: 30, gas: 0, ngl: 0, cond: 0, oe: 30 }, outlook: { plateau: 'plateau', basis: 'text' } });
  const v = V.valueField(f, { reserveGrowth: 1 }, LAST);
  assert.strictEqual(v.kind, 'plateau');
  assert.ok(v.plateauYears >= 2, `plateau years ${v.plateauYears}`);
  const q = v.years.filter((y) => y.q > 0).map((y) => y.q);
  assert.ok(Math.abs(q[0] - q[1]) < 1e-9, 'flat during plateau');
  assert.ok(q[v.plateauYears] < q[0], 'declines after plateau');
  assert.ok(Math.abs(v.cum - 30 * V.BOE_PER_SM3) / (30 * V.BOE_PER_SM3) < 0.02);
  // user override: no plateau
  assert.strictEqual(V.valueField(f, {}, LAST, { plateauYears: 0 }).kind, 'decline');
});

test('whole-life value combines history (real terms) and forecast', () => {
  const H = { cpiBaseYear: 2026, prices: [[2023, 80, 10], [2024, 80, 10], [2025, 80, 10]], usdnok: [[2022, 10], [2023, 10], [2024, 10], [2025, 10]],
    cpi: [[2022, 100], [2023, 100], [2024, 100], [2025, 100], [2026, 110]] };
  const f = field({ inv: [[2022, 1500], [2023, 1500], [2024, 1500]] });
  const h = V.valueHistory(f, H, {}, LAST);
  assert.strictEqual(h.startYear, 2022);
  // 2023 revenue: 2.4 MSm3 oil × 6.29 × (80 − 1) × CPI factor 1.1
  const r23 = h.rows.find((r) => r.year === 2023);
  assert.ok(Math.abs(r23.rev - 2.4 * 6.29 * 79 * 1.1) < 1e-6);
  // 2022 capex: NOK 1500m / 10 × 1.1 = USD 165m real
  assert.ok(Math.abs(h.rows.find((r) => r.year === 2022).capex - 165) < 1e-6);
  assert.ok(h.rows.some((r) => !r.hist), 'forecast rows included');
  assert.ok(h.prodHist > 0 && h.prodTotal > h.prodHist);
  assert.ok(h.irr > 0);
});

test('decline follows the observed 5-year decline, bounded by reserves ×1.0 and × reserveGrowth', () => {
  const hist = (rates) => rates.map((q, i) => [2021 + i, q, 0, 0, 0, q]);
  const rem = (oe) => ({ oil: oe, gas: 0, ngl: 0, cond: 0, oe });
  // observed decline ~10 %/yr
  const obs10 = hist([3.0, 2.7, 2.43, 2.187, 1.968]);
  const mid = V.valueField(field({ prod: obs10, rem: rem(14) }), {}, LAST);
  assert.ok(mid.observedDecline > 0.09 && mid.observedDecline < 0.11, `observed ${mid.observedDecline}`);
  assert.ok(mid.decline >= mid.dLow - 1e-9 && mid.decline <= mid.dHigh + 1e-9);
  // very slow observed decline -> clamped at dLow (reserves × 1.6)
  const slow = V.valueField(field({ prod: hist([2, 2, 2, 2, 2]), rem: rem(6) }), {}, LAST);
  assert.strictEqual(slow.declineBasis, 'capLow');
  assert.ok(Math.abs(slow.impliedGrowth - 1.6) < 0.05, `growth ${slow.impliedGrowth}`);
  // very fast observed decline -> clamped at dHigh (exactly Sodir reserves)
  const fast = V.valueField(field({ prod: hist([8, 6, 4.5, 3.4, 2.5]), rem: rem(40) }), {}, LAST);
  assert.strictEqual(fast.declineBasis, 'capHigh');
  assert.ok(Math.abs(fast.impliedGrowth - 1) < 0.03, `growth ${fast.impliedGrowth}`);
  // reserve growth 1.0 reproduces the pure reserve fit
  const pure = V.valueField(field({ prod: obs10, rem: rem(14) }), { reserveGrowth: 1 }, LAST);
  assert.strictEqual(pure.declineBasis, 'reserves');
  assert.ok(Math.abs(pure.impliedGrowth - 1) < 0.03);
});

test('higher reserve growth never lowers production or value', () => {
  const f = field({ prod: [[2021, 2, 0, 0, 0, 2], [2022, 2, 0, 0, 0, 2], [2023, 2, 0, 0, 0, 2], [2024, 2, 0, 0, 0, 2], [2025, 2, 0, 0, 0, 2]] });
  const a = V.valueField(f, { reserveGrowth: 1 }, LAST), b = V.valueField(f, { reserveGrowth: 1.6 }, LAST), c = V.valueField(f, { reserveGrowth: 2 }, LAST);
  assert.ok(a.cum <= b.cum + 1e-9 && b.cum <= c.cum + 1e-9);
  assert.ok(a.npv <= b.npv + 1e-9 && b.npv <= c.npv + 1e-9);
});

test('company value is the sum of its field shares', () => {
  const fields = [field(), field({ slug: 'two', name: 'Two', owners: [['B ASA', 100]], operator: 'B ASA' })];
  const vals = V.valueAll(fields, {}, LAST);
  const b = V.valueCompany('B ASA', fields, vals);
  const expect = vals.get('test').npv * 0.4 + vals.get('two').npv;
  assert.ok(Math.abs(b.npv - expect) < 1e-6);
  assert.strictEqual(b.operated, 1);
});

test('built data file values sensibly (if present)', { skip: !fs.existsSync(path.join(__dirname, '..', 'public', 'data', 'fields.json')) }, () => {
  const d = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'public', 'data', 'fields.json'), 'utf8'));
  assert.ok(d.fields.length > 100);
  const vals = V.valueAll(d.fields, {}, d.lastFullYear);
  const total = [...vals.values()].reduce((s, v) => s + v.npv, 0);
  assert.ok(total > 20000 && total < 300000, `shelf NPV $${total}MM`);
  const troll = vals.get('troll');
  assert.ok(troll && troll.npv > 0);
  for (const f of d.fields) assert.ok(Math.abs(f.owners.reduce((s, o) => s + o[1], 0) - 100) < 0.6 || !f.owners.length, f.name);
});

test('host fields receive the processing tariff their tie-backs pay (if data present)', { skip: !fs.existsSync(path.join(__dirname, '..', 'public', 'data', 'fields.json')) }, () => {
  const d = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'public', 'data', 'fields.json'), 'utf8'));
  for (const [tb, host] of Object.entries(V.TIEBACK_HOST)) {
    assert.ok(d.fields.some((f) => f.slug === tb), `tie-back ${tb} exists`);
    assert.ok(d.fields.some((f) => f.slug === host), `host ${host} exists`);
  }
  const vals = V.valueAll(d.fields, {}, d.lastFullYear);
  const g = d.fields.find((f) => f.slug === 'gullfaks');
  const tbs = V.tiebacksOf(g, d.fields);
  assert.ok(tbs.some((f) => f.slug === 'gullfaks-sor'));
  const alone = V.valueField(g, {}, d.lastFullYear);
  const withTb = V.valueField(g, {}, d.lastFullYear, { tiebacks: tbs });
  assert.ok(withTb.tariffPv > 0 && withTb.npv > alone.npv);
  assert.strictEqual(withTb.decline, alone.decline); // the tariff does not change the decline fit
  assert.ok(Math.abs(vals.get('gullfaks').npv - withTb.npv) < 1e-6); // valueAll and the stand-alone path agree
  // the tariff income in a forecast year equals the tie-backs' modelled production × tariff
  const y0 = d.lastFullYear + 1;
  const expect = tbs.reduce((t, f) => t + ((vals.get(f.slug).years.find((r) => r.year === y0) || {}).q || 0) * V.OPEX_FAC.tieback, 0);
  assert.ok(Math.abs(withTb.years.find((r) => r.year === y0).tariff - expect) < 1e-6);
});

test('Sodir expected investments from a past year are not charged to the forecast again; the unreported year is estimated', () => {
  // Producing field: invExp "from 2025" spread over 2025 production + reserves × 1.3; 2025 not reported by Sodir yet
  const f = field({ invExp: { mnok: 2000, year: 2025 } });
  const prodBase = 10 * V.BOE_PER_SM3 * 1.3, q25 = 2.0 * V.BOE_PER_SM3;
  const k = 2000 / 10 / (prodBase + q25);
  const v = V.valueField(f, {}, LAST);
  assert.ok(Math.abs(v.capexBoe - k) < 1e-9, `capex/boe ${v.capexBoe} vs ${k}`);
  const inv = V.investmentsWithGap(f, V.DEFAULTS, LAST);
  assert.ok(Math.abs(inv.find((r) => r[0] === 2025)[1] - k * q25 * 10) < 1e-6);
  const h = V.valueHistory(f, { prices: [[2025, 70, 11]], usdnok: [[2025, 10]], cpi: [[2025, 100]], cpiBaseYear: 2025 }, {}, LAST);
  assert.ok(h.rows.find((r) => r.year === 2025).capex > 0); // the estimate appears in the actual year
  // Reported 2025 investments are used as they are, not replaced
  const g = field({ invExp: { mnok: 2000, year: 2025 }, inv: [[2024, 1500], [2025, 900]] });
  assert.strictEqual(V.investmentsWithGap(g, V.DEFAULTS, LAST).find((r) => r[0] === 2025)[1], 900);
  // New field (approved, starts 2027): 80 % development spread over 2025–26, so 2026 carries half of it
  const n = field({ status: 'Approved for production', prod: [], inv: [[2024, 500]], invExp: { mnok: 5000, year: 2025 } });
  const vn = V.valueField(n, {}, LAST);
  assert.ok(Math.abs(vn.years[0].capex - 0.4 * 5000 / 10) < 1e-6);
  assert.ok(Math.abs(V.investmentsWithGap(n, V.DEFAULTS, LAST).find((r) => r[0] === 2025)[1] - 0.4 * 5000) < 1e-6);
  // Field Sodir lists as producing with no production last year: started this year, development already spent
  const p = field({ prod: [[2025, 0, 0, 0, 0, 0]], inv: [[2024, 500]], invExp: { mnok: 5000, year: 2025 } });
  const vp = V.valueField(p, {}, LAST);
  assert.ok(vp.years[0].q > 0);
  assert.ok(Math.abs(V.investmentsWithGap(p, V.DEFAULTS, LAST).find((r) => r[0] === 2025)[1] - 0.8 * 5000) < 1e-6);
});

test('deductions still unused when a field stops are counted in full (tax is per company, not per field)', () => {
  // Short-lived field: about one year of production left, so most of a 2025 investment's corporate-tax depreciation
  // (2025–2030) falls after the field has stopped.
  const over = { rem: { oil: 1, gas: 0, ngl: 0, cond: 0, oe: 1 }, invExp: { year: 2026, mnok: 50 } };
  const base = V.valueField(field(over), {}, LAST);
  const extra = 10000; // NOK million in 2025
  const withInv = V.valueField(field({ ...over, inv: [[2022, 1500], [2023, 1500], [2024, 1500], [2025, extra]] }), {}, LAST);
  assert.ok(base.endYear <= 2028, `ends ${base.endYear}`);
  const a = V.DEFAULTS, k = 1 / a.usdnok;
  let expect = 0;
  for (const [t, c, sp] of V.investmentDeductions(field(over), 2025, extra, 2023)) {
    if (t < a.startYear) continue;
    const i = t - a.startYear;
    expect += (c * 0.22 * (1 - 0.718) + sp * 0.718) * k / Math.pow(1.02, i) * Math.pow(1 + a.discount, -(i + 0.5 + V.TAX_LAG)); // tax saved, paid half a year later
  }
  assert.ok(Math.abs(withInv.npv - base.npv - expect) < 1e-6 * Math.max(1, expect), `${withInv.npv - base.npv} vs ${expect}`);
});

test('a field never has more than NOK 5 bn of operating cost in a year (forecast and actual years)', () => {
  // A big old hub: 4 Condeeps and 400 platform wells would cost far more than the cap
  const f = field({ rem: { oil: 60, gas: 0, ngl: 0, cond: 0, oe: 60 }, prod: [[2023, 12, 0, 0, 0, 12], [2024, 11, 0, 0, 0, 11], [2025, 10, 0, 0, 0, 10]],
    fac: { own: { gbs: 4, steelLarge: 0, steelSmall: 0, floater: 0, onshore: 0, template: 0 }, tieback: false, wells: { platform: 400, subsea: 0 } } });
  assert.ok(V.facilityOpex(f).fixed > 500); // uncapped cost is above the cap
  for (const usdnok of [8, 10, 12]) {
    const v = V.valueField(f, { usdnok }, LAST);
    const ops = v.years.filter((y) => y.q > 0);
    assert.ok(ops.length > 0);
    for (const y of ops) assert.ok(y.opex <= V.OPEX_CAP_NOK / usdnok + 1e-9, `${usdnok}: ${y.year} opex ${y.opex}`);
    assert.ok(Math.abs(ops[0].opex - V.OPEX_CAP_NOK / usdnok) < 1e-9); // binds
  }
  const H = { prices: [[2024, 80, 10], [2025, 70, 12]], usdnok: [[2024, 10], [2025, 10]], cpi: [[2024, 100], [2025, 100]], cpiBaseYear: 2025 };
  for (const r of V.valueHistory(f, H, {}, LAST).rows) assert.ok(r.opex <= V.OPEX_CAP_NOK / 10 + 1e-9, `${r.year} ${r.opex}`);
  for (const r of V.stakeCashflow(f, H, {}, LAST, {}, 2024)) assert.ok(r.opex <= V.OPEX_CAP_NOK / 10 + 1e-9);
});

test('shelf data: no field above the opex cap in any year, old hubs dearer per boe than new fields (if data present)', { skip: !fs.existsSync(path.join(__dirname, '..', 'public', 'data', 'fields.json')) }, () => {
  const d = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'public', 'data', 'fields.json'), 'utf8'));
  const vals = V.valueAll(d.fields, {}, d.lastFullYear);
  let total = 0;
  for (const [slug, v] of vals) for (const y of v.years) {
    if (y.q > 0) assert.ok(y.opex <= V.OPEX_CAP_NOK / V.DEFAULTS.usdnok + 1e-9, `${slug} ${y.year} opex ${y.opex}`);
    if (y.q > 0 && y.year === d.lastFullYear + 1) total += y.opex;
  }
  // Shelf opex in the first forecast year stays near Norsk Petroleum's ~NOK 94 bn (2025), incl. tie-back tariffs
  assert.ok(total * V.DEFAULTS.usdnok / 1000 > 85 && total * V.DEFAULTS.usdnok / 1000 < 115, `shelf opex NOK ${total / 100} bn`);
  const unit = (slug) => { const v = vals.get(slug), y = v.years.find((r) => r.q > 0); return y.opex / y.q; };
  const oldHubs = ['ekofisk', 'eldfisk', 'valhall', 'gullfaks', 'statfjord'], young = ['johan-sverdrup', 'johan-castberg', 'breidablikk'];
  const minOld = Math.min(...oldHubs.map(unit)), maxNew = Math.max(...young.map(unit));
  assert.ok(minOld > maxNew, `old hubs from ${minOld} $/boe, new fields up to ${maxNew} $/boe`);
  assert.ok(unit('johan-sverdrup') < 2);
});

test('shelf data: cap holds at other exchange rates and prices, opex never rises with time, older fields cost more per boe (if data present)', { skip: !fs.existsSync(path.join(__dirname, '..', 'public', 'data', 'fields.json')) }, () => {
  const d = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'public', 'data', 'fields.json'), 'utf8'));
  for (const a of [{ usdnok: 8 }, { usdnok: 12 }, { brent: 60 }, { brent: 95, gas: 50 }]) {
    const usdnok = a.usdnok ?? V.DEFAULTS.usdnok;
    for (const [slug, v] of V.valueAll(d.fields, a, d.lastFullYear)) {
      const ops = v.years.filter((y) => y.q > 0);
      for (let i = 0; i < ops.length; i++) {
        assert.ok(ops[i].opex <= V.OPEX_CAP_NOK / usdnok + 1e-9, `${JSON.stringify(a)} ${slug} ${ops[i].year} opex ${ops[i].opex}`);
        // Late life: total opex falls (or stays) as production falls; the economic limit ends the field instead
        if (i) assert.ok(ops[i].opex <= ops[i - 1].opex + 1e-9, `${slug} opex rises in ${ops[i].year}`);
      }
      const last = ops[ops.length - 1];
      if (last) assert.ok(last.opex <= last.rev + 1e-9, `${slug} last year opex above revenue`);
    }
  }
  // Age profile: median 2026 opex per boe rises with the years since first production
  const vals = V.valueAll(d.fields, {}, d.lastFullYear), y0 = d.lastFullYear + 1;
  const groups = [[], [], []];
  for (const f of d.fields) {
    const first = f.prod.find((r) => r[5] > 0), y = vals.get(f.slug).years.find((r) => r.year === y0 && r.q > 0);
    if (!first || !y) continue;
    const age = y0 - first[0];
    groups[age < 15 ? 0 : age < 30 ? 1 : 2].push(y.opex / y.q);
  }
  const med = (xs) => xs.sort((p, q) => p - q)[Math.floor(xs.length / 2)];
  const [young, mid, old] = groups.map(med);
  assert.ok(young < mid && mid < old, `median $/boe by age: <15 yrs ${young}, 15–30 ${mid}, 30+ ${old}`);
});

test('opex calibration: company unit costs match reported figures and old hubs stay within USD 30–40/boe', () => {
  const D = require('../public/data/fields.json');
  const m = V.valueAll(D.fields, {}, D.lastFullYear), Y = D.lastFullYear + 1, acc = {};
  for (const f of D.fields) {
    const r = m.get(f.slug) && m.get(f.slug).years.find((x) => x.year === Y); if (!r) continue;
    for (const [n, s] of f.owners || []) { const o = acc[n] || (acc[n] = { o: 0, q: 0 }); o.o += r.opex * s / 100; o.q += r.q * s / 100; }
  }
  const unit = (n) => acc[n].o / acc[n].q;
  for (const [n, target] of [['Aker BP ASA', 7.3], ['Vår Energi ASA', 11.1], ['Equinor Energy AS', 6.0], ['OKEA ASA', 25]]) {
    assert.ok(Math.abs(unit(n) - target) < 0.3, `${n} ${unit(n).toFixed(2)} vs ${target}`);
  }
  for (const s of ['gullfaks', 'statfjord', 'norne', 'ula']) {
    const r = m.get(s).years.find((x) => x.year === Y);
    const boe = r.opex / r.q;
    assert.ok(boe >= 25 && boe <= 40, `${s} ${boe.toFixed(1)} USD/boe`);
  }
});

test('tax is paid half a year after the cash flow it belongs to', () => {
  // pvCash: pre-tax part at mid-year, tax half a year later
  const r = 0.08, t = 2.5;
  assert.ok(Math.abs(V.pvCash(22, 78, t, r) - (100 * Math.pow(1 + r, -t) - 78 * Math.pow(1 + r, -t - V.TAX_LAG))) < 1e-9);
  assert.strictEqual(V.TAX_LAG, 0.5);
  // A taxed field is worth more with the lag than if tax were paid with the cash flow
  const v = V.valueField(field(), {}, LAST);
  const noLag = v.years.reduce((s, y) => s + y.fcf * y.df, 0);
  assert.ok(v.npv > noLag, `${v.npv} vs ${noLag}`);
  // The decommissioning row's pv equals pvCash of its own fcf and tax (so deal pages that recompute PV agree)
  const d = v.years[v.years.length - 1];
  assert.ok(Math.abs(V.pvCash(d.fcf, d.tax, d.year - V.DEFAULTS.startYear + 0.5, V.DEFAULTS.discount) - d.pv) < 1e-6 * Math.max(1, Math.abs(d.pv)));
});

// "Nye funn": discoveries without a PDO, with Sodir's resources and an estimated development cost.
test('new discoveries: cost model calibrated on real developments, sensible concepts', () => {
  const D = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '..', 'public', 'data', 'discoveries.json'), 'utf8'));
  const list = D.discoveries;
  assert.ok(list.length >= 50, `${list.length} discoveries`);
  // Only discoveries without a PDO.
  assert.ok(list.every((d) => ['Production in clarification phase', 'Production likely but unclarified', 'Production not evaluated'].includes(d.status)));
  // Every discovery with a resource estimate has a concept and a cost range around the estimate.
  for (const d of list.filter((x) => x.mmboe > 0)) {
    assert.ok(d.concept && d.capex && d.capex.low < d.capex.usdM && d.capex.usdM < d.capex.high, d.name);
    const perBoe = d.capex.usdM / d.mmboe;
    // Tiny discoveries (a single well, e.g. Nøkken at 0.4 million boe) are expensive per barrel; the rest stay in a normal range.
    assert.ok(perBoe > 8 && perBoe < (d.mmboe < 2 ? 150 : 60), `${d.name}: ${perBoe.toFixed(1)} USD/boe`);
  }
  // Tie-backs: cost per barrel falls with size (economies of scale), fitted on 20+ recent fields.
  const { tieback, standalone } = D.model;
  assert.ok(tieback.n >= 20 && tieback.b > 0.5 && tieback.b < 1, JSON.stringify(tieback));
  assert.ok(standalone.n >= 10 && standalone.b > 0.6 && standalone.b < 1, JSON.stringify(standalone));
  // Wisting (far from infrastructure in the Barents Sea) is a standalone development of roughly USD 8–15 bn.
  const w = list.find((d) => d.name === 'Wisting');
  assert.equal(w.concept, 'standalone');
  assert.ok(w.capex.usdM > 8000 && w.capex.usdM < 15000, String(w.capex.usdM));
  // Gas discoveries are never tied back to an oil-only host (Lupa goes to Snøhvit, not Goliat).
  assert.equal(list.find((d) => d.name === 'Lupa').host.name, 'Snøhvit');
});

// Futures page: every price series is sourced, dated and has a known price basis; the pipeline map has the main export routes.
test('futures: price history from 2000 to this year (annual + year to date) for the 2000–2050 charts', () => {
  const H = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'public', 'data', 'history.json'), 'utf8'));
  const yrs = H.prices.filter((p) => p[0] >= 2000).map((p) => p[0]);
  for (let y = 2000; y <= yrs[yrs.length - 1]; y++) assert.ok(yrs.includes(y), `price history missing ${y}`);
  for (const [y, b, g] of H.prices.filter((p) => p[0] >= 2000)) assert.ok(b > 10 && b < 200 && g > 1 && g < 60, `${y}: Brent ${b}, gas ${g}`);
  assert.ok(H.ytd && H.ytd.year === yrs[yrs.length - 1] + 1, 'this year so far follows the last full year');
  assert.ok(H.ytd.months >= 1 && H.ytd.months <= 12 && H.ytd.brent > 10 && H.ytd.gas > 1, JSON.stringify(H.ytd));
  assert.ok(H.cpi.some((c) => c[0] === 2025) && H.cpi.some((c) => c[0] === H.ytd.year), 'CPI for the 2025-dollar conversion');
});

test('infrastructure: pipelines reach their terminals; unmapped last stretches are marked connectors', () => {
  const P = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'public', 'data', 'pipelines.json'), 'utf8'));
  const km = ([x1, y1], [x2, y2]) => { const r = Math.PI / 180; const h = Math.sin(((y2 - y1) * r) / 2) ** 2 + Math.cos(y1 * r) * Math.cos(y2 * r) * Math.sin(((x2 - x1) * r) / 2) ** 2; return 2 * 6371 * Math.asin(Math.sqrt(h)); };
  const term = (n) => P.terminals.find((t) => t.name === n);
  for (const n of ['Kårstø', 'Kollsnes', 'Nyhamna', 'Emden', 'Dornum', 'Easington', 'Dunkerque']) assert.ok(term(n), `terminal ${n}`);
  // Every terminal is reached: a mapped line or a connector ends within 0.3 km of it.
  for (const t of P.terminals) {
    const near = Math.min(...P.features.flatMap((f) => f.geometry.coordinates.flat()).map((v) => km(v, [t.lon, t.lat])));
    assert.ok(near <= 0.3, `${t.name}: nearest line point ${near.toFixed(2)} km away`);
  }
  const conn = P.features.filter((f) => f.properties.connector);
  assert.ok(conn.length && conn.every((f) => f.properties.gapKm > 0.3 && f.geometry.coordinates[0].length === 2), 'connectors are marked straight two-point lines');
  assert.ok(conn.some((f) => f.properties.name === 'Statpipe' && f.properties.terminal === 'Kårstø' && f.properties.gapKm > 15), 'Statpipe Kalstø–Kårstø connector');
  assert.ok(P.features.some((f) => /^Europipe/.test(f.properties.name) && f.properties.to === 'DORNUM'), 'Europipe lands at Dornum');
  assert.ok(P.installations.filter((i) => i.type === 'riser').some((i) => /^Draupner/.test(i.name)), 'Draupner riser platform');
  const v = P.features.filter((f) => !f.properties.connector).reduce((s, f) => s + f.geometry.coordinates.flat().length, 0);
  assert.ok(v > 2500, `full detail kept (${v} vertices; thinning to ~1 km left about 2 100)`);
});

test('futures: daily Brent and monthly European gas history from 2000 (prices.json)', () => {
  const P = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'public', 'data', 'prices.json'), 'utf8'));
  assert.ok(P.brent.start.startsWith('2000-01') && P.brent.d.length > 6000, `Brent daily: ${P.brent.start}, ${P.brent.d.length} days`);
  for (let i = 1; i < P.brent.d.length; i++) assert.ok(P.brent.d[i][0] > P.brent.d[i - 1][0] && P.brent.d[i][0] - P.brent.d[i - 1][0] <= 14, `Brent dates in order without long gaps at ${i}`);
  assert.ok(P.brent.d.every(([, v]) => v > 5 && v < 200), 'Brent within USD 5–200');
  assert.equal(P.gas.m[0][0], '2000-01');
  assert.ok(P.gas.m.length >= 12 * 26 && P.gas.m.every(([ym, v]) => /^\d{4}-\d{2}$/.test(ym) && v > 1 && v < 100), 'European gas monthly');
  assert.ok(/public domain/.test(P.brent.source) && /CC BY/.test(P.gas.source), 'open licences stated');
});

test('futures: scenario data is sourced and consistent, pipelines include the export routes', () => {
  const read = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'public', 'data', f), 'utf8'));
  const F = read('futures.json');
  for (const s of [...F.oil.series, ...F.gas.series]) {
    assert.ok(/^https:\/\//.test(s.url) && s.date && s.pub, `${s.id} needs url, date and publication`);
    assert.ok(['real2024', 'real2025', 'real2027', 'nominal'].includes(s.basis), s.id);
    assert.ok(['scenario', 'forecast', 'futures', 'reference'].includes(s.kind), s.id);
    assert.ok(['USD/bbl', 'USD/MBtu', 'EUR/MWh', 'GBp/therm', undefined].includes(s.unit), s.id + ' unit');
    if (s.unit === 'GBp/therm') assert.ok(s.fx > 1 && s.fx < 2, s.id + ' needs its GBPUSD rate');
    const ys = s.points.map((p) => p[0]);
    assert.deepEqual(ys, [...ys].sort((a, b) => a - b), `${s.id} years in order`);
    assert.ok(s.points.every(([y, v]) => y >= 2025 && y <= 2050 && v > 0), s.id);
  }
  // Oil: only the IEA's main scenario (STEPS). Gas: STEPS plus CPS and NZE, and the US price as a reference – WEO 2026
  // table 2.2: crude 68 / 75 / 70; EU gas 11.1 in 2025, CPS 9.4 / 10.5 and NZE 4.2 / 4.0 in 2035 / 2050; US 4.1 / 4.6 (STEPS).
  assert.deepEqual(F.oil.series.filter((s) => s.org === 'IEA').map((s) => s.id), ['iea-steps']);
  const g = (id) => F.gas.series.find((s) => s.id === id);
  assert.deepEqual(g('iea-cps').points, [[2025, 11.1], [2035, 9.4], [2050, 10.5]]);
  assert.deepEqual(g('iea-nze').points, [[2025, 11.1], [2035, 4.2], [2050, 4.0]]);
  assert.deepEqual(g('iea-us').points, [[2025, 3.5], [2035, 4.1], [2050, 4.6]]);
  // DESNZ 2025 (NBP, p/therm, real 2024): low ≤ central ≤ high every year, and the band's low edge comes just before the high.
  const [lo, hi, mid] = ['desnz-a', 'desnz-c', 'desnz-b'].map(g);
  lo.points.forEach(([y, v], i) => assert.ok(v <= mid.points[i][1] && mid.points[i][1] <= hi.points[i][1] && y === hi.points[i][0], 'DESNZ ' + y));
  assert.equal(F.gas.series.indexOf(hi), F.gas.series.indexOf(lo) + 1);
  assert.equal(mid.points.find((p) => p[0] === 2050)[1], 66);
  assert.deepEqual(F.oil.series.find((s) => s.id === 'iea-steps').points, [[2025, 68], [2035, 75], [2050, 70]]);
  assert.equal(F.gas.series.find((s) => s.id === 'iea-steps').points[0][1], 11.1);
  const P = read('pipelines.json');
  const names = new Set(P.features.map((f) => f.properties.name));
  for (const n of ['Langeled', 'Europipe I', 'Europipe II', 'Franpipe', 'Zeepipe I', 'Vesterled', 'Polarled', 'Baltic Pipe']) assert.ok(names.has(n), n);
  assert.ok(P.terminals.some((x) => x.name === 'Kårstø' && Math.abs(x.lat - 59.27) < 0.1));
});

// Nye funn: discoveries are valued as fields that have not started, with development spent only in the build years.
test('discoveries: net present value with a realistic start, build-year spending and no reserve growth', () => {
  const D = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'public', 'data', 'discoveries.json'), 'utf8')).discoveries;
  const w = D.find((d) => d.name === 'Wisting');
  const v = V.valueDiscovery(w, {}, LAST);
  assert.ok(v.firstYear >= V.DEFAULTS.startYear + 5, `first production ${v.firstYear}`);
  // Development investment is spent once: 80 % of the estimate over the 5 build years, nothing before.
  const dev = v.years.filter((r) => r.q === 0 && r.capex > 0);
  assert.equal(dev.length, 5);
  assert.ok(Math.abs(dev.reduce((s, r) => s + r.capex, 0) - 0.8 * w.capex.usdM) < 1, 'development capex counted once');
  assert.ok(Math.abs(v.cum - w.mmboe) < 0.5, 'volume = Sodir estimate (no reserve growth)');
  assert.ok(v.npv > 0, `Wisting NPV ${v.npv}`);
  // Value rises with the oil price; a single-well discovery is not worth developing.
  assert.ok(V.valueDiscovery(w, { brent: 85 }, LAST).npv > v.npv);
  assert.ok(V.valueDiscovery(D.find((d) => d.name === 'Nøkken'), {}, LAST).npv < 0);
  // No estimate, no value.
  assert.equal(V.valueDiscovery(D.find((d) => d.mmboe == null), {}, LAST), null);
});

// Discovery production profiles: plateau length and rate scale with size (Wisting ~4 years, small ones decline at once).
test('discoveries: plateau 0–5 years by size; user overrides; profile still produces the Sodir estimate', () => {
  const D = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'public', 'data', 'discoveries.json'), 'utf8')).discoveries;
  const w = D.find((d) => d.name === 'Wisting');
  const vw = V.valueDiscovery(w, {}, LAST);
  assert.ok(vw.plateauYears >= 3 && vw.plateauYears <= 4, `Wisting plateau ${vw.plateauYears}`);
  const small = D.find((d) => d.mmboe > 3 && d.mmboe < 15 && d.capex);
  const vs = V.valueDiscovery(small, {}, LAST);
  assert.equal(vs.plateauYears, 0, `${small.name} declines from the first year`);
  const prod = vs.years.filter((r) => r.q > 0).map((r) => r.q);
  assert.ok(prod.every((q, i) => i === 0 || q <= prod[i - 1]), 'never rises');
  assert.ok(Math.abs(vs.cum - small.mmboe) < 0.2, 'produces the Sodir estimate');
  // Overrides: a cheaper development is worth more; a longer plateau is honoured.
  assert.ok(V.valueDiscovery(w, {}, LAST, { devCostUsdM: w.capex.usdM * 0.7 }).npv > vw.npv);
  assert.equal(V.valueDiscovery(w, {}, LAST, { plateauYears: 6 }).plateauYears, 6);
  // Owners from the licence register add up to 100 %.
  for (const d of D.filter((x) => x.owners.length)) assert.ok(Math.abs(d.owners.reduce((s, o) => s + o[1], 0) - 100) < 0.01, d.name);
});

// Gas price path: the assumption holds through 2027, then a straight line to USD 35/boe in 2050, flat after.
test('gas price path: flat to 2027, linear to $35/boe in 2050; switch off for flat decks', () => {
  const usd = (y, a = {}) => V.gasEurAt({ ...V.DEFAULTS, ...a }, y) * V.MWH_PER_BOE_GAS * V.DEFAULTS.eurusd;
  const start = V.DEFAULTS.gasEur * V.MWH_PER_BOE_GAS * V.DEFAULTS.eurusd;
  for (const y of [2025, 2026, 2027]) assert.ok(Math.abs(usd(y) - start) < 1e-9, `${y}`);
  assert.ok(Math.abs(usd(2050) - 35) < 1e-9 && Math.abs(usd(2060) - 35) < 1e-9);
  assert.ok(Math.abs(usd(2038) - (start + (35 - start) * 11 / 23)) < 1e-9, 'linear in between');
  assert.equal(usd(2040, { gasDecline: false }), start);
  // A gas field is worth less on the path than at a flat price; an oil field barely changes.
  const D = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'public', 'data', 'fields.json'), 'utf8'));
  const val = (slug, a) => V.valueField(D.fields.find((f) => f.slug === slug), a, D.lastFullYear).npv;
  assert.ok(val('troll', {}) < 0.95 * val('troll', { gasDecline: false }));
  assert.ok(Math.abs(val('johan-sverdrup', {}) / val('johan-sverdrup', { gasDecline: false }) - 1) < 0.02);
});
