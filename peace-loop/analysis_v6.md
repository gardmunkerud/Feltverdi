# Peace Scenario – oil and gas prices 2027–2031 (v6)

*Feltverdi Futures page · 10 December 2026*

**How to reproduce:** `node peace-loop/model.js` writes `model_out.json` (≈ 20 s; 2,000 full re-solves of the tree plus the variant sets); `node peace-loop/build_json.js` writes `public/data/futures.json → peace`. The shelf values come from the site's own engine (`public/js/valuation.js`, `pricePath` and the optional `costScale`), run inside the model.

## Summary (one page)

**Question.** What happens to Brent and European gas (TTF) prices in 2027–2031 if there is a ceasefire and peace in Ukraine and the Middle East by the end of 2027? All prices are annual averages in real 2025 money.

**Answer.** Against today's market path, peace most likely takes about **$3.4/bbl (−5 %) off Brent** and **€2.4/MWh (−7 %) off TTF** (2028–31 average). The plausible range is **−$4.1 to −$1.0** and **−€3.0 to −€1.0**. Against a no-deal status quo, the effect is larger: **−$5.2 and −€3.3**. Most of the war premium has already left the 2028+ curve. What peace adds is *barrels* (Iran, Russia) and *molecules* (Russian LNG, shorter voyages, lower Ukrainian import need), partly offset by OPEC+ cuts and lower shale output.

| Average 2028–31 | Market path | Status quo | **Peace** | Peace vs market | **P10–P90¹** | Everything weak / strong² |
|---|---|---|---|---|---|---|
| Brent ($/bbl) | 68.4 | 70.2 | **65** | −3.4 | **−4.1 to −1** | +0.8 / −8.6 |
| TTF (€/MWh) | 33.5 | 34.4 | **31.1** | −2.4 | **−3 to −1** | +0.2 / −5.1 |
| NCS shelf value (NOK bn) | 1,462 | 1,475 | **1,403** | **−4.0 %** (gap closes by 2035) · **−4.7 %** (permanent)³ | −4.3 % to −4.7 % | −0.1 % / −8.9 % |

¹ **Headline range.** P10–P90 of 2,000 draws. Every hand-set parameter is drawn at once: Iran, Russia, restocking, premiums, Russian LNG, the oil price coefficient, OPEC+, shale, oil-to-gas pass-through, and the two key probabilities. **The market is assumed to keep the central view** (the status quo is not re-solved). If the status quo is instead re-solved in each draw, the range narrows to −4.1 / −2.1 and −3 / −1.6, and peace is below the market in 100 % of draws. That property follows from the construction (the tree must average to the market path). It is **not** a finding, so the narrower range is only a lower bound on the uncertainty.
² All parameters at the end of their range in the same direction, with the market keeping the central view. In the weak corner **the sign flips: peace ends $0.8 above the market path**. That happens in 0.5 % of draws. A binding OPEC+ floor at $68 gives −$0.4 (section 8f).
³ Two co-headline value effects. **−4.0 %** if the peace gap closes by 2035, the central case: section 8e shows that long-run elasticities leave a residual gap of only ≈ $0.7. **−4.7 %** if peace keeps prices $3 / €1 lower for good.

**Year by year (real 2025):**

| | 2027 | 2028 | 2029 | 2030 | 2031 |
|---|---|---|---|---|---|
| Brent, market | 78.5 | 69.5 | 68.5 | 68 | 67.5 |
| **Brent, peace** | 76 | 65 | 65 | 65.1 | 64.8 |
| TTF, market | 65 | 45 | 35 | 29 | 25 |
| **TTF, peace** | 61.6 | 42.1 | 32.2 | 27 | 23.2 |
| P10–P90 Brent, given peace (price noise) | 58–96 | 43–91 | 42–93 | 40–95 | 38–98 |
| P10–P90 TTF, given peace (price noise) | 33–98 | 16–78 | 13–59 | 12–46 | 9–42 |

**What matters most for the answer (2028–31 averages):**
1. **OPEC+ behaviour:**
   - an offset share of 30 % vs 70 % moves peace Brent from $63.8 to $67.2;
   - a floor defended at $68 cuts the effect to −$0.4;
   - a price war gives $58–63.
