/* Feltverdi valuation engine – simplified after-tax DCF per field on the Norwegian Continental Shelf.
 * Real terms (USD, base year = startYear), mid-year discounting. Works in the browser (window.FVValuation) and in Node.
 *
 * Model (all figures gross for 100% of the field; owners' values are their share of the gross value):
 *  - Production: starts at last full year's production and declines exponentially. The decline rate follows the
 *    field's own observed decline over the last five years, bounded by Sodir's remaining reserves (never faster than
 *    producing exactly those) and by reserves × reserveGrowth (never slower). See valueField() for details.
 *    New fields (first production in the last two years) and approved fields get a 3-year plateau first.
 *  - Price: product mix of the remaining reserves. Oil/condensate = Brent − $1; NGL = 60 % of Brent;
 *    gas = €/MWh × 1.75 MWh/boe × EURUSD − USD 2/boe transport tariff (Gassco).
 *    Operating and decommissioning costs are mostly paid in NOK: they are calibrated in USD at USD/NOK 10 and scale with
 *    10 / USD/NOK when the exchange rate is changed (like the NOK capex).
 *  - Opex: from the field's facilities (fixed per facility and open well + a cost per boe), otherwise 60 % fixed + 40 % variable
 *    by field type, so unit cost rises as the field declines; never above NOK 5 bn a year per field (OPEX_CAP_NOK).
 *  - Capex: Sodir's expected future investments per field, spread over expected production ($1–20/boe); without a Sodir
 *    figure, the field's own investment intensity (last 3 reported years, NOK → USD) per boe, clamped to $2–12/boe.
 *  - Tax (2022 rules): 22 % corporate tax (capex depreciated over 6 years) + 71.8 % special tax (capex expensed
 *    immediately plus uplift, corporate tax deductible) ≈ 78 % marginal. Losses are assumed usable (owner pays tax elsewhere),
 *    and deductions still unused when a field stops are counted in the years they fall due (tax is per company, not per field).
 *    Deductions from past investments that are not yet used (depreciation, uplift) follow the field and are counted,
 *    with the rules that applied in the year of each investment – see investmentDeductions().
 *  - Decommissioning: $/boe × original recoverable volume, two years after shut-down, 78 % tax-deductible.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FVValuation = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const BOE_PER_SM3 = 6.29;
  // 1 boe of gas = 159 Sm3 (1000 Sm3 = 1 Sm3 o.e.). Gassco's deliveries: 1,295 TWh from 117.6 bn Sm3 in 2024 and 1,207 TWh
  // from 109.1 bn Sm3 in 2023 ≈ 11.0 kWh/Sm3 (gross calorific value, the basis of TTF/NBP prices) → 159 × 11.0 ≈ 1.75 MWh.
  const MWH_PER_BOE_GAS = 1.75;
  const MMBTU_PER_BOE_GAS = 5.97; // 1.75 MWh × 3.412 MMBtu/MWh
  const FX_COST_REF = 10.0; // USD/NOK at which the USD opex/decommissioning constants apply (NOK costs)
  const CIT = 0.22, SPT = 0.718, MARGINAL = 0.78;
  // Petroleum tax for an income year is paid in six instalments: three in the second half of that year and three in the
  // first half of the next (Skatteetaten). On average that is about half a year after the cash flow it belongs to, which
  // is discounted at mid-year. So tax (and tax saved by deductions) is discounted TAX_LAG years later than the cash flow.
  const TAX_LAG = 0.5;
  /** Present value at rate r of a year's after-tax cash flow `fcf` containing `tax`, t years (mid-year) from the base. */
  function pvCash(fcf, tax, t, r) { const d = Math.pow(1 + r, -t); return (fcf + (tax || 0)) * d - (tax || 0) * d * Math.pow(1 + r, -TAX_LAG); }
  // Gas is sold at European hubs; NCS gas pays Gassco transport tariffs to get there (about NOK 0.10–0.15 per Sm³,
  // ≈ USD 2 per boe). Company production costs (which the opex is calibrated to) exclude transport, so it is deducted here.
  const GAS_TARIFF = 2.0; // USD per boe

  const DEFAULTS = {
    brent: 65,        // USD/bbl, real
    gasEur: 35,       // EUR/MWh (TTF/NBP-type), real – the price through gasHoldUntil
    // Gas price path: gasEur through gasHoldUntil, then a straight line to gasEndUsdBoe (USD per boe) in gasEndYear,
    // flat after. gasDecline = false gives a flat price (used for fixed price decks and scenarios).
    gasDecline: true, gasHoldUntil: 2027, gasEndYear: 2050, gasEndUsdBoe: 40,
    eurusd: 1.15,
    usdnok: 10.0,
    discount: 0.08,   // real, after tax
    startYear: 2026,
    decomPerBoe: 1.0, // USD per boe of original recoverable volume (gross)
    reserveGrowth: 1.6, // cap on implied growth of Sodir's remaining reserves (1.0 = use Sodir's reserves as they are)
  };

  // Fallback opex (USD/boe at the starting rate) by hydrocarbon type – used only for fields without a facility profile
  const OPEX_BY_TYPE = { OIL: 12, 'OIL/GAS': 11, 'OIL/CONDENSATE': 11, GAS: 7, 'GAS/CONDENSATE': 8 };

  // Field-specific operating cost from the field's facilities (Sodir facility register and development wells).
  // Annual fixed cost (USD million per year) per facility in service, plus a cost per open well, plus a variable cost per boe;
  // tie-backs (no surface facility of their own) pay a processing tariff per boe to the host instead of running a platform.
  // Re-calibrated 2026-11-28 (opex review, run 1). Shelf opex 2026 ≈ NOK 96 bn net of tie-back tariffs (transfers between
  // fields), against Norsk Petroleum's ≈ NOK 94 bn for 2025 (excl. transport). The old flat USD 2.5 m per well (half of
  // all opex) made old platform fields with 100–200 wells (Ekofisk, Gullfaks, Valhall, Eldfisk) cost USD 30–64/boe; platform
  // wells are now cheaper than subsea wells. Share-weighted 2025 unit costs vs reported: Aker BP 6.1 vs 7.3, Vår Energi
  // 11.6 vs 11.1, Equinor 6.2 vs ≤ 7.45, ConocoPhillips 12.1 vs ~11.7 (EMENA), OKEA 21 vs 24–29 USD/boe; Johan Sverdrup < 2.
  const OPEX_FAC = {
    gbs: 60, steelLarge: 40, steelSmall: 14, floater: 52, onshore: 100, template: 1, // USD million per year per facility
    wellPlatform: 1.5, // USD million per year per open platform well (dry tree, serviced from the platform)
    wellSubsea: 2.5,   // USD million per year per open subsea well (intervention needs a vessel or rig)
    variable: 1.0,   // USD per boe (chemicals, power and fuel, CO2 tax and emission allowances)
    tieback: 4,      // USD per boe processing tariff paid to the host
  };
  // Decommissioning from the same profile (USD million, real): plugging each open well + removing each facility.
  // Plugging: Sodir gives "just under NOK 50 million [the simplest] to several hundred million" per well, more than
  // NOK 1 billion for the most complex, and well plugging is more than half of all cessation cost. A platform well is
  // set at USD 8 million (NOK 80 million, above Sodir's floor), a subsea well (plugged from a rig) at USD 18 million.
  // Checked 2026-11-28 against operators' discounted removal provisions (Petoro/SDFI NOK 76 bn, Aker BP USD 4.67 bn,
  // Vår Energi USD 3.83 bn at end-2025; ConocoPhillips Skandinavia NOK 16.3 bn at end-2024): the model's share-weighted
  // PV at ~2 % real is about 7 % lower in total (Aker BP −22 %, Petoro −11 %, Vår +4 %, ConocoPhillips +27 %).
  // Removal costs are rounded industry levels; concrete gravity-based substructures (Condeep) are normally left in
  // place, so only the topside is counted.
  // Hard ceiling on a field's total operating cost: NOK 5 billion per year (gross, 100 % of the field), converted with the
  // assumptions' USD/NOK in forecast years. Actual years use the model's fixed NOK-10 cost basis (USD 500 million).
  const OPEX_CAP_NOK = 5000; // NOK million per year
  const HIST_OPEX_CAP = OPEX_CAP_NOK / FX_COST_REF; // USD million, actual years
  const DECOM_FAC = { gbs: 300, steelLarge: 250, steelSmall: 80, floater: 120, onshore: 0, template: 8, wellPlatform: 8, wellSubsea: 18 };

  // Tie-backs pay the host a processing tariff (OPEX_FAC.tieback per boe). The host's owners receive it as income (taxed
  // like other petroleum income), so it is credited to the host field; otherwise the same cost would be counted twice
  // (once in the host's own facility costs, once as the tie-back's tariff) and nobody would earn it. Hosts from the
  // operators' and Norsk Petroleum's public field descriptions. Not listed: tie-backs to hosts outside Norway (Rev, Trym)
  // and Snøhvit/Ormen Lange, whose "tariff" stands for their own onshore plants (Hammerfest LNG, Nyhamna).
  const TIEBACK_HOST = {
    alve: 'norne', marulk: 'norne', urd: 'norne', skuld: 'norne', verdande: 'norne',
    bauge: 'njord', fenja: 'njord', hyme: 'njord',
    breidablikk: 'grane', svalin: 'grane',
    boyla: 'alvheim', skogul: 'alvheim', vilje: 'alvheim', volund: 'alvheim', tyrving: 'alvheim',
    duva: 'gjoa', nova: 'gjoa', vega: 'gjoa',
    dvalin: 'heidrun',
    fram: 'troll', 'fram-h-nord': 'troll', byrding: 'troll',
    gimle: 'gullfaks', 'gullfaks-sor': 'gullfaks', sindre: 'gullfaks', tordis: 'gullfaks', 'visund-sor': 'gullfaks',
    gungne: 'sleipner-ost', sigyn: 'sleipner-ost', utgard: 'sleipner-ost',
    'halten-ost': 'asgard', mikkel: 'asgard', morvin: 'asgard', trestakk: 'asgard',
    maria: 'kristin', tyrihans: 'kristin',
    'idun-nord': 'skarv', orn: 'skarv', 'aerfugl-nord': 'skarv',
    oda: 'ula', blane: 'ula', 'tambar-ost': 'tambar',
    'ringhorne-ost': 'balder',
    solveig: 'edvard-grieg', symra: 'ivar-aasen', hanz: 'ivar-aasen',
    'statfjord-nord': 'statfjord', 'statfjord-ost': 'statfjord', sygna: 'statfjord',
    'tommeliten-a': 'ekofisk', tor: 'ekofisk',
    tune: 'oseberg', berling: 'oseberg',
    vigdis: 'snorre',
    eirin: 'gina-krog', irpa: 'aasta-hansteen', bestla: 'brage',
  };
  const paysTariff = (f, ov = {}) => !!(f.fac && f.fac.tieback && ov.opexBoe == null && TIEBACK_HOST[f.slug]);
  /** Tie-back fields that pay their processing tariff to `host`. */
  function tiebacksOf(host, fields) { return fields.filter((f) => TIEBACK_HOST[f.slug] === host.slug && paysTariff(f)); }
  // Tariff income (real USD million per forecast year, index 0 = start year) from the tie-backs' modelled production
  // Tariff income in an actual year y (real USD million) from the tie-backs' reported production
  function tariffHist(tiebacks, y) {
    let t = 0;
    for (const tb of tiebacks || []) { const p = tb.prod.find((r) => r[0] === y); if (p) t += p[5] * BOE_PER_SM3 * OPEX_FAC.tieback; }
    return t;
  }
  function tariffFromYears(list, a) {
    const out = [], k = OPEX_FAC.tieback * FX_COST_REF / a.usdnok;
    for (const years of list) for (const r of years) if (r.q > 0) { const i = r.year - a.startYear; out[i] = (out[i] || 0) + r.q * k; }
    return out;
  }

  // Operator efficiency: the facility model gives an industry-average cost; operators differ. Factors on each operated
  // field's own costs (not the tie-back tariff), solved so the share-weighted 2026 unit cost of each company matches its
  // reported production cost: Aker BP 7.3 USD/boe (2025), Vår Energi 11.1 (2025), Equinor 6 (Norway, average production
  // cost per boe excl. transport, 20-F 2025), OKEA 25 (Q3 2025; Q4's 28.8 had heavy maintenance). Solved 2026-11-28
  // together with HUB_OPEX_MAX and the NOK 5 bn cap; re-solve if any of them changes. Other operators use 1.
  const OPEX_OPERATOR = { 'Aker BP ASA': 1.277, 'Vår Energi ASA': 1.048, 'Equinor Energy AS': 1.06, 'OKEA ASA': 1.435 };
  // Old hubs: open-well counts include idle wells, and much of a hub's cost serves fields it processes that pay no
  // tie-back tariff in the model (e.g. Gullfaks Sør, Statfjord's satellites, Norne's area). A field with its own surface
  // facilities is therefore held to at most HUB_OPEX_MAX USD/boe at its latest full-year production.
  const HUB_OPEX_MAX = 32;
  const lastProd = (field) => { const p = field.prod && field.prod.length ? field.prod[field.prod.length - 1] : null; return p ? p[5] * BOE_PER_SM3 : 0; };
  function facilityOpex(field) {
    const p = field.fac;
    if (!p) return null;
    const o = p.own, F = OPEX_FAC, k = OPEX_OPERATOR[field.operator] ?? 1;
    let fixed = k * (F.gbs * o.gbs + F.steelLarge * o.steelLarge + F.steelSmall * o.steelSmall + F.floater * o.floater + F.onshore * (o.onshore || 0)
      + F.template * o.template + F.wellPlatform * p.wells.platform + F.wellSubsea * p.wells.subsea);
    const varOwn = k * F.variable;
    const hub = o.gbs + o.steelLarge + o.steelSmall + o.floater > 0, q = lastProd(field);
    if (hub && q > 0 && (fixed + varOwn * q) / q > HUB_OPEX_MAX) fixed = Math.max(0, (HUB_OPEX_MAX - varOwn) * q);
    return { fixed, variable: varOwn + (p.tieback ? F.tieback : 0) };
  }
  function facilityDecom(field) {
    const p = field.fac;
    if (!p) return null;
    const o = p.own, D = DECOM_FAC;
    return D.gbs * o.gbs + D.steelLarge * o.steelLarge + D.steelSmall * o.steelSmall + D.floater * o.floater + D.onshore * (o.onshore || 0)
      + D.template * o.template + D.wellPlatform * p.wells.platform + D.wellSubsea * p.wells.subsea;
  }

  // ----- Petroleum tax deductions from investments (Norway) -----
  // Before 2022: corporate tax (28 % → 22 %) and special tax (78 % minus the corporate rate) on the same base; investments
  // depreciated over 6 years from the year they are made, plus uplift (friinntekt) in the special-tax base over 4 years
  // (30 % until 2012, 22 % 2013–15, then 21.6/21.2/20.8 %). Temporary package: investments made in 2020–21 are expensed
  // immediately in the special-tax base with 24 % uplift; fields with a development plan approved 2020–23 get 17.69 %
  // uplift on investments until production starts. From 2022: special tax is a cash-flow tax (71.8 %, investments expensed
  // immediately, 12.4 % uplift) and corporate tax is deductible in it, so a corporate-tax deduction is worth
  // 22 % × (1 − 71.8 %) ≈ 6.2 % and a special-tax deduction 71.8 %. In every year the two together are worth 78 %.
  const INFLATION = 0.02; // turns future nominal NOK deductions into real terms
  function citRate(y) { return y <= 2013 ? 0.28 : y <= 2015 ? 0.27 : y === 2016 ? 0.25 : y === 2017 ? 0.24 : y === 2018 ? 0.23 : 0.22; }
  function deductionWorth(y) { return y >= 2022 ? { cit: CIT * (1 - SPT), spt: SPT } : { cit: citRate(y), spt: MARGINAL - citRate(y) }; }
  const UPLIFT = { perm: 0.124, temp: 0.1769, y2020: 0.24 };
  const tempPackage = (field) => field.approved >= 2020 && field.approved <= 2023;
  // Deductions from an investment I made in year y: [[year, corporate-tax deduction, special-tax deduction], …] (same unit as I)
  function investmentDeductions(field, y, I, firstProd) {
    const out = [];
    for (let k = 0; k < 6; k++) out.push([y + k, I / 6, 0]);
    if (y >= 2020) {
      const up = y < 2022 ? UPLIFT.y2020 : tempPackage(field) && (firstProd == null || y <= firstProd) ? UPLIFT.temp : UPLIFT.perm;
      out[0][2] += I * (1 + up);
    } else {
      const up = y <= 2012 ? 0.30 : y <= 2015 ? 0.22 : y === 2016 ? 0.216 : y === 2017 ? 0.212 : 0.208;
      for (let k = 0; k < 6; k++) out[k][2] += I / 6;
      for (let k = 0; k < 4; k++) out[k][2] += I * up / 4;
    }
    return out;
  }
  // All deductions from the field's reported investments (nominal NOK million), by tax year; keep(y) filters investment years
  function deductionSchedule(field, keep = () => true, inv = field.inv) {
    const fp = firstProductionYear(field);
    const m = new Map();
    for (const [y, I] of inv) {
      if (!I || !keep(y)) continue;
      for (const [t, c, sp] of investmentDeductions(field, y, I, fp)) { const o = m.get(t) || { cit: 0, spt: 0 }; o.cit += c; o.spt += sp; m.set(t, o); }
    }
    return m;
  }
  // Tax saved in year t by the deductions in a schedule (nominal NOK million)
  function taxSaving(sched, t) { const d = sched.get(t); if (!d) return 0; const w = deductionWorth(t); return d.cit * w.cit + d.spt * w.spt; }

  function mix(field) {
    const r = field.rem || { oil: 0, gas: 0, ngl: 0, cond: 0, oe: 0 };
    const liquids = Math.max(0, r.oil + r.cond);
    const gas = Math.max(0, r.gas);
    const ngl = Math.max(0, r.oe - liquids - gas); // NGL is reported in tonnes; use the oe balance instead
    const tot = liquids + gas + ngl;
    if (tot <= 0) return { liquids: 1, gas: 0, ngl: 0 };
    return { liquids: liquids / tot, gas: gas / tot, ngl: ngl / tot };
  }

  function prices(a) {
    return { oil: a.brent - 1, ngl: 0.6 * a.brent, gas: Math.max(0, a.gasEur * MWH_PER_BOE_GAS * a.eurusd - GAS_TARIFF) };
  }

  function realisedPrice(field, a) {
    const m = mix(field), p = prices(a);
    return m.liquids * p.oil + m.ngl * p.ngl + m.gas * p.gas;
  }
  // Gas price (EUR/MWh) in a given year on the assumed path.
  function gasEurAt(a, year) {
    if (!a.gasDecline) return a.gasEur;
    const hold = a.gasHoldUntil ?? 2027, end = a.gasEndYear ?? 2050;
    const endEur = (a.gasEndUsdBoe ?? 40) / (MWH_PER_BOE_GAS * a.eurusd);
    if (year <= hold) return a.gasEur;
    if (year >= end) return endEur;
    return a.gasEur + (endEur - a.gasEur) * (year - hold) / (end - hold);
  }
  // Optional year-by-year price deck: a.pricePath = { brent: { year: USD/bbl }, gasEur: { year: EUR/MWh } } (real).
  // Years before the first entry use the first value, years after the last use the last value.
  function pathAt(map, year) {
    if (!map) return null;
    const ys = Object.keys(map).map(Number).sort((x, y) => x - y);
    if (!ys.length) return null;
    if (year <= ys[0]) return map[ys[0]];
    for (let i = ys.length - 1; i >= 0; i--) if (year >= ys[i]) return map[ys[i]];
    return map[ys[0]];
  }
  // The field's realised price (USD/boe) per year: oil and NGL flat (or on a.pricePath), gas on the path.
  function priceByYear(field, a) {
    const m = mix(field);
    const P = a.pricePath || {};
    const cache = new Map();
    return (year) => {
      if (!cache.has(year)) {
        const brent = pathAt(P.brent, year) ?? a.brent;
        const gasE = pathAt(P.gasEur, year) ?? gasEurAt(a, year);
        cache.set(year, m.liquids * (brent - 1) + m.ngl * 0.6 * brent + m.gas * Math.max(0, gasE * MWH_PER_BOE_GAS * a.eurusd - GAS_TARIFF));
      }
      return cache.get(year);
    };
  }

  function lastProduction(field, lastFullYear) {
    const row = field.prod.find((p) => p[0] === lastFullYear);
    return row ? row[5] * BOE_PER_SM3 : 0; // MMboe/yr
  }

  function firstProductionYear(field) {
    const row = field.prod.find((p) => p[5] > 0);
    return row ? row[0] : null;
  }

  const CAPEX_MIN = 1, CAPEX_MAX = 20; // USD/boe bounds on the Sodir-based capex intensity
  function capexIntensity(field, a, lastFullYear) {
    const inv = field.inv.slice(-3);
    let usd = 0, boe = 0;
    for (const [y, mnok] of inv) {
      usd += mnok / a.usdnok;
      const p = field.prod.find((r) => r[0] === y);
      boe += p ? p[5] * BOE_PER_SM3 : 0;
    }
    if (boe <= 0.05 || !inv.length) return 6;
    const first = firstProductionYear(field);
    if (first && first >= lastFullYear - 2) return 6; // ramping fields: historical capex is development, not sustaining
    return Math.min(12, Math.max(2, usd / boe));
  }

  // Sodir's expected investments (invExp) run from 1 January of invExp.year (e.g. "from 2025, in 2025 NOK"), while
  // the yearly investment figures may still stop the year before (2025 not yet reported) and the forecast starts at
  // a.startYear. The plan spreads invExp over all production from invExp.year on, so the part belonging to years
  // already past is not charged to the forecast again, and the missing past years get an estimate instead.
  //   Producing fields: intensity = invExp / (production since invExp.year + Sodir reserves × growth), bounded.
  //   New fields: 80 % is development, spread evenly over the years from invExp.year to first production; the rest is
  //   drilling and maintenance per boe produced.
  // gap: estimated investments [[year, NOK million]] for past years Sodir has not reported yet (real ≈ nominal).
  function capexPlan(field, a, lastFullYear, remSodir, prodBase, isNew, startIndex) {
    const exp = field.invExp && remSodir > 0.5 ? Math.max(0, field.invExp.mnok) : null; // NOK million, real
    const fy = field.invExp ? field.invExp.year : a.startYear;
    const reported = new Map(field.inv);
    const pastYears = []; for (let y = fy; y < a.startYear && y <= lastFullYear; y++) pastYears.push(y);
    const qOf = (y) => { const p = field.prod.find((r) => r[0] === y); return p ? p[5] * BOE_PER_SM3 : 0; };
    const qPast = pastYears.reduce((t, y) => t + qOf(y), 0);
    const gap = [];
    if (exp == null) { // no Sodir figure: the field's recent intensity for unreported past years with production
      const k = capexIntensity(field, a, lastFullYear);
      for (const y of pastYears) if (!reported.has(y) && qOf(y) > 0) gap.push([y, k * qOf(y) * a.usdnok]);
      return { capexSodir: null, devCapex: isNew ? 6 * remSodir : 0, gap };
    }
    if (isNew) {
      const nPre = Math.max(1, a.startYear + startIndex - fy), dev = 0.8 * exp;
      let spent = 0;
      for (const y of pastYears) { if (reported.has(y)) spent += reported.get(y); else { gap.push([y, dev / nPre]); spent += dev / nPre; } }
      return { capexSodir: Math.min(CAPEX_MAX, Math.max(CAPEX_MIN, 0.2 * exp / a.usdnok / prodBase)), devCapex: Math.max(0, dev - spent) / a.usdnok, gap };
    }
    const k = Math.min(CAPEX_MAX, Math.max(CAPEX_MIN, exp / a.usdnok / (prodBase + qPast))); // USD/boe
    for (const y of pastYears) if (!reported.has(y) && qOf(y) > 0) gap.push([y, k * qOf(y) * a.usdnok]);
    return { capexSodir: k, devCapex: 0, gap };
  }
  // Reported investments plus the estimate for past years Sodir has not reported yet (nominal NOK million)
  function investmentsWithGap(field, a, lastFullYear) {
    const g = setup(field, a, lastFullYear, {}, 1 + (Math.max(1, a.reserveGrowth ?? 1) - 1) / 2).invGap;
    return g.length ? [...field.inv, ...g].sort((x, y) => x[0] - y[0]) : field.inv;
  }

  // Classifies how the forecast should start
  // growth: reserve-growth multiplier applied to Sodir's remaining reserves for fields without a usable decline history
  function setup(field, a, lastFullYear, ov = {}, growth = 1) {
    const remSodir = (field.rem ? field.rem.oe * BOE_PER_SM3 : 0) + (ov.remAdd || 0);
    let remBoe = remSodir;
    const recBoe = field.rec ? field.rec.oe * BOE_PER_SM3 : 0;
    const q0 = lastProduction(field, lastFullYear);
    const first = firstProductionYear(field);
    let kind = 'decline', startIndex = 0, plateau = 0, plateauYears = 0, plateauSource = null;
    if (field.status === 'Shut down' || remBoe <= 0.05) kind = 'none';
    else if (field.status === 'Approved for production' || q0 <= 0 || (first && first >= lastFullYear - 1) || (field.outlook && field.outlook.plateau === 'plateau') || ov.plateauYears > 0) remBoe = remSodir * growth;
    if (kind === 'none') { /* nothing */ }
    // New: approved fields start the year after the start year; fields Sodir lists as producing but without production
    // last year started this year.
    else if (field.status === 'Approved for production' || q0 <= 0) {
      kind = 'new'; startIndex = ov.startIndex ?? (field.status === 'Producing' ? 0 : 1);
      // Plateau rate and length: 1/9 of reserves for 3 years unless given (discoveries scale both with size).
      plateau = remBoe * (ov.plateauShare ?? 1 / 9); plateauYears = ov.plateauYears != null ? Math.max(0, Math.round(ov.plateauYears)) : ov.newPlateauYears ?? 3;
      if (ov.plateauYears != null) plateauSource = 'user';
    }
    else if (first && first >= lastFullYear - 1) { kind = 'ramp'; plateau = Math.max(q0, remBoe / 9); plateauYears = 3; }
    else if ((field.outlook && field.outlook.plateau === 'plateau') || ov.plateauYears > 0) {
      // Plateau: hold the typical recent rate (median of the last three years), then decline at a normal tail rate.
      const recent = [lastFullYear - 2, lastFullYear - 1, lastFullYear].map((y) => { const p = field.prod.find((r) => r[0] === y); return p ? p[5] * BOE_PER_SM3 : 0; }).sort((x, y) => x - y);
      plateau = recent[1] > 0 ? recent[1] : q0;
      const tail = /^GAS/.test(field.hc) ? 0.10 : 0.12;
      plateauYears = Math.round((remBoe - plateau * (1 - tail) / tail) / plateau);
      plateauYears = Math.min(25, Math.max(1, plateauYears));
      kind = 'plateau'; plateauSource = field.outlook && field.outlook.plateau === 'plateau' ? field.outlook.basis : 'user';
    }
    if (ov.plateauYears != null && (kind === 'plateau' || kind === 'decline')) {
      if (ov.plateauYears <= 0) { kind = 'decline'; plateauYears = 0; remBoe = remSodir; }
      else { if (kind === 'decline') { plateau = q0; kind = 'plateau'; plateauSource = 'user'; } plateauYears = Math.round(ov.plateauYears); }
    }
    // Future capex: Sodir's expected future investments for the field (operators' own plans, fixed NOK), spread over the
    // production the model expects (Sodir reserves × the middle of the reserve-growth range), so total capex ≈ Sodir's
    // figure. New fields spend 80 % before first production and 20 % as drilling/maintenance during production.
    // The part of Sodir's figure that belongs to years already past is left out (capexPlan).
    // Without a Sodir figure: the field's recent investment intensity (or $6/boe for new fields).
    const prodBase = remSodir * Math.max(1, growth);
    const isNew = field.status === 'Approved for production' || q0 <= 0;
    const plan = capexPlan(field, a, lastFullYear, remSodir, prodBase, isNew, startIndex);
    const capexSodir = plan.capexSodir;
    const capexBoe = ov.capexBoe ?? capexSodir ?? capexIntensity(field, a, lastFullYear);
    const capexBasis = ov.capexBoe != null ? 'user' : capexSodir != null ? 'sodir' : 'history';
    const refRate = kind === 'decline' ? q0 : plateau;
    // Opex: from the field's facilities when known (and not overridden by the user), otherwise by hydrocarbon type.
    // Model costs are NOK costs expressed in USD at USD/NOK 10; a weaker NOK (higher USD/NOK) makes them cheaper in USD.
    const fxCost = FX_COST_REF / a.usdnok;
    const fo = ov.opexBoe == null ? facilityOpex(field) : null;
    let fixedOpex, varOpex, opexBoe, opexBasis;
    if (fo && refRate > 0) {
      fixedOpex = fo.fixed * fxCost; varOpex = fo.variable * fxCost; opexBasis = 'facilities';
      opexBoe = Math.min(fixedOpex + varOpex * refRate, OPEX_CAP_NOK / a.usdnok) / refRate;
    } else {
      opexBoe = ov.opexBoe ?? (OPEX_BY_TYPE[field.hc] ?? 10) * fxCost;
      fixedOpex = 0.6 * opexBoe * refRate; varOpex = 0.4 * opexBoe; opexBasis = ov.opexBoe != null ? 'user' : 'type';
    }
    // Decommissioning: user's $/boe, else from facilities (at least $0.5/boe of recoverable volume, for wells and
    // facilities still to be installed), else the default $/boe.
    // Deductions from past investments still to be used from the start year (real USD; corporate and special tax base)
    const hd = deductionSchedule(field, (y) => y < a.startYear, plan.gap.length ? [...field.inv, ...plan.gap] : field.inv);
    const histCit = [], histSpt = [];
    for (const [t, d] of hd) if (t >= a.startYear) { const i = t - a.startYear, k = 1 / a.usdnok / Math.pow(1 + INFLATION, i); histCit[i] = (histCit[i] || 0) + d.cit * k; histSpt[i] = (histSpt[i] || 0) + d.spt * k; }
    const fd = facilityDecom(field);
    const decomTotal = ov.decomPerBoe != null ? ov.decomPerBoe * recBoe : fd != null ? Math.max(fd, 0.5 * recBoe) * fxCost : null;
    return { histCit, histSpt, tempUplift: tempPackage(field) && !first, remBoe, remSodir, recBoe, q0, kind, startIndex, plateau, plateauYears, plateauSource, opexBoe, fixedOpex, varOpex, opexBasis, capexBoe, refRate, opexCap: OPEX_CAP_NOK / a.usdnok,
      capexBasis, devCapex: kind === 'new' ? plan.devCapex : 0, devYears: ov.devYears || null, invGap: plan.gap, decomPerBoe: ov.decomPerBoe, decomTotal, decomBasis: ov.decomPerBoe != null ? 'user' : fd != null ? 'facilities' : 'perBoe' };
  }

  function simulate(field, a, s, d, record) {
    const price = realisedPrice(field, a);
    const priceAt = priceByYear(field, a);
    const fixed = s.fixedOpex, varc = s.varOpex;
    const horizon = 45;
    const years = [];
    let q = 0, cum = 0, npv = 0, taxPv = 0, last = -1, dep = [];
    const lagF = Math.pow(1 + a.discount, -TAX_LAG);
    const plateauYears = s.plateauYears || 0;
    for (let i = 0; i < horizon; i++) {
      const y = a.startYear + i;
      let capex = 0;
      if (s.kind === 'new' && i < s.startIndex) {
        // Development spending is spread over the construction years just before start-up (all pre-production
        // years unless set: a discovery first needs a PDO, then builds).
        const devYears = Math.min(s.startIndex, s.devYears || s.startIndex);
        q = 0; capex = i >= s.startIndex - devYears ? s.devCapex / devYears : 0;
      } else {
        const k = i - s.startIndex;
        if (s.kind === 'decline') q = s.q0 * Math.pow(1 - d, k + 1);
        else q = k < plateauYears ? s.plateau : s.plateau * Math.pow(1 - d, k - plateauYears + 1);
      }
      const tariff = q > 0 && s.tariff ? s.tariff[i] || 0 : 0; // processing tariffs received from tie-backs
      const rev = q * priceAt(y) + tariff;
      const cs = a.costScale ? (a.costScale[y] ?? 1) : 1; // optional year-by-year cost factor (scenarios); 1 = none
      const opex = q > 0 ? Math.min(fixed + varc * q, s.opexCap) * cs : 0; // never above NOK 5 bn a year
      if (q > 0) capex = s.capexBoe * q * cs;
      else capex *= cs;
      if (q > 0 && rev - opex - 0.3 * capex <= 0) break; // economic limit
      dep.push(capex);
      // Tax depreciation is fixed in nominal NOK: in real terms each later year's sixth is worth 2 % a year less
      let depr = s.histCit[i] || 0;
      for (let j = Math.max(0, i - 5); j <= i; j++) depr += dep[j] / 6 / Math.pow(1 + INFLATION, i - j);
      const cit = CIT * (rev - opex - depr);
      const uplift = capex * (s.tempUplift && q <= 0 ? UPLIFT.temp : UPLIFT.perm);
      const spt = SPT * (rev - opex - capex - uplift - (s.histSpt[i] || 0) - cit);
      const tax = cit + spt;
      const fcf = rev - opex - capex - tax;
      const df = Math.pow(1 + a.discount, -(i + 0.5)), pv = pvCash(fcf, tax, i + 0.5, a.discount);
      npv += pv; taxPv += tax * df * lagF; cum += q; last = i;
      if (record) years.push({ year: y, q, rev, tariff, opex, capex, tax, fcf, df, pv });
    }
    // Deductions not yet used when the field stops are not lost: tax is paid per company, not per field, so the owners
    // use them against their other income on the shelf (special-tax losses are also refunded by the state). Counted in
    // the years they fall due (2022 rules: special-tax deduction 71.8 %, corporate-tax deduction 22 % × (1 − 71.8 %)).
    let restPv = 0;
    for (let i = last + 1; i < Math.max(last + 7, s.histCit.length, s.histSpt.length); i++) {
      let depr = s.histCit[i] || 0;
      for (let j = Math.max(0, i - 5); j <= Math.min(i, last); j++) depr += dep[j] / 6 / Math.pow(1 + INFLATION, i - j);
      restPv += (CIT * (1 - SPT) * depr + SPT * (s.histSpt[i] || 0)) * Math.pow(1 + a.discount, -(i + 0.5)) * lagF;
    }
    npv += restPv; taxPv -= restPv;
    const decom = s.decomTotal ?? (s.decomPerBoe ?? a.decomPerBoe) * s.recBoe;
    const decomYear = last + 2;
    const decomDf = Math.pow(1 + a.discount, -(decomYear + 0.5));
    const decomPv = decom * decomDf - decom * MARGINAL * decomDf * lagF;
    npv -= decomPv; taxPv -= decom * MARGINAL * decomDf * lagF;
    // Shown in the decommissioning year as tax saved (pvCash of the row gives back the same present value)
    const rest = restPv / (decomDf * lagF);
    if (record && (decom > 0 || rest > 0)) years.push({ year: a.startYear + decomYear, q: 0, rev: 0, opex: 0, capex: 0, decom, tax: -decom * MARGINAL - rest, fcf: -decom * (1 - MARGINAL) + rest, df: decomDf, pv: -decomPv + restPv });
    return { cum, npv, taxPv, endYear: last >= 0 ? a.startYear + last : null, years, price };
  }

  /**
   * Values one field (100 % gross). Returns USD millions (real).
   * ov: optional overrides { opexBoe, capexBoe, decline }
   */
  // Decline rate at which cumulative production (until the economic limit) equals `target` MMboe
  function fitDecline(field, a, s, target) {
    let lo = 0.002, hi = 0.7;
    if (simulate(field, a, s, lo, false).cum < target) return lo; // even the slowest decline cannot produce it all economically
    for (let k = 0; k < 50; k++) {
      const m = (lo + hi) / 2;
      if (simulate(field, a, s, m, false).cum > target) lo = m; else hi = m;
    }
    return (lo + hi) / 2;
  }

  // The field's own decline over the last five years: log-linear fit of annual production (needs ≥ 4 producing years)
  function observedDecline(field, lastFullYear) {
    const pts = [];
    for (let y = lastFullYear - 4; y <= lastFullYear; y++) {
      const p = field.prod.find((r) => r[0] === y);
      if (p && p[5] > 0) pts.push([y, Math.log(p[5])]);
    }
    if (pts.length < 4) return null;
    const n = pts.length, mx = pts.reduce((t, p) => t + p[0], 0) / n, my = pts.reduce((t, p) => t + p[1], 0) / n;
    let sxy = 0, sxx = 0;
    for (const [x, y] of pts) { sxy += (x - mx) * (y - my); sxx += (x - mx) ** 2; }
    return 1 - Math.exp(sxy / sxx);
  }

  /**
   * Values one field (100 % gross). Returns USD millions (real).
   * ov: optional overrides { opexBoe, capexBoe, decline, plateauYears, decomPerBoe }
   *
   * Decline (fields in ordinary decline, no user override) – calibrated on Sodir history (backtests from 2010 and 2015):
   *   d = clamp(observed 5-year decline, dLow, dHigh), where
   *   dHigh = decline that produces exactly Sodir's remaining reserves (never decline faster than that), and
   *   dLow  = decline that produces reserves × reserveGrowth (cap on implied reserve growth, default 1.6).
   *   Without a usable history the target is reserves × (1 + (reserveGrowth − 1) / 2), i.e. ×1.3 by default.
   * Plateau, ramp-up and new fields use reserves × (1 + (reserveGrowth − 1) / 2).
   * reserveGrowth = 1 reproduces the pure "fit to Sodir reserves" method.
   */
  function valueField(field, assumptions = {}, lastFullYear, ov = {}) {
    const a = { ...DEFAULTS, ...assumptions };
    const cap = Math.max(1, a.reserveGrowth ?? 1);
    const mid = 1 + (cap - 1) / 2;
    const s = setup(field, a, lastFullYear, ov, mid);
    const price = realisedPrice(field, a);
    const base = { field: field.slug, kind: s.kind, price, mix: mix(field), remBoe: s.remSodir, q0: s.q0, opexBoe: s.opexBoe, capexBoe: s.capexBoe, capexBasis: s.capexBasis, invExp: field.invExp || null,
      fixedOpex: s.fixedOpex, varOpex: s.varOpex, opexBasis: s.opexBasis, decomTotal: s.decomTotal ?? (s.decomPerBoe ?? a.decomPerBoe) * s.recBoe, decomBasis: s.decomBasis,
      plateauYears: s.plateauYears, plateauRate: s.plateau, plateauSource: s.plateauSource,
      plateauEnd: s.plateauYears ? a.startYear + s.startIndex + s.plateauYears - 1 : null };
    if (s.kind === 'none') return { ...base, npv: 0, taxPv: 0, grossValue: 0, decline: 0, endYear: null, cum: 0, years: [], impliedGrowth: 0 };
    let d = ov.decline, declineBasis = ov.decline != null ? 'user' : null, obs = null, dLow = null, dHigh = null;
    if (d == null) {
      if (s.kind === 'decline') {
        dHigh = fitDecline(field, a, s, s.remSodir);
        dLow = cap > 1 ? fitDecline(field, a, s, s.remSodir * cap) : dHigh;
        obs = observedDecline(field, lastFullYear);
        const target = obs != null ? obs : fitDecline(field, a, s, s.remSodir * mid);
        d = Math.min(dHigh, Math.max(dLow, target));
        declineBasis = cap <= 1 ? 'reserves' : obs == null ? 'growth' : obs > dHigh ? 'capHigh' : obs < dLow ? 'capLow' : 'observed';
      } else {
        d = fitDecline(field, a, s, s.remBoe);
        declineBasis = cap > 1 ? 'growth' : 'reserves';
      }
    }
    // Host field: tariff income from its tie-backs (given by valueAll, or valued here from ov.tiebacks). Added after the
    // decline is set, so it only adds income (and can keep the host running longer), without changing the decline fit.
    s.tariff = ov.tariffIncome || (ov.tiebacks && ov.tiebacks.length ? tariffFromYears(ov.tiebacks.map((tb) => valueField(tb, assumptions, lastFullYear).years), a) : null);
    const r = simulate(field, a, s, d, true);
    const tariffPv = r.years.reduce((t, y) => t + (y.tariff || 0) * y.df, 0);
    return { ...base, tariffPv, npv: r.npv, taxPv: r.taxPv, grossValue: s.remSodir * price, decline: d, endYear: r.endYear, cum: r.cum, years: r.years,
      declineBasis, observedDecline: obs, dLow, dHigh, reserveGrowth: cap, impliedGrowth: s.remSodir > 0 ? r.cum / s.remSodir : 0 };
  }

  function valueAll(fields, assumptions, lastFullYear, overrides = {}) {
    const out = new Map();
    for (const f of fields) out.set(f.slug, valueField(f, assumptions, lastFullYear, overrides[f.slug] || {}));
    // Second pass: hosts get the processing tariffs their tie-backs pay (from the tie-backs' own forecasts)
    const a = { ...DEFAULTS, ...assumptions }, byHost = new Map();
    for (const f of fields) if (paysTariff(f, overrides[f.slug]) && out.has(TIEBACK_HOST[f.slug])) {
      const h = TIEBACK_HOST[f.slug]; if (!byHost.has(h)) byHost.set(h, []); byHost.get(h).push(out.get(f.slug).years);
    }
    for (const f of fields) if (byHost.has(f.slug)) out.set(f.slug, valueField(f, assumptions, lastFullYear, { ...(overrides[f.slug] || {}), tariffIncome: tariffFromYears(byHost.get(f.slug), a) }));
    return out;
  }

  /** Aggregates a company's share of all its fields. */
  function valueCompany(company, fields, valuations) {
    const rows = [];
    for (const f of fields) {
      const own = f.owners.find((o) => o[0] === company);
      if (!own) continue;
      const v = valuations.get(f.slug);
      const s = own[1] / 100;
      rows.push({ field: f, share: own[1], npv: v.npv * s, remBoe: v.remBoe * s, q0: v.q0 * s, operator: f.operator === company, v });
    }
    rows.sort((x, y) => y.npv - x.npv);
    const sum = (k) => rows.reduce((t, r) => t + r[k], 0);
    return { company, rows, npv: sum('npv'), remBoe: sum('remBoe'), q0: sum('q0'), operated: rows.filter((r) => r.operator).length };
  }

  /**
   * Whole-life ("original") value of a field: actual history (Sodir production and investments, historical prices,
   * exchange rates and US CPI) plus the model forecast. Everything in real USD of H.cpiBaseYear.
   * H = history.json: { prices: [[y, brent, gasEuropeUsdMmbtu]], usdnok: [[y, rate]], cpi: [[y, index]], cpiBaseYear }
   * Simplifications: historical opex from the same $/boe model as the forecast; tax as a 78 % cash-flow tax every year.
   */
  function valueHistory(field, H, assumptions = {}, lastFullYear, ov = {}) {
    const a = { ...DEFAULTS, ...assumptions };
    const price = new Map(H.prices.map(([y, b, g]) => [y, { b, g }]));
    const fx = new Map(H.usdnok), cpi = new Map(H.cpi);
    const cpiNow = cpi.get(H.cpiBaseYear);
    const realF = (y) => cpiNow / (cpi.get(y) || cpi.get(Math.min(...cpi.keys())));
    const prodY = new Map(field.prod.map((r) => [r[0], r]));
    const inv = investmentsWithGap(field, a, lastFullYear), invY = new Map(inv);
    const histYears = [...new Set([...prodY.keys(), ...invY.keys()])].filter((y) => y <= lastFullYear).sort((x, y) => x - y);
    const fut = valueField(field, a, lastFullYear, ov);
    if (!histYears.length && !fut.years.length) return null;
    const opexBoe = ov.opexBoe ?? OPEX_BY_TYPE[field.hc] ?? 10;
    const top = field.prod.map((r) => r[5] * BOE_PER_SM3).sort((x, y) => y - x).slice(0, 3);
    const peak = top.length ? top.reduce((s, x) => s + x, 0) / top.length : 0;
    const fo = ov.opexBoe == null ? facilityOpex(field) : null;
    const histOpex = (q) => (q <= 0 ? 0 : Math.min(HIST_OPEX_CAP, fo ? fo.fixed + fo.variable * q : 0.6 * opexBoe * peak + 0.4 * opexBoe * q));
    const ded = deductionSchedule(field, undefined, inv);
    const rows = [];
    for (const y of histYears) {
      const p = prodY.get(y), pr = price.get(y), rf = realF(y);
      const q = p ? p[5] * BOE_PER_SM3 : 0;
      const revNom = p && pr ? (p[1] + p[4]) * BOE_PER_SM3 * (pr.b - 1) + p[3] * BOE_PER_SM3 * 0.6 * pr.b + p[2] * BOE_PER_SM3 * pr.g * MMBTU_PER_BOE_GAS : 0;
      const rev = revNom * rf - (p ? p[2] * BOE_PER_SM3 * GAS_TARIFF : 0) // hub price minus the transport tariff, as in the forecast
        + (q > 0 ? tariffHist(ov.tiebacks, y) : 0); // processing tariffs received from tie-backs
      const capex = (invY.get(y) || 0) / (fx.get(y) || a.usdnok) * rf;
      const opex = histOpex(q);
      const pre = rev - opex - capex, tax = MARGINAL * (rev - opex) - taxSaving(ded, y) / (fx.get(y) || a.usdnok) * rf;
      rows.push({ year: y, hist: true, q, rev, opex, capex, pre, tax, post: pre - tax, brentReal: pr ? pr.b * rf : null });
    }
    for (const r of fut.years) {
      const pre = r.rev - r.opex - r.capex - (r.decom || 0);
      rows.push({ year: r.year, hist: false, q: r.q, rev: r.rev, opex: r.opex, capex: r.capex + (r.decom || 0), pre, tax: r.tax, post: r.fcf });
    }
    rows.sort((x, y) => x.year - y.year);
    const y0 = rows[0].year;
    const sum = (k, f = () => true) => rows.filter(f).reduce((s, r) => s + r[k], 0);
    const npvAt = (k, rate) => rows.reduce((s, r) => s + (k === 'post' ? pvCash(r.post, r.tax, r.year - y0 + 0.5, rate) : r[k] * Math.pow(1 + rate, -(r.year - y0 + 0.5))), 0);
    // real pre-tax IRR (only defined if cash flows change sign)
    let irr = null;
    if (rows.some((r) => r.pre < 0) && rows.some((r) => r.pre > 0)) {
      // search non-negative rates only: at negative rates the end-of-life decommissioning outflow dominates
      let lo = 0, hi = 3;
      const f = (x) => rows.reduce((s, r) => s + r.pre * Math.pow(1 + x, -(r.year - y0 + 0.5)), 0);
      if (f(lo) <= 0) irr = -1; // lifetime value not positive: IRR below zero
      else if (f(hi) >= 0) irr = hi; // above the search range (shown as "> 300 %")
      else { for (let k = 0; k < 80; k++) { const m = (lo + hi) / 2; if (f(m) > 0) lo = m; else hi = m; } irr = (lo + hi) / 2; }
    }
    const firstProd = (field.prod.find((r) => r[5] > 0) || [])[0] || (fut.years.find((r) => r.q > 0) || {}).year || null;
    return {
      field: field.slug, startYear: y0, firstProd, endYear: fut.endYear || (histYears.length ? histYears[histYears.length - 1] : null), baseYear: H.cpiBaseYear,
      prodTotal: sum('q'), prodHist: sum('q', (r) => r.hist),
      rev: sum('rev'), opex: sum('opex'), capex: sum('capex'), capexHist: sum('capex', (r) => r.hist),
      pre: sum('pre'), preHist: sum('pre', (r) => r.hist), tax: sum('tax'), post: sum('post'),
      npvPre: npvAt('pre', a.discount), npvPost: npvAt('post', a.discount), irr, rows,
    };
  }

  /**
   * Cash flow of a field (100 % gross) from the year a stake changed hands: actual years (Sodir production and investments,
   * historical prices, fixed opex anchored to the production rate the year before the deal) + the model forecast.
   * Real USD of H.cpiBaseYear. opts.flat = { b, g } (real Brent $/bbl, real gas $/MMBtu) prices the actual years at a
   * flat deck instead of the prices that actually occurred (used for "value with the price outlook at the time").
   */
  function stakeCashflow(field, H, assumptions = {}, lastFullYear, ov = {}, fromYear, opts = {}) {
    const a = { ...DEFAULTS, ...assumptions };
    const price = new Map(H.prices.map(([y, b, g]) => [y, { b, g }]));
    const fx = new Map(H.usdnok), cpi = new Map(H.cpi);
    const cpiNow = cpi.get(H.cpiBaseYear);
    const opexBoe = ov.opexBoe ?? OPEX_BY_TYPE[field.hc] ?? 10;
    const fo = ov.opexBoe == null ? facilityOpex(field) : null;
    const inv = investmentsWithGap(field, a, lastFullYear);
    const prodY = new Map(field.prod.map((r) => [r[0], r])), invY = new Map(inv);
    const pRef = prodY.get(fromYear - 1) || prodY.get(fromYear);
    const qRef = pRef ? pRef[5] * BOE_PER_SM3 : 0;
    // Tax: 78 % of the operating margin minus the deductions from investments (all years); taxInh = the part of the saving
    // that comes from investments made before the deal year – the deductions the buyer takes over.
    const ded = deductionSchedule(field, undefined, inv), dedInh = deductionSchedule(field, (y) => y < fromYear, inv);
    const rows = [];
    for (let y = fromYear; y <= lastFullYear; y++) {
      const p = prodY.get(y), rf = cpiNow / (cpi.get(y) || cpiNow);
      const pr = opts.flat ? { b: opts.flat.b, g: opts.flat.g, real: true } : price.get(y);
      const q = p ? p[5] * BOE_PER_SM3 : 0;
      const revNom = p && pr ? (p[1] + p[4]) * BOE_PER_SM3 * (pr.b - 1) + p[3] * BOE_PER_SM3 * 0.6 * pr.b + p[2] * BOE_PER_SM3 * pr.g * MMBTU_PER_BOE_GAS : 0;
      const rev = (pr && pr.real ? revNom : revNom * rf) - (p && pr ? p[2] * BOE_PER_SM3 * GAS_TARIFF : 0) + (q > 0 ? tariffHist(ov.tiebacks, y) : 0);
      const capex = (invY.get(y) || 0) / (fx.get(y) || a.usdnok) * rf;
      const opex = q <= 0 ? 0 : Math.min(HIST_OPEX_CAP, fo ? fo.fixed + fo.variable * q : opexBoe * (0.6 * Math.max(qRef, q) + 0.4 * q));
      const conv = rf / (fx.get(y) || a.usdnok);
      const pre = rev - opex - capex, tax = MARGINAL * (rev - opex) - taxSaving(ded, y) * conv;
      rows.push({ year: y, hist: true, q, rev, opex, capex, tax, fcf: pre - tax, taxInh: taxSaving(dedInh, y) * conv });
    }
    const fut = valueField(field, a, lastFullYear, ov);
    const inhAt = (t) => taxSaving(dedInh, t) / a.usdnok / Math.pow(1 + INFLATION, t - a.startYear);
    for (const r of fut.years) {
      if (r.year < fromYear) continue;
      let taxInh = inhAt(r.year);
      // The row after the last production year (decommissioning) also carries the inherited deductions that fall after
      // the field has stopped (valueField counts them there, at the same present value)
      const end = fut.endYear ?? a.startYear - 1;
      if (r.q <= 0 && r.year > end) {
        taxInh = 0;
        for (let t = end + 1; t <= end + 45; t++) if (dedInh.has(t)) taxInh += inhAt(t) * Math.pow(1 + a.discount, r.year - t);
      }
      rows.push({ year: r.year, hist: false, q: r.q, rev: r.rev, opex: r.opex, capex: r.capex + (r.decom || 0), tax: r.tax, fcf: r.fcf, taxInh });
    }
    return rows;
  }

  function companies(fields) {
    const m = new Map();
    for (const f of fields) for (const [c] of f.owners) m.set(c, (m.get(c) || 0) + 1);
    return [...m.entries()].map(([name, n]) => ({ name, fields: n })).sort((a, b) => a.name.localeCompare(b.name, 'nb'));
  }

  // ----- Discoveries without a PDO (the "Nye funn" page) -----
  // A discovery is valued as a field that has not started yet, with the existing model:
  //   volumes = Sodir's resource estimate (no reserve growth on top: the estimate is already a central one);
  //   investment = the estimated development cost (build-discoveries.js), 80 % before start-up, the rest as wells and
  //   upkeep per barrel – the same split the model uses for Sodir's expected investments in approved fields;
  //   facilities for opex and removal: a tie-back gets seabed templates and subsea wells and pays the host a
  //   processing tariff; a standalone development also gets a production ship (FPSO);
  //   first production: DISCOVERY_LEAD years ahead – time to a PDO (shorter the further Sodir's status has come)
  //   plus about 3 years to build a tie-back and 5 for a standalone development (recent projects on the shelf).
  const DISCOVERY_LEAD = {
    'Production in clarification phase': 1, 'Production likely but unclarified': 2, 'Production not evaluated': 3,
  };
  // Production profile by size, as on the shelf: small tie-backs produce a large share of their volume early and fall
  // from the first year; larger developments hold a plateau – about 4 years for a Wisting-size field.
  //   [upper size in million boe, plateau years, plateau rate as share of the volume per year]
  const DISCOVERY_PROFILE = [[20, 0, 0.25], [50, 1, 0.2], [100, 2, 0.16], [250, 3, 0.13], [600, 4, 0.11], [Infinity, 5, 0.1]];
  const discoveryProfile = (mmboe) => { const p = DISCOVERY_PROFILE.find((x) => mmboe < x[0]); return { years: p[1], share: p[2] }; };
  function discoveryAsField(d, a) {
    const mmboe = d.mmboe || 0;
    const wells = Math.max(2, Math.round(mmboe / 8));
    const tie = d.concept === 'tieback';
    return {
      slug: 'funn-' + d.id, name: d.name, status: 'Approved for production', hc: d.hc || 'OIL', operator: d.operator, owners: [],
      rem: d.rec, rec: d.rec, prod: [], inv: [],
      invExp: d.capex ? { mnok: d.capex.usdM * a.usdnok, year: a.startYear } : null,
      fac: { own: { gbs: 0, steelLarge: 0, steelSmall: 0, floater: tie ? 0 : 1, onshore: 0, template: Math.max(1, Math.ceil(wells / 4)) }, wells: { platform: 0, subsea: wells }, tieback: tie, host: tie && d.host ? d.host.name : null },
    };
  }
  // ov (user overrides on the discovery page): { devCostUsdM, plateauYears, decline }
  function valueDiscovery(d, assumptions = {}, lastFullYear, ov = {}) {
    if (!d || !(d.mmboe > 0) || !d.rec || !d.concept) return null;
    const a = { ...DEFAULTS, ...assumptions, reserveGrowth: 1 };
    // A sanctioned development (d.firstYear, from data/discovery-overrides.json) starts in its announced first full
    // production year, with the investment spread over the years from now until then; otherwise PDO lead + build time.
    const build = d.concept === 'tieback' ? 3 : 5;
    const lead = d.firstYear ? Math.max(1, d.firstYear - a.startYear) : (DISCOVERY_LEAD[d.status] ?? 2) + build;
    const prof = discoveryProfile(d.mmboe);
    const dd = ov.devCostUsdM != null && d.capex ? { ...d, capex: { ...d.capex, usdM: ov.devCostUsdM } } : d;
    const v = valueField(discoveryAsField(dd, a), a, lastFullYear, {
      startIndex: lead, devYears: d.firstYear ? Math.min(build, lead) : build, newPlateauYears: prof.years, plateauShare: prof.share,
      ...(ov.plateauYears != null ? { plateauYears: ov.plateauYears } : {}), ...(ov.decline != null ? { decline: ov.decline } : {}),
    });
    return { ...v, firstYear: a.startYear + lead, profile: prof, devCostUsdM: dd.capex ? dd.capex.usdM : null };
  }

  // ---------- Danish Underground Consortium (DUC): BlueNord's 36.8 %, under Danish tax rules ----------
  // duc: public/data/duc.json. a: the usual assumptions (Brent, gas path, EURUSD, discount). opts:
  //   ext      – licence extended to 2050 (production continues on the same declines; the final ABEX moves to 2050+)
  //   cpi2017f – CPI factor 2017 → real base year (the surtax thresholds are in 2017 dollars)
  //   from     – first year counted in the NPV (closing), discounted to the start of that year
  // Production: each hub from its 2026 rate (a plateau where given) on a constant decline, solved so the hub produces
  // its 2P reserves by licence expiry; the approved projects from their start year on their own decline, likewise.
  // Danish tax (64 % marginal): 25 % corporate tax (CT) on revenue less opex, ABEX and 15 % declining-balance
  // depreciation; 52 % hydrocarbon tax (HCT) on the same income less the CT, 15 % depreciation and a 30 % uplift (5 % a
  // year for six years); the 2022–35 surtax (5 %/10 % of EBIT when Brent averages 75/85 USD in 2017 money, capped,
  // deductible for HCT). Losses carry forward; any left when the field closes are refunded (late-life protection).
  function ducProfile(duc, endYear) {
    const end = endYear || duc.licenceEnd; const y0 = 2026;
    const yrs = []; for (let y = y0; y < Math.ceil(end); y++) yrs.push(y);
    const frac = (y) => Math.max(0, Math.min(1, end - y)); // the last licence year counts in part (expiry 8 July 2042)
    const solve = (f) => { let lo = -0.5, hi = 0.95; for (let k = 0; k < 60; k++) { const m = (lo + hi) / 2; if (f(m) > 0) lo = m; else hi = m; } return (lo + hi) / 2; };
    const hubs = duc.hubs.map((h) => {
      const plat = new Map((h.plateau || []).map(([y, q]) => [y, q]));
      const lastPlat = Math.max(y0, ...plat.keys());
      // decline d such that the cumulative to licence expiry equals 2P (cum(d) falls as d rises)
      const cumAt = (d, upto) => { let s = 0, q = plat.get(lastPlat) ?? h.q2026; for (let y = y0; y < Math.ceil(upto); y++) { let r; if (y === y0) r = h.q2026; else if (plat.has(y)) r = plat.get(y); else { q *= 1 - d; r = q; } s += r * 0.365 * Math.max(0, Math.min(1, upto - y)); } return s; };
      const d = solve((x) => cumAt(x, duc.licenceEnd) - h.rem2p);
      const rate = new Map(); let q = plat.get(lastPlat) ?? h.q2026;
      for (const y of yrs) { let r; if (y === y0) r = h.q2026; else if (plat.has(y)) r = plat.get(y); else { q *= 1 - d; r = q; } rate.set(y, r * frac(y)); }
      return { ...h, decline: d, rate };
    });
    const projects = duc.projects.map((p) => {
      const n = (end0) => { let s = 0; for (let y = p.start; y < Math.ceil(end0); y++) s += Math.pow(1 - p.decline, y - p.start) * Math.max(0, Math.min(1, end0 - y)); return s; };
      const first = p.rem2p / n(duc.licenceEnd) / 0.365; // kboe/d in the first year
      const rate = new Map(yrs.map((y) => [y, y < p.start ? 0 : first * Math.pow(1 - p.decline, y - p.start) * frac(y) * (p.risk ?? 1)])); // contingent projects risked
      return { ...p, first, rate };
    });
    return { years: yrs, hubs, projects };
  }
  const ducQ = (P, y) => [...P.hubs, ...P.projects].reduce((s, h) => s + (h.rate.get(y) || 0) * 0.365, 0);
  function valueDuc(duc, assumptions = {}, opts = {}) {
    const a = { ...DEFAULTS, ...assumptions };
    const ext = !!opts.ext; const end = ext ? duc.extensionEnd : duc.licenceEnd;
    const P = ducProfile(duc, end);
    const c = duc.costs, T = duc.tax, cpiF = opts.cpi2017f || 1.355;
    const lastProd = Math.ceil(end) - 1;
    // ABEX in real money: the operator's nominal estimate (2 % inflation from 2025) spread evenly over each period; with
    // an extension the final decommissioning (2042+) moves eight years later.
    const abex = new Map();
    for (const [y1, y2, v] of c.abexNominal) {
      const shift = ext && y1 >= 2040 ? 8 : 0;
      for (let y = y1; y <= y2; y++) abex.set(y + shift, (abex.get(y + shift) || 0) + v / (y2 - y1 + 1) / Math.pow(1 + c.abexInflation, y - 2026));
    }
    const lastYear = Math.max(lastProd, ...abex.keys());
    let poolCT = T.openingPoolUsdM || 0, poolHCT = T.openingPoolUsdM || 0, lossCT = 0, lossHCT = T.hctLossValue2025 / T.hct, claw = 0;
    const upl = []; const rows = []; let q27c = null;
    for (let y = 2026; y <= lastYear + 1; y++) {
      let qL = 0, qG = 0;
      const byHub = {};
      for (const h of P.hubs) { const r = (h.rate.get(y) || 0) * 0.365; qL += r * h.liquidsShare; qG += r * (1 - h.liquidsShare); byHub[h.id] = r; }
      for (const p of P.projects) { const r = (p.rate.get(y) || 0) * 0.365; qL += r * p.liquidsShare; qG += r * (1 - p.liquidsShare); byHub[p.id] = r; }
      const q = qL + qG;
      // opts.path(y) → { brent, gasEur } overrides the assumptions year by year (e.g. the forward curve)
      const pp = opts.path ? opts.path(y) : null;
      const brentY = pp ? pp.brent : a.brent;
      const oil = brentY + duc.oilDiffUsd;
      const gas = (pp ? pp.gasEur : gasEurAt(a, y)) * duc.mwhPerBoeGas * a.eurusd;
      const rev = qL * oil + qG * gas;
      const producing = y <= lastProd;
      // Field opex (USD 330 m in 2027, after Tyra's ramp-up): 55 % fixed, falling 3 % a year in real terms, 45 % following
      // production, as hubs are slimmed down late in life; plus tariffs and transport per boe.
      const q27 = q27c ?? (q27c = ducQ(P, 2027));
      // (the fixed part counts only for the part of the last licence year still producing; the variable part follows q)
      const fixed = producing ? c.opexFixed2027 * ((1 - c.opexVarShare) * Math.pow(1 - c.opexRealDecline, Math.max(0, y - 2027)) * Math.min(1, end - y) + c.opexVarShare * q / q27) * (y === 2026 ? 1.06 : 1) : 0;
      const opex = fixed + q * c.tariffPerBoe;
      const capex = producing ? (c.capex[y] ?? (ext && y > 2040 && y < lastProd ? 20 : 0)) + duc.projects.filter((p) => p.capexUsdM && (y === p.start - 1 || y === p.start - 2)).reduce((t, p) => t + p.capexUsdM / 2 * (p.risk ?? 1), 0) : 0;
      const ab = abex.get(y) || 0;
      // Corporate tax
      poolCT += capex; const depCT = poolCT * T.ctDecl; poolCT -= depCT;
      const ebit = rev - opex - ab - depCT;
      let baseCT = ebit - lossCT; lossCT = baseCT < 0 ? -baseCT : 0; baseCT = Math.max(0, baseCT);
      const ct = baseCT * T.ct;
      // Price-linked surtax 2022–35 (thresholds in 2017 dollars)
      let sur = 0;
      if (y >= T.clawback.from && y <= T.clawback.to && ebit > 0 && claw < T.clawback.capUsdM) {
        const rate = brentY >= T.clawback.highBrent2017 * cpiF ? T.clawback.high : brentY >= T.clawback.lowBrent2017 * cpiF ? T.clawback.low : 0;
        sur = Math.min(rate * ebit, T.clawback.capUsdM - claw); claw += sur;
      }
      // Hydrocarbon tax
      poolHCT += capex; const depHCT = poolHCT * T.hctDecl; poolHCT -= depHCT;
      upl.push([y, capex]);
      const uplift = upl.filter(([yy]) => y - yy < T.upliftYears).reduce((s, [, v]) => s + v * T.uplift, 0);
      let baseHCT = rev - opex - ab - ct - sur - depHCT - uplift - lossHCT; lossHCT = baseHCT < 0 ? -baseHCT : 0; baseHCT = Math.max(0, baseHCT);
      const hct = baseHCT * T.hct;
      let tax = ct + hct + sur;
      // Field closed: losses still unused are refunded (late-life protection: loss refund/carry-back mechanisms)
      let refund = 0;
      if (y === lastYear + 1) { refund = lossCT * T.ct + lossHCT * T.hct * (1 - T.ct); tax -= refund; lossCT = 0; lossHCT = 0; }
      const fcf = rev - opex - capex - ab - tax;
      rows.push({ year: y, q, qL, qG, byHub, oil, gas, rev, opex, capex, abex: ab, ct, hct, sur, refund, tax, fcf, producing });
    }
    const from = opts.from || 2027; const r = a.discount;
    const pv = (row) => pvCash(row.fcf, row.tax, row.year - from + 0.5, r); // fcf is after tax; the tax is paid half a year later
    const live = rows.filter((x) => x.year >= from);
    const npv = live.reduce((s, x) => s + pv(x), 0);
    const sum = (k) => live.reduce((s, x) => s + x[k], 0);
    return { rows, profile: P, npv, from, lastProd, rem: live.reduce((s, x) => s + x.q, 0),
      totals: { rev: sum('rev'), opex: sum('opex'), capex: sum('capex'), abex: sum('abex'), tax: sum('tax'), fcf: sum('fcf') },
      pvTax: live.reduce((s, x) => s + x.tax * Math.pow(1 + r, -(x.year - from + 0.5 + TAX_LAG)), 0),
      pvPreTax: live.reduce((s, x) => s + (x.fcf + x.tax) * Math.pow(1 + r, -(x.year - from + 0.5)), 0) };
  }

  return { DEFAULTS, MARGINAL, gasEurAt, valueDiscovery, valueDuc, ducProfile, DISCOVERY_LEAD, DISCOVERY_PROFILE, discoveryProfile, TAX_LAG, pvCash, GAS_TARIFF, OPEX_BY_TYPE, BOE_PER_SM3, MWH_PER_BOE_GAS, valueField, valueAll, valueCompany, valueHistory, stakeCashflow, facilityOpex, OPEX_OPERATOR, HUB_OPEX_MAX, OPEX_CAP_NOK, tiebacksOf, TIEBACK_HOST, facilityDecom, OPEX_FAC, DECOM_FAC, MMBTU_PER_BOE_GAS, companies, realisedPrice, prices, mix, investmentDeductions, deductionSchedule, taxSaving, UPLIFT, investmentsWithGap };
});
