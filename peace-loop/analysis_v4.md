# Peace Scenario – oil and gas prices 2027–2031 (v4)

*Feltverdi Futures page · 10 December 2026*

**How to reproduce:** `node peace-loop/model.js` writes `model_out.json`; `node peace-loop/build_json.js` writes `public/data/futures.json → peace`. The shelf values come from the site's own engine (`public/js/valuation.js`, `pricePath`), run inside the model.

## Summary (one page)

**Question.** What happens to Brent and European gas (TTF) prices in 2027–2031 if there is a ceasefire and peace in Ukraine and the Middle East by the end of 2027? All prices are annual averages in real 2025 money.

**Answer.** Peace takes about **$3.4/bbl (−5 %) off Brent** and **€2.4/MWh (−7 %) off TTF** against today's market path (2028–31 average). Against a no-deal status quo, the effect is larger: **−$5.2 and −€3.3**. Most of the war premium has already left the 2028+ curve. What peace adds is *barrels* (Iran, Russia) and *molecules* (Russian LNG, shorter voyages, lower Ukrainian import need), partly offset by OPEC+ cuts and lower shale output.

| Average 2028–31 | Market path | Status quo | **Peace** | Peace vs market | Robust range vs market¹ |
|---|---|---|---|---|---|
| Brent ($/bbl, real 2025) | 68.4 | 70.2 | **65** | −3.4 | −4.3 to −2.8 |
| TTF (€/MWh, real 2025) | 33.5 | 34.4 | **31.1** | −2.4 | −3.2 to −1.9 |
| NCS shelf value (NOK bn, post-tax NPV 8 %) | 1,462 | 1,475 | **1,403** | −4.0 % | −4.3 % (low gas path) to −4.7 % (permanent effect) |
| P10–P90 Brent 2029, given peace | | | 42–93 | | historical σ × 0.75 |
| P10–P90 TTF 2029, given peace | | | 13–59 | | |

¹ Lowest to highest change across a 3×3 probability grid (full peace 15/25/35 %, escalation 5/10/20 %), a ±$3/±€5 shift of the market path, and a low-gas market path (section 8b).

**Year by year (peace path, real 2025):**

| | 2027 | 2028 | 2029 | 2030 | 2031 |
|---|---|---|---|---|---|
| Brent, market | 78.5 | 69.5 | 68.5 | 68 | 67.5 |
| **Brent, peace** | 76 | 65 | 65 | 65.1 | 64.8 |
| TTF, market | 65 | 45 | 35 | 29 | 25 |
| **TTF, peace** | 61.6 | 42.1 | 32.2 | 27 | 23.2 |

**Three things that matter most:** (1) how fast Iran's exports return (±0.5 mb/d moves 2028–31 Brent by ±$1.4); (2) how much of the new oil OPEC+ withholds (30 % vs 70 % moves Brent from $63.8 to $67.2); (3) whether Russian pipeline gas partly returns to the EU (TTF €2–3 lower from 2029, not in the central case because EU law bans it).

---

**What changed since v3 (review_v3, score 7):**
1. **Market path status stated, and robustness shown (R1).** The market path M is described as what it is: a blend of agency forecasts and a futures curve that carries a risk premium. It is not a risk-neutral or physical-measure expectation. Section 8b shows the result across a 3×3 probability grid, with M shifted by ±$3/±€5, and with a low-gas M. The status-quo-minus-market gap is now an explicit output of each grid cell.
2. **Branch building blocks published (R2).** The year-by-year drivers for "Middle East only" and "Ukraine only" (volumes, OPEC+ and shale offsets, overhang, premium and price deltas against the status quo) are in section 8b and on the page.
3. **Gas anchor range carried into value (R3).** The low-gas path (Cal-28 ≈ €27, from the older ECB/National Budget anchors, falling to €21 by 2031) is run through the whole tree and the valuation. It is not possible to obtain ICE Endex settlement data without a subscription, so the two-way range is the substitute the reviewer offered.
4. **Oil coefficient cross-checked (R4).** The implied price drop per mb/d of expected surplus on the 2026 forward curve is about 6.3 % of price, close to the 6 % used. Shale now has a second calibration episode (2020, 0.045 mb/d per $), shown as a tornado row.
5. **NCS section auditable (R5).** Year-by-year revenue, tax and PV deltas; the tax rules; the gas pass-through; the "halving" fixed so that each path's gap to the market halves each year and is zero in 2035; the 2026 TTF reconciled to €55 from World Bank January–October data plus November–December at about €72; and a post-2035 variant where peace keeps prices $3/€1 lower for good.
6. **Sources dated (R6).** Every source now carries a retrieval date on the page and in section 13.
7. **Timing inside 2027 (R7).** Peace in H1 2027 is modelled as a separate case (2027 Brent $72.6 instead of $76).
8. **Analogues used quantitatively (R8).** The judgement register now gives each hand-set parameter a range taken from a named episode (2016 Iran ramp, 2017 and 2020 OPEC+ cuts, 2014–16 and 2020 shale, 2017–18 stock draw).
9. **One-page summary** added above.

**What is still not done (stated openly):** the market path is not rebuilt from official ICE/CME settlement files (these are behind paywalls); a crisis-regime correlation variant for the bands is not modelled; the probabilities remain Feltverdi's judgement, now with their effect shown.

---

## 1. Question and conventions

**The question:** what happens to Brent and TTF in 2027–2031 if the war in Ukraine **and** the Middle East conflicts (the 2026 US–Iran war and the attacks on shipping) end in ceasefire and peace **by end-2027**?