2. **Iran's ramp:** −0.5 mb/d gives $66.4. The high side is capped at the pre-war exports (+0.35 above central), which gives $64.5.
3. **The probabilities, through the status quo:** across the 3×3 grid, the effect on Brent runs from −$2.8 to −$4.3.
4. **Russian LNG and the gas coefficient:**
   - none vs +50 % Russian LNG moves TTF from €32.2 to €30.6;
   - a gas coefficient of 0.4 % instead of 0.6 % cuts the gas effect from −€2.4 to −€2.0.
5. **The gas market path shape barely matters for the effect.** Five shapes give −€2.1 to −€2.6 and a value effect of −4.0 to −4.2 %. The shapes do move the shelf's *level* by up to ±NOK 110 bn.
6. **Outside the central case:** if the EU readmits Russian pipeline gas, TTF falls a further €3.1–3.6 against the peace path in 2029–31, which is €5–6 against the market path.

---

**What changed since v5 (review_v5, score 8):**
1. **The headline range is now the surprise view (R2).** The re-solved range is labelled an identity-driven lower bound, and "100 % below M" is called a consequence of the construction, not a finding.
2. **Gas market path tested by shape, not only level (R1).** Five shapes (central, front-loaded, slow, Cal-27 as a straight line at €72.1, low) are each run through the tree and the valuation (section 8f). Settlement data are still not available. We now use the shape set instead of defending the Cal-28 × 0.70 rule alone.
3. **Breakevens confronted (R3).** The ~$65 peace Brent (≈ $61 WTI) is reconciled with the shale new-well breakeven and the Saudi fiscal breakeven. A floor case (OPEC+ defends $68) is run through the model and the valuation (section 8f).
4. **Coefficients (R4).**
   - A variant table shows the oil coefficient at 3 %, 4.5 % and a horizon-dependent 6→4 %, plus a gas coefficient of 0.4 %, all fully re-solved and valued.
   - A second gas episode (2010) brackets the coefficient from below.
   - The 0.06 "rest of supply" elasticity is now explained.
5. **Convergence quantified (R5).** Long-run elasticities need a price gap of only ≈ $0.7 to absorb the 2031 net extra supply, and the permanent variant is a co-headline.
6. **NCS 1,462 vs 1,270 decomposed (R6)**, in a table by period.
7. **Sources (R7).** The cost-index claim "from memory" is removed, and the cost-deflation variant is labelled illustrative. The second-hand 2026 inputs remain second-hand (see "not done").
8. **Slips fixed (R8).**
   - The LNG trade base is harmonised (≈ 600 bcm).
   - "90 %" is now 94 %.
   - The Iran tornado row is labelled −0.5 / +0.35.
   - The SQ used for each valued corner is stated.
   - The dead `implied` field is removed.

**Still not done (stated openly):**
- There is no ICE settlement data for Brent or TTF Cal-28+.
- The IEA WEO 2026 STEPS prices have no table or page reference.
- Hormuz flows, Iran exports and output, TTF monthly quotes and the Ukraine import need are second-hand (press-relayed Kpler, Argus and Naftogaz).
- The probabilities are judgement, though their effect is small and shown.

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

### 3b. Why these probabilities

| | Used |
|---|---|
| P(peace in the Middle East by end-2027) = full + ME only | 45 % |
| P(peace in Ukraine by end-2027) = full + UA only | 40 % |
| P(both) | 25 % (independence would give 18 %; φ = 0.29) |
| P(status quo) / P(escalation) | 30 % / 10 % |

- **Dependence.** The two settlements are linked: a US-led package, a shared sanctions policy, and Russia's ties to Iran (arms, oil-trade routes). A deal on one front raises the odds of the other, so the joint probability is set above independence.
- **Levels.** Both wars have run for years. The 2026 Gulf war ended in truces, not a settlement, and the Russia–Ukraine energy ceasefire of October 2026 is partial. A settlement within about 12 months is therefore less likely than not on each front (40–45 %). Status quo is the single most likely outcome (30 %).
- **Escalation, 10 %.** The truces are fragile. The persistence profile (+$18, +12, +6, +3, +2) follows 1990–91 and 2022, when the price spike roughly halved each year as supply and demand adjusted.
- **These are judgements.** Section 8b shows the result for nine combinations. The full simulation (section 8c) draws full peace at 15–35 % and escalation at 5–20 %.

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
- **σ of h-year log changes (h = 1…5):** Brent (1987–2025) 0.26 / 0.38 / 0.41 / 0.44 / 0.49; European gas (2005–2025, the hub era) 0.56 / 0.81 / 0.79 / 0.68 / 0.79.
- **Within-outcome uncertainty:** history includes wars and crises, which are now explicit in the outcome tree. So 75 % of the historical σ is used within the peace, partial and status-quo outcomes (judgement, range 60–100 %).
- **Correlation:** ρ(Brent, gas) = **0.75** from annual log changes 2005–2025. **v5:** draws in the escalation branch use a crisis regime, with ρ = 0.95 (as in 2022, when oil and gas spiked together) and 100 % of the historical σ.
- **Simulation:** 20,000 runs; each draws an outcome, then correlated log-normal noise. These bands are *price* uncertainty around each path. *Model and parameter* uncertainty is in section 8c.

| P10 / P50 / P90 | 2027 | 2028 | 2029 | 2030 | 2031 |
|---|---|---|---|---|---|
| Brent, given peace | 58 / 75 / 96 | 43 / 63 / 91 | 42 / 62 / 93 | 40 / 62 / 95 | 38 / 61 / 98 |
| Brent, all outcomes | 59 / 76 / 101 | 45 / 66 / 98 | 43 / 65 / 99 | 41 / 64 / 100 | 38 / 63 / 104 |
| TTF, given peace | 33 / 57 / 98 | 16 / 35 / 78 | 13 / 27 / 59 | 12 / 24 / 46 | 9 / 20 / 42 |
| TTF, all outcomes | 33 / 59 / 105 | 16 / 37 / 84 | 13 / 29 / 64 | 13 / 25 / 50 | 9 / 21 / 46 |

- **Using the bands:** each year's band is a marginal distribution. For path-dependent valuation, use the outcome paths in section 3, not P10 in every year.

**Named cases (conditional on peace).** These hold the status quo at its central level, so they are "surprise" cases.

| Case | Brent 2027…2031 | TTF 2027…2031 | 2028–31 avg | Percentile (Brent 2029, peace distribution) |
|---|---|---|---|---|
| Peace, central | 76 / 65 / 65 / 65.1 / 64.8 | 61.6 / 42.1 / 32.2 / 27 / 23.2 | 65 / 31.1 | – |
| Peace already in H1 2027 | 72.6 / 64.7 / 65.3 / 65.4 / 65 | 59.1 / 42 / 32.2 / 27 / 23.2 | 65.1 / 31.1 | – |
| Peace a year later (end-2028), re-run through the model | 77.3 / 69.4 / 65.7 / 65 / 64.6 | 64.1 / 43 / 33 / 26.4 / 23.2 | 66.2 / 31.4 | – |
| Peace + OPEC+ price war (no cuts, +0.1–0.4 mb/d extra) | 75.8 / 63.1 / 58.9 / 58.1 / 58.8 | – | 59.7 / – | P43 |
| Peace + Russian pipeline gas partly back (15–20 bcm from 2029) | – | 61.6 / 42.1 / 29 / 23.4 / 20.1 | – / 28.7 | – |
| Peace + firm OPEC+ (80 % offset) and strong restocking | 76.2 / 67.6 / 69.4 / 70 / 68.7 | 61.6 / 42.8 / 33.4 / 27.9 / 23.9 | 68.9 / 32 | P64 |

- **Peace a year later.** In v5 the whole driver set moves one year later, and OPEC+, shale and the overhang respond. 2028 is now $69.4, against $69.1 in v4's shifted version. The 2029–31 effect is as large as in the central case, because the barrels arrive later but in full.
- **Firm OPEC+.** This case ends above the market path ($68.9 vs $68.4). That is the "sign can flip" corner: it holds when the market expects the central OPEC+ response but OPEC+ turns out much firmer.