**Conventions**
- **Prices:** calendar-year averages, real 2025 money. Brent is in USD/bbl, TTF in EUR/MWh. The Dec-27 Brent contract ($77 nominal) is a point price, not an annual average.
- **Deflators (2025 = 1):**

  | | 2026 | 2027 | 2028 | 2029 | 2030 | 2031 |
  |---|---|---|---|---|---|---|
  | US CPI | 1.030 | 1.057 | 1.081 | 1.105 | 1.128 | 1.151 |
  | Euro-area HICP | 1.026 | 1.048 | 1.069 | 1.090 | 1.112 | 1.134 |
- **FX and units:** EUR/USD 1.15, 1.75 MWh/boe and USD/NOK 10.0, the same as the valuation engine.
- **Three paths:**
  - **Market path (M):** what the curve and the forecasts imply today. It is a probability-weighted expectation.
  - **Status quo (SQ):** no settlement, conflicts contained.
  - **Peace (P):** full settlement in both regions by end-2027.
- **References:** every delta states its reference ("vs market" or "vs status quo").

## 2. Market path (M): anchors

**Brent (USD/bbl)**

| Anchor | Year | Nominal | Real 2025 | Weight |
|---|---|---|---|---|
| EIA STEO Nov 2026 | 2027 | 86 | 81.4 | 1 |
| World Bank CMO Oct 2026 | 2027 | 79 | 74.7 | 1 |
| Brent curve Cal-27, 30 Nov 2026 (Jan 94.9, Feb 90.5, Dec ≈ 77; straight line Feb→Dec; mean of 12 months) | 2027 | 84.7 | 80.1 | 1 |
| Brent curve Cal-28 ≈ 76 (late-Nov WTI strip 71–72 for late 2028 + Brent–WTI ≈ $4; Commodity Board, secondary) | 2028 | ≈ 76 | 70.3 | 2 |
| ECB futures (19 Aug 2026), pre-October | 2028 | 73.6 | 68.1 | 1 |
| Brent curve 2029 / 2030 / 2031 (Aug–Nov notes: $72–75 beyond 2028) | 2029–31 | 73 / 72.5 / 72.5 | 66.1 / 64.3 / 63.0 | ½ |
| IEA WEO 2026 STEPS ($68 → $75 in 2035) – a *policy scenario*, not a forecast | 2029–31 | – | 70.8 / 71.5 / 72.2 | ½ |

- **2027–28:** weighted mean, rounded to 0.5.
- **2029–31:** an equal blend of the long-dated curve and STEPS. Long-dated futures are thin and carry a risk premium, and STEPS is a policy scenario, so neither gets full weight.

**TTF (EUR/MWh)**

| Anchor | Year | Nominal | Real 2025 |
|---|---|---|---|
| TTF curve Cal-27 ≈ 68 (ICE Endex months: Jan-27 84.7 … Dec-27 59.5; snapshot Oct–Nov 2026, indicative) | 2027 | ≈ 68 | 64.9 |
| TTF Cal-28 ≈ Cal-27 × 0.70 (the Cal-28/Cal-27 ratio of the August curve: 30.3 / 43.3). *Not observed: judgement.* | 2028 | ≈ 47.6 | 44.5 |
| Older anchors, pre-October (reference only): ECB Aug 2028 €30.3; National Budget USD 9.2/MMBtu = €27.3 | 2028 | – | – |
| IEA WEO 2026 STEPS EU import price USD 5.7/MMBtu | 2035 | – | 16.9 |

- **2029–31: €35 / 29 / 25.** Qatar's trains 4 and 6 return from mid-2029, North Field East and South come on, and the US wave arrives, so prices fall fast towards the STEPS 2035 level of €17.
- **Why gas 2027 (€65) is below today's spot (€70–80):** the curve itself falls through 2027, from €84.7 in January to €59.5 in December.

**Market path, real 2025**

| | 2027 | 2028 | 2029 | 2030 | 2031 |
|---|---|---|---|---|---|
| Brent M | 78.5 | 69.5 | 68.5 | 68 | 67.5 |
| TTF M | 65 | 45 | 35 | 29 | 25 |

## 3. Five outcomes and the market path

| Outcome | Prob. | Brent 2027…2031 | TTF 2027…2031 |
|---|---|---|---|
| **Full peace by end-2027** | 25 % | **76 / 65 / 65 / 65.1 / 64.8** | **61.6 / 42.1 / 32.2 / 27 / 23.2** |
| Middle East only | 20 % | 76.3 / 66.1 / 66 / 66 / 65.7 | 62.4 / 43.5 / 34.4 / 29.3 / 25.2 |
| Ukraine only | 15 % | 77 / 70.1 / 69.1 / 68.5 / 68 | 63.3 / 44.1 / 34 / 27.6 / 23.8 |
| Status quo (no deal, contained) | 30 % | 77.3 / 70.8 / 70.3 / 70 / 69.5 | 64.1 / 45.5 / 36.2 / 30 / 25.9 |
| Renewed escalation (Hormuz closed again) | 10 % | 95.3 / 82.8 / 76.3 / 73 / 71.5 | 84.1 / 55.5 / 41.2 / 33 / 27.9 |
| **Weighted (check)** | 100 % | 78.5 / 69.5 / 68.5 / 68.1 / 67.5 | 65 / 45 / 35 / 29.1 / 25 |
| Market path | | 78.5 / 69.5 / 68.5 / 68 / 67.5 | 65 / 45 / 35 / 29 / 25 |

- **How the status quo is found:** SQ solves M = SQ + Σ pₛ·Δₛ(SQ) by fixed-point iteration. The OPEC+ and shale responses depend on the price, so Δ depends on SQ.
- **The check row:** the weighted path equals the market path to within rounding (0.1). The tree is therefore consistent with today's prices by construction.
- **Escalation deltas vs SQ:**
  - Brent +18 / +12 / +6 / +3 / +2.
  - TTF +20 / +10 / +5 / +3 / +2.
  - These follow Goldman's risk case (≈ $100 in 2027) and the October 2026 TTF spike above €100.