## 8. Sensitivities (full peace, one at a time, status quo held at its central level; central Brent 65, TTF 31.1)

| Driver | Brent low / high | TTF low / high |
|---|---|---|
| Iran ramp −0.5 / +0.35 mb/d (cap) | 66.4 / 64.5 | 31.3 / 31.1 |
| OPEC+ offset 30 % / 70 % | 63.8 / 67.2 | 31 / 31.4 |
| Price per mb/d ±33 % (4 % / 8 %) | 66 / 64.2 | 31.2 / 31 |
| Premium removal 0 / 2× | 65 / 65 | 32.1 / 30.1 |
| Russian LNG 0 / +50 % | 65 / 65 | 32.2 / 30.6 |
| Shale response 2014–16 / 2020 calibration | 65 / 65.7 | 31.1 / 31.2 |
| Oil-to-gas pass-through 15 % / 45 % | 65 / 65 | 31.4 / 30.8 |

- **For oil**, the OPEC+ reaction is the largest single uncertainty (−$1.2 to +$2.2), followed by the Iran ramp. The Iran high case is now capped at the pre-war exports (+1.35 mb/d), which v4's +0.5 had exceeded.
- **For gas**, the largest single uncertainties are the premium and the Russian LNG volume (about ±€1).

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

## 8c. Full uncertainty: every judgement at once

2,000 draws. Each draws:
- Iran ±0.5 mb/d (capped at +1.35);
- Russian relief at 40–120 %;
- restocking 0–1× extra;
- premiums 0–2×;
- Russian LNG 0–1.5×;
- the oil coefficient, triangular 3 / 6 / 10 %;
- an OPEC+ share shift of ±20 points;
- shale at 0.015–0.045;
- oil-to-gas pass-through at 0.5–1.5×;
- full peace at 15–35 % and escalation at 5–20 %.

| Peace vs market, 2028–31 | Brent P10 / P50 / P90 | share ≥ 0 | TTF P10 / P50 / P90 | share ≥ 0 |
|---|---|---|---|---|
| Market-consistent (status quo re-solved each draw) | −4.1 / −3 / −2.1 | 0 % | −3 / −2.3 / −1.6 | 0 % |
| Surprise (market keeps the central parameters) | −4.1 / −2.4 / −1 | 0.5 % | −3 / −2 / −1 | 0 % |

| Combined corner | Brent vs M (re-solved) | Brent vs M (surprise) | TTF vs M (re-solved / surprise) | Shelf value |
|---|---|---|---|---|
| Everything towards a weak effect | −0.7 | **+0.8** | −0.6 / +0.2 | 1,446 (−1.1 %) |
| Everything towards a strong effect | −8 | −8.6 | −5.1 / −5.1 | 1,332 (−8.9 %) |

**Reading.**
- **The surprise view is the headline.** It answers the question "what if the drivers turn out different from what the market prices?". The median effect is −$2.4. It turns positive only when OPEC+ is firm, Iran is slow and the coefficient is low, all at once (0.5 % of draws).
- **The re-solved view is a lower bound by construction.** If the market already knew the true parameters, a weaker physical effect would also mean a lower status quo. Because the tree must average to M, and the average includes escalation, full peace then always sits below M. That is an identity, not evidence, so it is reported only as the narrow end of the uncertainty.
- **Which corner is valued.** In the NCS table, the strong corner uses the re-solved status quo. The weak corner is valued both ways: NOK 1,446 bn re-solved and NOK 1,461 bn surprise.
- **Bottom line.** Peace is very likely to lower prices against today's market, by $1–4 on Brent and €1–3 on TTF. It is not certain.

## 8d. How the market path is built – and which gas path we believe

| Brent market path variant | 2027…2031 | M avg 2028–31 | Peace avg | Peace vs M |
|---|---|---|---|---|
| Futures only (curve anchors) | 80.1 / 70.3 / 66.1 / 64.3 / 63 | 65.9 | 62.8 | −3.1 |
| Agencies only (EIA/WB 2027, IEA STEPS after) | 78.1 / 70.1 / 70.8 / 71.5 / 72.2 | 71.1 | 67.4 | −3.8 |
| Central, but equal weights on the 2028 anchors | 78.5 / 69 / 68.5 / 68 / 67.5 | 68.3 | 64.9 | −3.4 |
| Central (blend) | 78.5 / 69.5 / 68.5 / 68 / 67.5 | 68.4 | 65 | −3.4 |

- **The blend matters for the level, not the effect.** A curve-only path gives a peace Brent of $62.8; an agency-only path gives $67.4. The peace effect stays at −$3.1 to −$3.8.
- **Gas: we believe the higher (≈ €45, 2028) path, with about 60 % weight.**
  - The lower anchors (ECB €30.3, National Budget €27.3) predate the October spike, the Qatar damage and the storage draw to 61 %.
  - The 2026 outturn (€55 real) is far above what those anchors implied.
  - The shelf values are reported for both paths with equal prominence: market NOK 1,462 bn vs 1,350 bn, and peace 1,403 bn vs 1,292 bn (−4.0 % vs −4.3 %).
- **TTF Cal-27.** Only the January (€84.7) and December (€59.5) quotes were captured. A straight line between them averages €72.1. The €68 used is the indicative Cal-27 strip, which implies a curve that falls faster early in the year. With €72 the 2027 level rises by about €4, but the peace effect in 2027 changes by less than €0.3, because the effect scales with the level only through the volume term.

## 8e. Price coefficients and supply volumes

**Oil.**
- **The arithmetic.** 1 mb/d is ≈ 0.96 % of world supply (≈ 104 mb/d). Caldara, Cavallo & Iacoviello (2019) estimate short-run elasticities of about 0.1 for both demand and supply. Their supply elasticity covers all producers. Here OPEC+ (30–70 % of the new barrels) and US shale (0.025 mb/d per $) are modelled as explicit offsets, so their part must be taken out of the elasticity. OPEC+ (≈ 40 % of world supply) and US shale (≈ 10 %) carry a large part of the short-run supply response, which leaves ≈ 0.05–0.06 for the rest. The price then falls 0.96 / (0.10 + 0.06) ≈ **6 % per mb/d**.
- **Why 6 % is the centre for a five-year imbalance.** Most of the value effect comes in 2027–29 (NOK 42 bn of the 59 bn PV loss), in years 1–2 after the barrels arrive, where short-run elasticities apply. Later years matter less, and their longer-run response is partly in the model already: shale's response grows each year and OPEC+'s share rises as the price falls. The table below shows that a lower coefficient changes the value effect by at most 0.4 points:

| Coefficient | Brent vs M | TTF vs M | Shelf value | vs market |
|---|---|---|---|---|
| Oil 6 % (central: short-run elasticities, years 1–2 of the new barrels) | −3.4 | −2.4 | 1,403 | −4 % |
| Oil 4.5 % in all years | −3 | −2.4 | 1,405 | −3.9 % |
| Oil 3 % in all years (medium-run demand elasticity 0.26) | −2.4 | −2.3 | 1,409 | −3.6 % |
| Oil by horizon: 6 % in 2027–28, 5 % in 2029, 4 % in 2030–31 | −3 | −2.3 | 1,405 | −3.9 % |
| Gas 0.4 % per bcm | −3.4 | −2 | 1,407 | −3.8 % |

- **The high end (10 %).** Raw episode ratios are much higher. In 2015 a stock build of about 2 mb/d came with a 47 % Brent fall, about 20 % per mb/d. In 2017–18 a small deficit came with a 30 % rise. Both mix in OPEC+ regime shifts, which this model computes separately, so they bound the coefficient from above.
- **Gulf normalisation.** The IEA's 3.8 mb/d surplus for 2027 assumes Gulf exports normalise, so normalisation is partly in M already. That is why the peace "Gulf" row is only +0.1 to +0.3 mb/d. The blockaded Iranian barrels are *not* in the IEA surplus, and they are the main peace driver.