- **Probabilities:** Feltverdi judgement (range in section 11).

**Peace against the two references (2028–31 average)**

| | Brent | TTF |
|---|---|---|
| Peace vs market path | −5 % (65.0 vs 68.4) | −7 % (31.1 vs 33.5) |
| Peace vs status quo | −7.3 % (65.0 vs 70.2) | −9.6 % (31.1 vs 34.4) |

The market already prices some of the peace, which is why the effect is smaller against the market path.

## 4. Starting point (December 2026)

| Indicator | Level | Source |
|---|---|---|
| Brent 2026 | ≈ $97 nominal ($94 real); peak $126 on 30 Apr | EIA STEO Nov 2026 |
| Iran | exports ≈ 0.25 mb/d under US blockade (pre-war ≈ 1.6); output 2.48 mb/d, much of it to storage | Kpler; OPEC MOMR secondary sources (via press) |
| Russia | spare 0.6–0.7 mb/d; energy ceasefire since Oct 2026 | Rystad; Al Jazeera / Atlantic Council |
| Oil balance | 2027 surplus ≈ 3.8 mb/d if Gulf flows normalise; onshore stocks at decade lows | IEA OMR Nov 2026 |
| Hormuz | ≈ 80 % of pre-war flows (Oct) | Argus / Trading Economics (secondary) |
| EU storage | 61 % on 6 Dec (74 % a year earlier) | GIE AGSI via S&P Global |
| Qatar | trains 4 and 6 (12.8 Mt/y ≈ 17 bcm, 17 % of capacity) damaged; back from mid-2029 "at the earliest", "more like three years" | QatarEnergy / Minister Al Kaabi, 5 Dec 2026 (The National) |
| Arctic LNG 2 | already sells to China via Beihai at a 30–40 % discount; CERA 2027 forecast 7.24 Mt | S&P Global, Aug 2026 |
| EU ban | Reg. (EU) 2026/261: long-term pipeline contracts end 30 Sep 2027 (1 Nov 2027 at the latest) | EUR-Lex |

## 5. Oil: from barrels to price (full peace vs status quo)

**Method**
- **Price per barrel of imbalance:** each 1 mb/d of stock overhang lowers Brent by **6 % of the SQ price**.
  - That is about $4.2–4.6 per mb/d, from short-run supply and demand elasticities of about 0.1 each (Caldara, Cavallo & Iacoviello, JME 2019).
  - The demand *price* response is inside this coefficient. The "reconstruction" line holds only non-price demand.
- **Overhang:** S(t) = 0.5·S(t−1) + net(t). The 0.5 decay matches 2017–18, when the OECD surplus stocks built in 2014–16 took about two years to clear under the OPEC+ cuts.
- **OPEC+ response:** OPEC+ cuts a share of the gross new barrels that rises as the price falls.
  - The share is 30 % at ≥ $70 and 70 % at ≤ $58, linear in between. It reacts to last year's price, with a half-year lag in 2028.
  - Behaviour: OPEC+ cut 1.8 mb/d at ≈ $50 in 2017 and 9.7 mb/d at ≈ $20 in 2020. Saudi Arabia's fiscal break-even is well above $80.
- **Shale response:** X(t) = 0.8·X(t−1) + 0.025·gap(t−1), where gap is the peace price minus the SQ price.
  - Calibration: the 2014–16 fall (−$45) gave ≈ −1.1 mb/d.
  - The new-well break-even is $66 WTI (Dallas Fed, Q1 2026).

**Volumes (mb/d vs SQ)**

| | 2027 | 2028 | 2029 | 2030 | 2031 |
|---|---|---|---|---|---|
| Iran exports return (0.25 → 1.55 mb/d) | 0 | +1.00 | +1.25 | +1.30 | +1.30 |
| Russian sanctions eased | 0 | +0.30 | +0.50 | +0.50 | +0.50 |
| Gulf: rest of normalisation | +0.10 | +0.30 | +0.10 | 0 | 0 |
| Stock rebuilding (offset) | 0 | −0.30 | −0.20 | 0 | 0 |
| Reconstruction demand (offset) | 0 | −0.05 | −0.10 | −0.15 | −0.15 |
| OPEC+ cuts (computed) | −0.03 | −0.24 | −0.86 | −0.84 | −0.84 |
| Shale (computed) | 0 | −0.03 | −0.17 | −0.27 | −0.34 |
| **Net** | **0.07** | **0.98** | **0.51** | **0.54** | **0.47** |
| **Overhang S(t)** | **0.07** | **1.01** | **1.02** | **1.05** | **1.00** |

**Price bridge (USD/bbl)**

| | 2027 | 2028 | 2029 | 2030 | 2031 |
|---|---|---|---|---|---|
| Status quo | 77.3 | 70.8 | 70.3 | 70.0 | 69.5 |
| War premium (capped, see below) | −1.0 | −0.5 | 0 | 0 | 0 |
| Freight and insurance | 0 | −1.0 | −1.0 | −0.5 | −0.5 |
| Volume (−6 % × SQ × S) | −0.3 | −4.3 | −4.3 | −4.4 | −4.2 |
| **Sum** | **−1.3** | **−5.8** | **−5.3** | **−4.9** | **−4.7** |
| **Peace** | **76.0** | **65.0** | **65.0** | **65.1** | **64.8** |
| *Market path, for reference* | *78.5* | *69.5* | *68.5* | *68* | *67.5* |