**Gas.**
- **The arithmetic.** 10 bcm is ≈ 1.7 % of global LNG trade (≈ 600 bcm, the same base as section 6). A coefficient of 0.6 % per bcm (6 % per 10 bcm) implies a combined elasticity of about 0.28. That is higher than oil's 0.16, because Europe is now the residual market for LNG. After losing Russian pipeline gas it has no swing supplier to absorb extra cargoes, so its price does the adjusting.
- **Two episodes**, using World Bank Pink Sheet European gas prices (history.json) and LNG trade volumes from the IGU and the Energy Institute:

| Episode | LNG trade change | European gas price | % per bcm | Why it is biased |
|---|---|---|---|---|
| 2019 glut | ≈ +52 bcm (316.5 → 354.7 Mt) | $7.68 → $4.80/MMBtu (−37.5 %) | ≈ 0.72 | Upper bound: a warm winter also cut demand |
| 2010 Qatar megatrains | ≈ +55 bcm (+22.6 %) | $8.71 → $8.29/MMBtu (−4.8 %) | ≈ 0.09 | Lower bound: demand rebounded after 2009 and pipeline swing (Russia, Norway) absorbed LNG |

- **What the episodes imply.** They bracket the coefficient at 0.1–0.7 %. We keep 0.6 %, in the upper half, because 2028–31 Europe looks like 2019 (LNG-long, no pipeline swing), not 2010. With 0.4 %, the gas effect is −€2.0 instead of −€2.4 and the value effect is −3.8 %.