### Premium check: how much war premium does the status quo contain?

The no-conflict reference is Goldman's "Hormuz open" case for 2027 ($75 nominal = $71 real) and IEA STEPS from 2028, which has no war premium.

| Year | SQ | No-conflict reference | SQ − reference | Premium removed |
|---|---|---|---|---|
| 2027 | 77.3 | 71.0 | +6.3 | 1.0 |
| 2028 | 70.8 | 70.1 | +0.7 | 0.5 |
| 2029 | 70.3 | 70.8 | −0.5 | 0 |
| 2030 | 70.0 | 71.5 | −1.5 | 0 |
| 2031 | 69.5 | 72.2 | −2.7 | 0 |

- **From 2028:** SQ sits at or below the no-conflict reference, even though Iran's barrels are still missing. There is therefore essentially **no** war premium left to remove. v2's −$4 was double counting.
- **2027:** only $1 of the $6.3 gap is removed. The settlement comes at year-end, and most of the gap is the blockaded barrels, not risk premium.

## 6. Gas: from volumes to price (full peace vs status quo)

**Method**
- **Price per bcm:** each bcm/yr of extra supply to the European balance lowers TTF by **0.6 % of the SQ price**. 10 bcm is ≈ 1.7 % of ≈ 600 bcm of LNG trade, giving ≈ 6 %, the same elasticity framework as oil.
- **One coefficient everywhere:** the market path is now taken from the curve, so there are no separate baseline top-ups priced at a different slope (the v2 inconsistency).
- **Oil link:** 0.125 × 0.3 × 3.412 / 1.15 = €0.111/MWh per $1/bbl. That is 30 % pass-through of the Asian oil-indexed slope of 12.5 %.

**Volumes (bcm/yr vs SQ)**

| | 2027 | 2028 | 2029 | 2030 | 2031 | Basis |
|---|---|---|---|---|---|---|
| Arctic LNG 2 without sanctions | 0 | +2 | +5 | +8 | +8 | ≈ 7 Mt already sold to China (CERA 2027: 7.24 Mt) is in the SQ. Two trains at full rate ≈ 13 Mt, so +6 Mt ≈ +8 bcm. Sold to Asia, it frees other cargoes for Europe. Russian gas stays banned in the EU. |
| Qatar: slightly faster repair | 0 | 0 | +2 | 0 | 0 | The repair to mid-2029 is in the SQ. Peace may give a few months' head start (contractors, insurance). |
| Shorter voyages | +1 | +2 | +1 | 0 | 0 | Open Red Sea and Hormuz raise effective fleet capacity. |
| Ukraine needs fewer imports | 0 | +1 | +3 | +3 | +3 | Russian strikes cut Ukrainian output, and Ukraine has imported ≈ 4–5 bcm/yr from the EU (Naftogaz, ENTSOG; secondary). Output recovers with peace. |
| EU storage refilled faster (offset) | 0 | −2 | 0 | 0 | 0 | From 61 % in Dec 2026. |
| **Net** | **1** | **3** | **11** | **11** | **11** | |

**Price bridge (EUR/MWh)**

| | 2027 | 2028 | 2029 | 2030 | 2031 |
|---|---|---|---|---|---|
| Status quo | 64.1 | 45.5 | 36.2 | 30.0 | 25.9 |
| Risk premium (winter, infrastructure attacks, Hormuz LNG) | −2.0 | −2.0 | −1.0 | −0.5 | −0.5 |
| Volume (−0.6 % × SQ × net) | −0.4 | −0.8 | −2.4 | −2.0 | −1.7 |
| Oil link (0.111 × ΔBrent) | −0.1 | −0.6 | −0.6 | −0.5 | −0.5 |
| **Sum** | **−2.5** | **−3.4** | **−4.0** | **−3.0** | **−2.7** |
| **Peace** | **61.6** | **42.1** | **32.2** | **27.0** | **23.2** |
| *Market path, for reference* | *65* | *45* | *35* | *29* | *25* |

**What drives gas in the market path, and what doesn't:** most of the fall from €65 (2027) to €25 (2031) is the LNG wave and Qatar's repair, which happen with or without peace. Peace adds €3–4.

## 7. Uncertainty

- **Data:** real annual averages from the World Bank Pink Sheet, in the site's `history.json`, deflated by US CPI.
- **σ of h-year log changes (h = 1…5):**

  | h (years) | 1 | 2 | 3 | 4 | 5 |
  |---|---|---|---|---|---|
  | Brent (1987–2025) | 0.26 | 0.38 | 0.41 | 0.44 | 0.49 |
  | European gas (2005–2025, the hub era) | 0.56 | 0.81 | 0.79 | 0.68 | 0.79 |

- **Within-outcome uncertainty:** history includes wars and crises, which are now explicit in the outcome tree, so 75 % of the historical σ is used within each outcome (judgement, range 60–100 %).
- **Correlation:** ρ(Brent, gas) = **0.75**, measured from annual log changes 2005–2025.
- **Simulation:** 20,000 runs. Each draws an outcome, then correlated log-normal noise.

| | 2027 | 2028 | 2029 | 2030 | 2031 |
|---|---|---|---|---|---|
| Brent P10 / P50 / P90, given peace | 58 / 75 / 96 | 43 / 63 / 91 | 42 / 62 / 93 | 40 / 62 / 95 | 38 / 61 / 98 |
| Brent P10 / P50 / P90, all outcomes | 59 / 77 / 101 | 45 / 66 / 98 | 44 / 65 / 98 | 42 / 64 / 99 | 39 / 63 / 102 |
| Brent mean, all outcomes | 78.7 | 69.7 | 68.7 | 68.2 | 67.8 |
| TTF P10 / P50 / P90, given peace | 33 / 57 / 98 | 16 / 35 / 78 | 13 / 27 / 59 | 12 / 24 / 46 | 9 / 20 / 42 |
| TTF P10 / P50 / P90, all outcomes | 34 / 59 / 104 | 17 / 37 / 83 | 14 / 29 / 64 | 13 / 26 / 50 | 10 / 21 / 45 |