**Supply volumes.**
- **Iran:** +1.0 mb/d in 2028, rising to +1.3. The ceiling is the pre-war ≈ 1.6 mb/d of exports from today's ≈ 0.25 mb/d (+1.35). The 2016 ramp (+0.9–1.0 mb/d in 4–5 months) shows the speed is achievable. War damage is the reason for the slower central path.
- **Russia:** +0.5 mb/d in central. Much Russian crude already reaches India and China, so sanctions relief adds mainly the discount and logistics barrels and the 0.6–0.7 mb/d of shut-in spare capacity (Rystad). The simulation draws 0.2–0.6 mb/d.
- **Why the overhang lasts to 2031 but the price gap closes by 2035, quantified.**
  - In 2031, peace still adds 0.47 mb/d of net supply, ≈ 0.45 % of world supply.
  - With long-run elasticities (demand 0.26 from Kilian & Murphy, plus ≈ 0.25 for non-OPEC supply including shale's full response), clearing it needs a price gap of only 0.45 / 0.51 ≈ 0.9 %, i.e. ≈ $0.7.
  - The halving rule takes the gap from $2.7 in 2031 to $1.4, $0.7 and $0.3, then zero. That is consistent with this long-run gap, so the central −4.0 % is a result of the elasticities, not only an assumption.
  - If peace also lowers long-run costs or risk, the gap need not close. The permanent variant (−$3/−€1 for good, −4.7 %) is therefore shown as a co-headline.

## 8f. Other assumptions: gas path shapes and a price floor

**Gas market path shapes.** Each shape is run through the full tree (the status quo is re-solved) and the valuation:

| Gas market path 2027…2031 (€/MWh, real) | Peace TTF avg | TTF vs M | Shelf, market | Shelf, peace | Value effect |
|---|---|---|---|---|---|
| Central: Cal-28 ≈ Cal-27 × 0.70, then LNG-wave glide: 65 / 45 / 35 / 29 / 25 | 31.1 | −2.4 | 1,462 | 1,403 | −4 % |
| Front-loaded fall (LNG wave arrives early): 65 / 38 / 28 / 24 / 22 | 25.8 | −2.2 | 1,398 | 1,341 | −4.1 % |
| Slow fall (LNG wave delayed, Qatar late): 65 / 47 / 42 / 36 / 30 | 36.2 | −2.6 | 1,524 | 1,463 | −4 % |
| Cal-27 from a straight line Jan→Dec (€72.1 nominal): 69 / 45 / 35 / 29 / 25 | 31.1 | −2.4 | 1,476 | 1,417 | −4 % |
| Low level (older ECB / National Budget anchors): 65 / 27 / 25 / 23 / 21 | 21.9 | −2.1 | 1,350 | 1,293 | −4.2 % |

- **The shape moves the level, not the effect.** It moves the shelf's *level* from NOK 1,350 to 1,524 bn, but the peace effect stays at −4.0 to −4.2 % and the TTF effect at −€2.1 to −€2.6. The peace effect scales with the level, so it is close to proportional.
- **We still prefer the central shape.** It sits between the front-loaded and slow shapes, which correspond to the LNG wave (≈ 300 bcm/yr of new capacity by 2030 in IEA gas market reporting) arriving early or late.

**Breakevens and a price floor.**
- **Shale.** The Dallas Fed Q1 2026 new-well breakeven of $66 WTI nominal is ≈ $64 in 2025 money. Peace Brent of $65 is ≈ $61 WTI, so new drilling slows. The model's shale response (−0.17 mb/d in 2029, −0.34 mb/d by 2031) is what the 2014–16 calibration gives for a $3–5 gap. Base production from existing wells continues, which is why the response is gradual.
- **Saudi Arabia.** The fiscal breakeven of over $80 has never been a price floor. Brent averaged $52 in 2015, $44 in 2016 and $42 in 2020 (World Bank, nominal) while it was well above that. What OPEC+ can do is cut, and the model's offset share rises to 70 % as the price falls toward $58.
- **The floor case.** If OPEC+ instead defends $68 real, peace Brent is 76 / 68 / 68 / 68 / 68. The oil effect shrinks to −0.4, TTF is −2.1 (gas is mostly driven by its own volumes), and the shelf is NOK 1,421 bn (−2.8 %). This is the main way the oil effect could be much smaller than central. It sits inside the surprise range.

## 8g. Timing inside 2027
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
| Peace with ≈ 2 % lower upstream costs 2028–31 (`costScale`) | 1,406 | −3.8 % |
| Peace, everything towards a weak effect (re-solved SQ; surprise SQ: 1,461) | 1,446 | −1.1 % |
| Peace, everything towards a strong effect | 1,332 | −8.9 % |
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

**Reconciliations**
- **Why NOK 1,462 bn and not the site's headline NOK 1,270 bn.** The deck is swapped from the site default to the market path one period at a time:

| Step | Shelf value (NOK bn) | Change |
|---|---|---|
| Site default deck (flat $65; €35 → $40/boe in 2050) | 1,270 | – |
| + market prices 2026–27 | 1,519 | +249 |
| + market prices 2028–31 | 1,546 | +27 |
| + glide 2032–35 | 1,499 | −47 |
| + end-state after 2035 ($75, €17) = market path | 1,462 | −37 |

  - The high 2026–27 prices ($94 and $78.5 Brent; €55–65 gas) explain more than the whole difference.
  - The market path's lower gas after 2030 (€17–25 against the default's ≈ €30) and the end-state take some of it back.
- **How revenue, tax and PV relate.**
  - The tax change is 78 % of the change in the tax base. That base is revenue minus opex, and opex barely moves.
  - Tax is paid half a year later, so part of a year's tax change falls in the next year. That is why 2030 tax (−36.5) is a larger share of revenue (−41.4) than in 2028: it includes part of 2029's.
  - PV is the after-tax cash change discounted at 8 % real from 2026.
  - Capex does not change, because the engine keeps the same investment plan in both decks. The cost-deflation variant changes this.
- **Sensitivities are for permanent shifts.** "+$1 Brent ≈ NOK 10 bn" applies to a shift in every year to 2050. The peace deltas are front-loaded (94 % of the PV loss falls in 2027–31), so multiplying the 2028–31 average deltas by these numbers (3.4 × 10 + 2.4 × 28 ≈ NOK 101 bn) would overstate the loss of NOK 59 bn by about 70 %.
- **Cost deflation (illustrative).** Upstream costs tend to follow oil with a lag. The elasticity of ≈ 0.4 used here is judgement, not a cited index. With it, a ≈ 5 % lower Brent means ≈ 2 % lower costs, worth NOK 3 bn. Sanction thresholds for marginal tie-backs are still not modelled: a $3–4 lower Brent for four years rarely changes a decision based on long-term prices.