- **Mean versus market path:** the all-outcomes mean is within ≈ 0.3 of the market path; the small gap is the log-normal convexity.
- **Using the bands:** each year's band is a marginal distribution. For path-dependent valuation, use the outcome paths in section 3, not P10 in every year.

**Named cases (conditional on peace) and where they sit**

| Case | Brent 2027…2031 | TTF 2027…2031 | 2028–31 avg | Percentile (Brent 2029, peace distribution) |
|---|---|---|---|---|
| Peace, central | 76 / 65 / 65 / 65.1 / 64.8 | 61.6 / 42.1 / 32.2 / 27 / 23.2 | 65.0 / 31.1 | – |
| Peace a year later (end-2028) | 76.7 / 69.1 / 64.5 / 64.7 / 64.6 | 62.9 / 44.5 / 32.8 / 26 / 22.9 | 65.7 / 31.5 | – |
| Peace + OPEC+ price war (no cuts, +0.1–0.4 mb/d extra) | 75.8 / 63.1 / 58.9 / 58.1 / 58.8 | – | 59.7 / – | P43 |
| Peace + Russian pipeline gas partly back (15–20 bcm from 2029) | – | 61.6 / 42.1 / 29 / 23.4 / 20.1 | – / 28.7 | – |
| Peace + firm OPEC+ (80 % offset) and strong restocking | 76.2 / 67.6 / 69.4 / 70 / 68.7 | 61.6 / 42.8 / 33.4 / 27.9 / 23.9 | 68.9 / 32.0 | P64 |

The named cases sit well inside the P10–P90 band. Each moves one driver, while the historical uncertainty spans many drivers at once.

## 8. Sensitivities (full peace, 2028–31 average; central Brent 65.0, TTF 31.1)

| Driver | Brent low / high | TTF low / high |
|---|---|---|
| Iran ramp −0.5 / +0.5 mb/d | 66.4 / 63.7 | 31.3 / 31.0 |
| OPEC+ offset fixed at 30 % / 70 % | 63.8 / 67.2 | 31.0 / 31.4 |
| Price per mb/d 4 % / 8 % | 66.0 / 64.2 | 31.2 / 31.0 |
| Premium removal 0 / 2× | 65.0 / 65.0 | 32.1 / 30.1 |
| Arctic LNG 2 relief 0 / +50 % | 65.0 / 65.0 | 32.2 / 30.6 |

- **For oil**, the OPEC+ reaction is the largest single uncertainty (−$1.2 to +$2.2), followed by the Iran ramp.
- **For gas**, the largest single uncertainties are the premium and the Russian LNG volume (±€1).

## 8b. Robustness, partial-peace building blocks and timing

### What the market path is – and is not
M blends agency forecasts (EIA STEO, World Bank CMO), the Brent futures curve on 30 November 2026 and, from 2029, a glide toward IEA STEPS 2035. Futures include a risk premium and are thin beyond two years; forecasts are not market prices; STEPS is a policy scenario. **M is therefore not a clean probability-weighted expectation.** We still treat it as "what the market and the agencies expect on average" and solve the status quo so the tree averages to M. The tables below show how much the peace answer depends on that choice.

### Probability grid and shifted market paths (2028–31 averages)

| Full peace / escalation probability | Peace Brent | vs M | Peace TTF | vs M | SQ − M (oil / gas) |
|---|---|---|---|---|---|
| 15 % / 5 % | 65 | −3.4 | 31.2 | −2.3 | +1.8 / +1 |
| 15 % / 10 % | 64.7 | −3.7 | 30.9 | −2.7 | +1.4 / +0.6 |
| 15 % / 20 % | 64.1 | −4.3 | 30.3 | −3.2 | +0.5 / 0 |
| 25 % / 5 % | 65.3 | −3.1 | 31.4 | −2.1 | +2.1 / +1.2 |
| 25 % / 10 % | 65 | −3.4 | 31.1 | −2.4 | +1.8 / +0.9 |
| 25 % / 20 % | 64.4 | −4 | 30.6 | −2.9 | +0.9 / +0.3 |
| 35 % / 5 % | 65.6 | −2.8 | 31.6 | −1.9 | +2.6 / +1.5 |
| 35 % / 10 % | 65.3 | −3.1 | 31.3 | −2.2 | +2.1 / +1.1 |
| 35 % / 20 % | 64.7 | −3.7 | 30.8 | −2.7 | +1.3 / +0.5 |
| M −3 $ / −5 € | 62.4 | −3 | 26.4 | −2.2 | +1.4 / +0.8 |
| M +3 $ / +5 € | 67.5 | −3.9 | 35.9 | −2.6 | +2.1 / +1 |
| Low gas M (Cal-28 ≈ €27 → €21 in 2031) | 65 | −3.4 | 21.9 | −2.1 | +1.8 / +0.7 |

**Reading.** Across all nine probability combinations, peace lowers Brent by $2.8–4.3 and TTF by €1.9–3.2 against M. The level of the peace path barely moves (Brent $64.1–65.6); what moves is where the status quo sits relative to M. Shifting M by a ±$3/±€5 risk premium changes the peace effect by at most $0.5 and €0.2, because the peace path is built from the status quo, which moves with M. With the low gas path, the peace effect on TTF is −€2.1, almost the same in euros but larger in per cent (−9 %).

### The two partial-peace branches (vs status quo, per year)

| | 2027 | 2028 | 2029 | 2030 | 2031 |
|---|---|---|---|---|---|
| Middle East only: extra oil (mb/d) | +0.07 | +0.75 | +0.38 | +0.44 | +0.39 |
| Middle East only: OPEC+ offset (mb/d) | −0.03 | −0.19 | −0.58 | −0.56 | −0.57 |
| Middle East only: shale offset (mb/d) | 0 | −0.03 | −0.14 | −0.22 | −0.27 |
| Middle East only: stock overhang (mb/d) | 0.07 | 0.79 | 0.78 | 0.83 | 0.8 |
| Middle East only: **Brent vs SQ ($)** | −1 | −4.7 | −4.3 | −4 | −3.8 |
| Middle East only: extra gas (bcm) | +1 | +1 | +3 | 0 | 0 |
| Middle East only: gas premium (€) | −1.2 | −1.2 | −0.6 | −0.3 | −0.3 |
| Middle East only: **TTF vs SQ (€)** | −1.7 | −2 | −1.8 | −0.7 | −0.7 |
| Ukraine only: extra oil (mb/d) | 0 | +0.13 | +0.22 | +0.21 | +0.17 |
| Ukraine only: OPEC+ offset (mb/d) | 0 | −0.04 | −0.15 | −0.17 | −0.18 |
| Ukraine only: shale offset (mb/d) | 0 | −0.01 | −0.02 | −0.05 | −0.08 |
| Ukraine only: stock overhang (mb/d) | 0 | 0.13 | 0.28 | 0.35 | 0.35 |
| Ukraine only: **Brent vs SQ ($)** | −0.3 | −0.7 | −1.2 | −1.5 | −1.5 |
| Ukraine only: extra gas (bcm) | 0 | +2 | +8 | +11 | +11 |
| Ukraine only: gas premium (€) | −0.8 | −0.8 | −0.4 | −0.2 | −0.2 |
| Ukraine only: **TTF vs SQ (€)** | −0.8 | −1.4 | −2.2 | −2.4 | −2.1 |

- **Middle East only** brings the Iran ramp and the Gulf normalisation, but not Russian sanctions relief or Russian LNG. Brent falls $4–4.7 against SQ in 2028–29; gas falls less (−€0.7 to −2), mostly through the premium and shorter LNG voyages.
- **Ukraine only** brings Russian sanctions relief (+0.13 to +0.22 mb/d net of offsets) and Arctic LNG 2 (+8 to +11 bcm from 2029–30). Brent falls only $0.7–1.5; TTF falls €1.4–2.4, more than in the Middle East branch.
- Full peace is close to the sum of the two branches, but smaller, because OPEC+ cuts a larger share as the price falls (non-linear offset).
- The weighted check row on the page shows that the tree averages to M.

### Implied coefficient (cross-check of the 6 % per mb/d)
The curve falls from the 2026 average ($94 real) to Cal-27 (about $80 real), a drop of $13.9. Meanwhile the IEA expects a 2027 surplus of 3.8 mb/d, of which about 1 mb/d goes into refilling stocks at decade lows. That leaves about 2.8 mb/d of overhang, so the market prices about $5 per mb/d, or 6.3 % of the price, close to the 6 % used. It is a rough check: other news and the risk premium also move the curve.

### Timing inside 2027
| Case | 2027 | 2028 | 2029 | 2030 | 2031 |
|---|---|---|---|---|---|
| Brent, peace by end-2027 (central) | 76 | 65 | 65 | 65.1 | 64.8 |
| Brent, peace in H1 2027 | 72.6 | 64.7 | 65.3 | 65.4 | 65 |
| TTF, peace by end-2027 (central) | 61.6 | 42.1 | 32.2 | 27 | 23.2 |
| TTF, peace in H1 2027 | 59.1 | 42 | 32.2 | 27 | 23.2 |

An early peace moves the Iranian barrels and the premium removal into 2027 (−$3.4 Brent and −€2.5 TTF that year). From 2028 the paths are almost the same, because the overhang and the OPEC+ response converge.

## 9. What it means for the Norwegian shelf