**What it means**
- **The value effect is small, −4 %.** Revenue falls NOK 60–72 bn a year in 2027–29, but the state takes about 78 % through lower tax, and discounting shrinks the later years. 94 % of the PV loss falls in 2027–31.
- **Gas-heavy fields lose more:** -4.4 % for fields with ≥ 50 % gas in remaining reserves, against -3.5 % for oil-heavy fields.
- **Sensitivities:** +$1/bbl Brent in every year adds ≈ NOK 10 bn; +€1/MWh TTF adds ≈ NOK 28 bn.
- **FX:** the krone typically weakens when oil falls. A 2 % weaker NOK (10.2) recovers more than half of the peace loss in NOK terms.
- **Why one end-state (STEPS 2035) for all paths:** a ceasefire changes who supplies the market for some years, not long-run marginal costs. If peace does lower costs and risk for good, the permanent variant above (−4.7 %) bounds the effect.
- **Not modelled:** sanction thresholds for marginal tie-backs (see above).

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

*Since v4, each range is tied to a named episode where possible; v5 rows added below.*

| Parameter | Used | Range | Episode behind the range |
|---|---|---|---|
| Iran ramp, 2028 average | +1.0 mb/d | 0.5–1.35 (cap: pre-war exports) | 2016 JCPOA: +0.9–1.0 mb/d within 4–5 months, partly from floating storage |
| OPEC+ share of new barrels cut | 30–70 % by price | 30 % / 70 % fixed | 2017: 1.8 mb/d cut at ≈ $50; 2020: 9.7 mb/d at ≈ $20 |
| Shale response per $ below SQ | 0.025 mb/d | 0.025 (2014–16) – 0.045 (2020) | US L48 output vs lagged WTI, both episodes |
| Stock overhang left after one year | 50 % | 30–70 % | 2017–18: OECD surplus took ≈ 2 years to clear |
| Oil-to-gas pass-through | 30 % | 15–45 % | Share of oil-indexed LNG in Asian contracts and spill-over to TTF, 2022–24 |
| Oil price per mb/d | 6 % | 3–10 % (triangular) | Elasticity arithmetic: 3 % (Kilian & Murphy medium-run) to 6 % (short-run); raw 2015 and 2017–18 ratios higher, but include OPEC+ shifts |
| Gas price per bcm | 0.6 % | 0.4–0.8 % | 2019 glut ≈ 0.72 % (upper bound); 2010 megatrains ≈ 0.09 % (lower bound) |
| Russian sanctions relief | +0.5 mb/d | 0.2–0.6 | Spare 0.6–0.7 mb/d (Rystad), much crude already flows to India/China |
| Crisis-regime correlation | 0.95 (escalation only) | 0.75–0.95 | 2022: oil and gas spiked together |

The v3 register follows (ranges there are superseded by the rows above where they differ).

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
- **The EU readmits Russian pipeline gas:** TTF falls a further €3–4/MWh in 2029–31 compared with the peace path, and €5–6 against the market path (35→29, 29→23.4, 25→20.1). The regulation would have to be amended.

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

- Kilian & Murphy (2014), The role of inventories and speculative trading in the global market for crude oil, JAE – https://doi.org/10.1002/jae.2322
- IGU, World LNG Report 2020 (2019 trade growth); Energy Institute Statistical Review (2010 LNG trade) – https://www.igu.org/resources/2020-world-lng-report/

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
- The IEA WEO 2026 STEPS price numbers are used as published summary figures; no table or page reference is given.
- The deflators are Feltverdi's own assumptions (US CPI 3.0 % in 2026, 2.6 % in 2027, easing to 2.0 % by 2031; euro HICP 2.6 % in 2026, then 2.0–2.1 %), not a named forecast.
- The cost-deflation variant uses a judgemental cost elasticity (≈ 0.4) and is illustrative only.