**Method**
- **Engine:** the site's own valuation engine, all fields, after tax, 8 % real discount rate, USD/NOK 10.0.
- **Tax:** 22 % corporate tax + 71.8 % special tax on the base after corporate tax = 78 % marginal rate. Investments are expensed directly in the special-tax base and over six years in the corporate-tax base. Tax is paid half a year after the income.
- **Gas pass-through:** Norwegian gas is sold at hub prices; the engine uses TTF converted to $/boe minus a Gassco tariff of $2/boe. NGL at 60 % of Brent, liquids at Brent − $1.
- **Price decks:** year by year.
  - 2026 actual: $94 and **€55** (World Bank Pink Sheet, Jan–Oct 2026 average $18.08/MMBtu ≈ €52 real, plus Nov–Dec at ≈ €72 from the front-month contract; v3's €50 was too low).
  - 2027–31 from the paths.
  - 2032–35: **each path's gap to the market path halves each year and is zero in 2035**, while the market path glides to IEA STEPS 2035 ($75, €17). (v3 described halving but applied it to the wrong base; fixed.)
  - Flat after 2035, to the end of field life.

| Deck (real 2025) | 2031 | 2032 | 2033 | 2034 | 2035–50 |
|---|---|---|---|---|---|
| Brent, market | 67.5 | 69.4 | 71.3 | 73.1 | 75 |
| Brent, peace | 64.8 | 68 | 70.6 | 72.8 | 75 |
| TTF, market | 25 | 23 | 21 | 19 | 17 |
| TTF, peace | 23.2 | 22.1 | 20.5 | 18.8 | 17 |

**Shelf value**

| Price path | Shelf value (NOK bn) | vs market |
|---|---|---|
| Market path | 1,462 | – |
| Status quo | 1,475 | +0.9 % |
| **Peace** | **1,403** | **−4.0 %** |
| Peace with USD/NOK 10.2 (FX offset) | 1,436 | −1.8 % |
| Low gas market path | 1,350 | – |
| Peace on low gas path | 1,292 | −4.3 % (vs low gas market) |
| Peace, effect permanent after 2035 (−$3, −€1) | 1,394 | −4.7 % |

**Year by year: where the value goes (peace minus market, NOK bn, real 2025)**

| Year | Revenue Δ | Tax Δ | PV after tax Δ |
|---|---|---|---|
| 2027 | -70.9 | -55.4 | -15.8 |
| 2028 | -72.4 | -56 | -14.8 |
| 2029 | -60.2 | -46 | -11.2 |
| 2030 | -41.4 | -36.5 | -8.2 |
| 2031 | -34.4 | -25.1 | -5.3 |
| 2032 | -16.3 | -11.3 | -2.2 |
| 2033 | -7.9 | -7.3 | -1.3 |
| 2034 | -3 | -1 | -0.2 |
| 2035 | 0 | -0.3 | -0.1 |
| **Sum 2027–35 (PV)** | | | **-59.1** |

**What it means**
- **The value effect is small, −4 %.** Revenue falls NOK 60–72 bn a year in 2027–29, but the state takes about 78 % through lower tax, and discounting shrinks the later years. 90 % of the PV loss falls in 2027–31.
- **Gas-heavy fields lose more:** -4.4 % for fields with ≥ 50 % gas in remaining reserves, against -3.5 % for oil-heavy fields.
- **Sensitivities:** +$1/bbl Brent in every year adds ≈ NOK 10 bn; +€1/MWh TTF adds ≈ NOK 28 bn.
- **FX:** the krone typically weakens when oil falls. A 2 % weaker NOK (10.2) recovers more than half of the peace loss in NOK terms.
- **Why one end-state (STEPS 2035) for all paths:** a ceasefire changes who supplies the market for some years, not long-run marginal costs. If peace does lower costs and risk for good, the permanent variant above (−4.7 %) bounds the effect.
- **Not modelled:** service-cost deflation for new developments; sanction thresholds for marginal tie-backs at a Brent about $4 lower.

## 10. Historical analogues

| Event | What happened | Implication here | If applied directly |
|---|---|---|---|
| 1991 Gulf War | WTI fell from ≈ $32 to $21 on 17 Jan 1991 (Dallas Fed) | The premium can vanish in a day, but most of it has already left the 2027–28 curve. | A full premium collapse would add at most −$5 in 2027. The SQ gap is $6.3, mostly the blockaded barrels. |
| 2003–04 Iraq | Brent fell from ≈ $34 to $25 at the start of the war, then averaged $38 in 2004 as Chinese demand surged and Iraqi exports recovered slowly | Peace is not the only driver. Demand and slow volumes can reverse a fall, hence the wide bands. | It argues for the "peace a year later" or "firm" cases, not a deeper fall. |
| 2016 JCPOA | Iran's exports rose by ≈ 0.9–1 mb/d to ≈ 2 mb/d by May 2016, partly from floating storage (EIA; Wilson Center) | Iran can ramp fast. +1.0 mb/d on average in 2028 is cautious, but 2026 war damage cuts the other way. | +1.5 mb/d in 2028 gives about −$1.3 more (see tornado). |
| 1986 / 1998 / 2014–16 | Brent −48 % (1985→86), −34 % (1997→98), −56 % (2014→16) when OPEC stopped defending price; US output −1 mb/d in 2015–16 | A price war is a named case (2028–31 ≈ $60), not central; OPEC+ fiscal needs are higher today. Shale is calibrated on 2014–16. | A 1986-style −48 % from SQ ($36) lies below P10 and is not credible with today's OPEC+ fiscal needs. |
| 2009 and 2019–20 LNG gluts | New Qatari (2009) and US/Australian (2019) LNG met weak demand; European gas fell ≈ 40 % both times | The 2028–30 LNG wave produces a big fall regardless of peace, and it is already in the market path (−60 % from 2027 to 2031). | It confirms the market path's steep decline. Peace adds only €3–4. |
| 2022–23 gas | TTF fell from €339/MWh (26 Aug 2022) to an average of ≈ €41 in 2023 | Gas falls fast once a crisis eases, but storage must be refilled first, so the 2027 effect is small. | It would argue for a faster 2027 fall, but 61 % storage and the curve's winter premium hold it back. |

## 11. Judgement register

*v4: each range is tied to a named episode where possible.*

| Parameter | Used | Range | Episode behind the range |
|---|---|---|---|
| Iran ramp, 2028 average | +1.0 mb/d | 0.5–1.5 | 2016 JCPOA: +0.9–1.0 mb/d within 4–5 months, partly from floating storage |
| OPEC+ share of new barrels cut | 30–70 % by price | 30 % / 70 % fixed | 2017: 1.8 mb/d cut at ≈ $50; 2020: 9.7 mb/d at ≈ $20 |
| Shale response per $ below SQ | 0.025 mb/d | 0.025 (2014–16) – 0.045 (2020) | US L48 output vs lagged WTI, both episodes |
| Stock overhang left after one year | 50 % | 30–70 % | 2017–18: OECD surplus took ≈ 2 years to clear |
| Oil-to-gas pass-through | 30 % | 15–45 % | Share of oil-indexed LNG in Asian contracts and spill-over to TTF, 2022–24 |

The original v3 register follows.

| Parameter | Used | Range tested or plausible |
|---|---|---|
| Probabilities (peace / ME / UA / SQ / escalation) | 25 / 20 / 15 / 30 / 10 % | full peace 15–35 % |
| Oil price per mb/d (% of SQ) | 6 % | 4–8 % (tornado) |
| Gas price per bcm (% of SQ) | 0.6 % | 0.4–0.8 % |
| Stock overhang remaining after one year | 50 % | 30–70 % |
| OPEC+ offset share | 30–70 % by price | fixed 30 % / 70 % (tornado) |
| Oil war premium 2027 / 2028 | $1 / $0.5 | $0–2 (tornado) |
| Oil freight effect | 0 / −1 / −1 / −0.5 / −0.5 | ±50 % |
| Gas risk premium | −2 / −2 / −1 / −0.5 / −0.5 | 0–2× (tornado) |
| Escalation delta 2027 | +$18 / +€20 | +$10–30 |
| Within-outcome share of historical σ | 75 % | 60–100 % |
| TTF Cal-28 (not observed) | ≈ €47.6 nominal | €40–55 |
| Brent Cal-28 (secondary source) | ≈ $76 nominal | $73–78 |
| Gas market path 2029–31 | 35 / 29 / 25 | ±€4 |

## 12. Risks

- **Peace fails:** the escalation branch gives Brent ≈ $95 and TTF ≈ €84 in 2027.
- **OPEC+ without the UAE ends in a price war:** Brent ≈ $58–63 in 2028–31.
- **The 2027 surplus proves to be "on paper"** because stocks are low. The fall then comes later (the "peace a year later" case).
- **The EU readmits Russian pipeline gas:** TTF falls a further €3–4/MWh in 2029–31 compared with the peace path, and €6–8 against the market path. The regulation would have to be amended.

## 13. Sources (all retrieved or checked 10 December 2026)

**Primary**
- EIA, Short-Term Energy Outlook, Nov 2026 – https://www.eia.gov/outlooks/steo/report/global_oil.php
- IEA, Oil Market Report, Nov 2026 – https://www.iea.org/reports/oil-market-report-november-2026
- IEA, Global Gas Security Review 2026 – https://www.iea.org/reports/global-gas-security-review-2026
- IEA, World Energy Outlook 2026 (STEPS) – https://www.iea.org/reports/world-energy-outlook-2026
- World Bank, Commodity Markets Outlook, Oct 2026 – https://www.worldbank.org/en/news/press-release/2026/10/28/commodity-markets-outlook-october-2026
- World Bank, Pink Sheet (historical annual prices, used for the bands and ρ) – https://www.worldbank.org/en/research/commodity-markets
- ECB staff projections, Sep 2026 (futures as of 19 Aug 2026) – https://www.ecb.europa.eu/press/projections/html/ecb.projections202609_ecbstaff~8e340fc69d.en.html
- Meld. St. 1 (2026–2027) Nasjonalbudsjettet 2027 – https://www.regjeringen.no/no/dokumenter/meld.-st.-1-20262027/id3175768/
- Regulation (EU) 2026/261 – https://eur-lex.europa.eu/eli/reg/2026/261/oj/eng
- Dallas Fed Energy Survey, Q1 2026 ($66 WTI new-well break-even) – https://www.dallasfed.org/research/surveys/des/2026/2601
- EIA Today in Energy, Iran after sanctions relief (2016) – https://www.eia.gov/todayinenergy/detail.php?id=24592
- Energy Institute, Statistical Review of World Energy – https://www.energyinst.org/statistical-review
- Caldara, Cavallo & Iacoviello (2019), JME – https://doi.org/10.1016/j.jmoneco.2018.08.004

**Analysts and press**

The press items are secondary sources; their figures should be verified against primary data.
- Goldman Sachs, How will the Iran conflict impact oil prices – https://www.goldmansachs.com/insights/articles/how-will-the-iran-conflict-impact-oil-prices
- Rystad Energy, Russia crude production – https://www.rystadenergy.com/news/russia-crude-production-constraint
- The National, QatarEnergy repairs (5 Dec 2026) – https://thenationalnews.com/business/energy/2026/12/05/qatarenergys-damaged-facilities-to-be-back-online-ahead-of-schedule-energy-minister-says
- S&P Global, Arctic LNG 2 deliveries to China (Aug 2026) – https://www.spglobal.com/energy/en/news-research/latest-news/lng/082826-russian-lng-gains-traction-in-china-as-arctic-lng-2-deliveries-increase
- Commodity Board, Brent and WTI curve notes (Aug–Nov 2026) – https://commodity-board.com/brent-curve-stays-elevated-as-war-premium-meets-distant-contango
- S&P Global, Russia–Ukraine peace deal and oil – https://www.spglobal.com/energy/en/news-research/latest-news/crude-oil/121625-factbox-what-a-russia-ukraine-peace-deal-could-mean-for-oil-markets
- OGJ, OPEC+ defers 2027 output decision – https://www.ogj.com/general-interest/economics-markets/news/55421942/opec-defers-2027-output-decision-amid-production-capacity-disputes
- TTF monthly contract quotes (ICE Endex via TradingView, Oct–Nov 2026 snapshot, indicative)
- Hormuz flows, Iran exports and the Ukraine import figure via Argus, Kpler and Naftogaz reporting

**Data gaps, stated openly:**
- An official December ICE settlement for TTF Cal-27 and Cal-28 and for Brent Cal-28 could not be retrieved. Ranges for these are in the judgement register.
- The IEA WEO 2026 STEPS price numbers are used as published summary figures.

