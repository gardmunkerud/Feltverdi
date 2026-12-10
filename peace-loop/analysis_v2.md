# Peace Scenario – oil and gas prices 2027–2031 (v2)

*Feltverdi Futures page · prepared 10 December 2026 · reproducible: `node peace-loop/model.js` computes every number below; `node peace-loop/build_json.js` writes them to `public/data/futures.json → peace`.*

**What changed since v1 (review_v1, score 5):**
- There is now a year-by-year bridge from volumes to price that sums exactly (sections 4–5).
- The baseline is defined, and only incremental effects are counted (section 3). The Iran baseline is fixed at 0.25 mb/d.
- Every anchor is deflated with stated deflators, and the FX and unit conventions are given (sections 2–3).
- The NCS section is corrected: gas falls more than oil in percentage terms. It now has a deck to 2050 and a probability-weighted path (sections 6–8).
- The bands are calibrated P10/P90 with oil–gas correlation, and named sub-scenarios are added (section 7).
- Analogues are expanded and quantified, and stock rebuilding is an explicit upward driver (section 9).
- Primary sources are used where available, and secondary or unverified numbers are flagged (section 11).

---

## 1. The question and the conventions

**Question.** What happens to Brent and European gas (TTF) prices in 2027–2031 if the war in Ukraine **and** the Middle East conflicts (the 2026 US–Iran war, attacks on Gulf and Red Sea shipping) end in a ceasefire and peace settlement **by the end of 2027**?

**Conventions**

- **Prices:** all prices are **calendar-year averages in real 2025 money**: Brent in USD/bbl, TTF in EUR/MWh.
- **The December 2027 Brent contract:** it trades at about $77 nominal. That is a *point* price and is not comparable with a 2027 annual average.
- **Deflators (2025 = 1):**

  | | 2026 | 2027 | 2028 | 2029 | 2030 | 2031 |
  |---|---|---|---|---|---|---|
  | US CPI | 1.030 | 1.057 | 1.081 | 1.105 | 1.128 | 1.151 |
  | Euro-area HICP | 1.026 | 1.048 | 1.069 | 1.090 | 1.112 | 1.134 |

  These are Feltverdi assumptions: about 3 % US / 2.6 % euro inflation in the 2026 energy-shock year, then about 2–2.6 %, near the central-bank targets.
- **FX and units:**
  - EUR/USD is 1.15 and 1.75 MWh = 1 boe, so €1/MWh = $2.01/boe.
  - 1 MMBtu = 0.2931 MWh.
  - USD/NOK is 10.0.
  - These are the same constants as the site's valuation model (`valuation.js`).
- **Change.** The scenario is a **change from a baseline**. It is not a stand-alone forecast.

## 2. Where we start (December 2026)

| Indicator | Level | Source (type) |
|---|---|---|
| Brent, 2026 average | ≈ $97 nominal = **$94 real 2025**; peak $126 (30 Apr) | EIA STEO Nov 2026 (primary) |
| Brent curve | Jan-27 $94.9, Feb-27 $90.5, Dec-27 ≈ $77 (30 Nov) | ICE settlements via trade press (secondary) |
| Hormuz flows | ≈ 80 % of pre-war (Oct 2026) | Argus / Trading Economics (secondary) |
| Iran | exports ≈ **0.25 mb/d** under US blockade (pre-war ≈ 1.6 mb/d); output 2.48 mb/d (Jul), much of it going to storage | Kpler; OPEC MOMR secondary sources |
| Russia | crude 8.95 mb/d (2026) → 8.6 (2027); spare 0.6–0.7 mb/d; US–Russia "energy ceasefire" since Oct 2026 | Rystad Energy; Al Jazeera, Atlantic Council |
| OPEC+ | UAE left 1 May 2026; 2027 quotas deferred to June 2027 | OGJ 29 Nov 2026 |
| Global oil balance | 2027 surplus ≈ 3.8 mb/d *if Gulf exports normalise*; onshore stocks at decade lows | IEA OMR Nov 2026 |
| TTF | > €100/MWh intraday 28 Oct; €70–80 since | S&P Global, Argus (secondary) |
| EU storage | 61 % full on 6 Dec 2026 (74 % a year earlier) | GIE AGSI via S&P Global |
| Qatar LNG | ≈ 17 % of export capacity destroyed; repairs up to 5 years | QatarEnergy statement via Argus (secondary) |
| LNG losses 2026–30 | ≈ 150 bcm | IEA Global Gas Security Review 2026 |
| EU Russian-gas ban | Regulation (EU) 2026/261 (OJ 2 Feb 2026): short-term LNG from 25 Apr 2026, short-term pipeline from 17 Jun 2026, long-term pipeline from 30 Sep 2027 (1 Nov 2027 at the latest) | EUR-Lex (primary) |

## 3. Baseline: what it contains and how it is built

**Definition.** The conflicts are unresolved but contained, which is the explicit assumption of the World Bank CMO (Oct 2026). The baseline **already includes** five things:
- Hormuz recovers towards full flow during 2027 (this is in the curve and in the IEA surplus).
- Iran stays at about 0.25 mb/d of exports.
- Russia's October 2026 energy ceasefire and the current sanctions continue.
- The EU ban on Russian gas holds.
- Whatever war premium the forward curve still holds.

The peace scenario counts **only what comes on top** of this.

### Oil anchors (USD/bbl)

| Anchor | Year | Nominal | Real 2025 |
|---|---|---|---|
| EIA STEO Nov 2026 | 2027 | 86 | 81.4 |
| World Bank CMO Oct 2026 | 2027 | 79 | 74.7 |
| Brent strip Cal-27, 30 Nov 2026 (≈, from Jan 94.9 / Feb 90.5 / Dec 77) | 2027 | ≈ 83 | 78.5 |
| ECB futures (19 Aug 2026) | 2028 | 73.6 | 68.1 |
| Brent strip Cal-28 (≈, extrapolated from the Dec-27 contract) | 2028 | ≈ 73 | 67.5 |
| IEA WEO 2026 STEPS ($68 in 2025 → $75 in 2035, real), interpolated | 2028 | – | 70.1 |

**Baseline Brent (real 2025):**

| 2027 | 2028 | 2029 | 2030 | 2031 |
|---|---|---|---|---|
| **78** | **68.5** | **70.5** | **71.5** | **72** |

- 2027 and 2028 are the simple averages of the anchors, rounded to 0.5.
- 2029–31 glide to IEA STEPS (70.8 / 71.5 / 72.2).
- The 2028 dip reflects the 2027–28 surplus. The recovery after it follows IEA STEPS, where declining non-OPEC growth tightens the market.
- No separate premium is added on top. The baseline is the anchors, which already embed the market's premium.

### Gas anchors (EUR/MWh)

| Anchor | Year | Nominal | Real 2025 |
|---|---|---|---|
| ECB futures (19 Aug 2026) | 2027 | 43.3 | 41.3 |
| ECB futures (19 Aug 2026) | 2028 | 30.3 | 28.3 |
| National Budget 2027: USD 9.2/MMBtu (= $31.4/MWh ÷ 1.15) | 2028 | 27.3 | 25.5 |
| IEA WEO 2026 STEPS EU import price USD 5.7/MMBtu | 2035 | – | 16.9 |

**Baseline TTF (real 2025):**

| 2027 | 2028 | 2029 | 2030 | 2031 |
|---|---|---|---|---|
| **45** | **31** | **29** | **27** | **25** |

- **2027:** the anchor, plus €4 for storage that is 13 points below last year. The August futures predate the October spike and the weak injection season. *This is judgement.*
- **2028:** the average of the two anchors, plus €4 for Qatar's lost capacity (IEA: 150 bcm lost over 2026–30, about 30 bcm a year, against the August curve). *This is judgement.*
- **2029–31:** a glide of −€2/yr towards the IEA 2035 anchor.

## 4. Oil: from barrels to price

**Method**
- **Price per barrel of imbalance:** each 1 mb/d of net extra supply (≈ 1 % of world supply) lowers Brent by **$4.5/bbl**, about 6 % of a $72 price. This matches short-run supply and demand elasticities of about 0.1 each (Caldara, Cavallo & Iacoviello, JME 2019). With smaller elasticities, as in Kilian & Murphy (2014), the effect is larger.
- **Stock overhang:** half of the previous year's surplus stock overhang remains. S(t) = 0.5·S(t−1) + net(t), and the price effect is −4.5·S(t).
- **Responses:** OPEC+, shale and demand responses are modelled explicitly as volumes. The coefficient is therefore a *short-run* one, so long-run elasticities are not counted twice.

### 4a. Incremental volumes vs baseline (mb/d)

| | 2027 | 2028 | 2029 | 2030 | 2031 | Basis |
|---|---|---|---|---|---|---|
| Iran exports return | 0 | +1.0 | +1.25 | +1.3 | +1.3 | 0.25 → ≈ 1.55 mb/d; blockade lifted early 2028. After JCPOA Implementation Day (Jan 2016), exports doubled to ≈ 2 mb/d in four months (EIA; Wilson Center), so the 2028 average of +1.0 is cautious. |
| Russian sanctions eased | 0 | +0.3 | +0.5 | +0.5 | +0.5 | Spare capacity 0.6–0.7 mb/d (Rystad); fewer refinery strikes. The energy ceasefire is already in the baseline. |
| Gulf: rest of normalisation | +0.1 | +0.3 | +0.1 | 0 | 0 | Insurance and escorts bring the last barrels back earlier than in the baseline. |
| Stock rebuilding (offset) | 0 | −0.3 | −0.2 | 0 | 0 | Strategic and commercial refill after the 2026 draws; the IEA flags decade-low onshore stocks. |
| OPEC+ cuts (offset) | 0 | −0.4 | −0.8 | −0.9 | −0.9 | ≈ 50 % of the gross new barrels, with a half-year lag. Saudi fiscal break-even is well above $80 (IMF), but cohesion is weak without the UAE. |
| Shale / non-OPEC (offset) | 0 | 0 | −0.2 | −0.4 | −0.5 | The new-well break-even is **$66 WTI** (Dallas Fed Energy Survey, Q1 2026). That is ≈ $64 WTI ≈ $68 Brent in real 2025, above the peace path for 2028–30. The 12–18-month lag and the size follow 2015–16, when US output fell ≈ 1 mb/d. |
| Demand (offset) | −0.05 | −0.15 | −0.25 | −0.3 | −0.3 | Price response plus reconstruction; 2026 electrification is not reversed. |
| **Net extra supply** | **0.05** | **0.75** | **0.40** | **0.20** | **0.10** | |
| **Overhang S(t)** | **0.05** | **0.78** | **0.79** | **0.59** | **0.40** | |

### 4b. Price bridge (USD/bbl, real 2025)

| | 2027 | 2028 | 2029 | 2030 | 2031 |
|---|---|---|---|---|---|
| Baseline | 78.0 | 68.5 | 70.5 | 71.5 | 72.0 |
| War premium removed (incremental to baseline) | −1.5 | −4.0 | −3.0 | −2.0 | −1.5 |
| Freight and insurance (Brent vs delivered Gulf crude) | 0.0 | −1.0 | −1.0 | −0.5 | −0.5 |
| Volume (−4.5 × S(t)) | −0.2 | −3.5 | −3.5 | −2.7 | −1.8 |
| **Sum of drivers** | **−1.7** | **−8.5** | **−7.5** | **−5.2** | **−3.8** |
| **Peace (central)** | **76.3** | **60.0** | **63.0** | **66.3** | **68.2** |

**Why the premium effect is this size.** Goldman put the total war premium above $20 at the April 2026 peak. By December the Cal-27 strip (≈ $78.5 real) sits only ≈ $7 above Goldman's "Hormuz open" case ($75 nominal ≈ $71 real), so the premium still in the baseline is about $5–7 in 2027–28, smaller by 2029–31.
- **2027:** peace removes only ≈ $1.5, because the settlement comes at year-end and the market anticipates it only in Q4.
- **2028:** it removes ≈ $4, about 60–80 % of what is left. The rest is a "peace may fail" premium.

**Why $60 in 2028 is not too low.**
- It is below the full-cycle cost of new shale wells (≈ $68 Brent real), but well above the ≈ $40 operating cost of existing wells. A price can sit below full-cycle cost for one to two years: this happened in 2015–16 and 2020. That is exactly what triggers the 2029–31 recovery in the table.
- It is close to the low end of OPEC+ tolerance, which is why the central case assumes OPEC+ cuts.

## 5. Gas: from LNG to price

**Method**
- **Price per bcm of LNG:** each 1 bcm/yr of extra LNG reaching the global market lowers TTF by **€0.25/MWh in 2027–28**, falling to **€0.20 / €0.175 / €0.15 in 2029 / 2030 / 2031**. The supply curve flattens as the US and Qatar LNG wave arrives.
- **Elasticity framework:** 10 bcm (≈ 1.7 % of LNG trade of ≈ 600 bcm) lowers TTF by €1.5–2.5, about 5–8 % of €31. That is the same framework as for oil: about 4–5 % price per 1 % of supply.
- **Oil link:** about 30 % of the Asian oil-indexed LNG price change (slope 12.5 % of Brent) passes through to TTF. That gives 0.125 × 0.3 × 3.412 / 1.15 = **€0.111/MWh per $1/bbl** of Brent change.

### 5a. Incremental LNG vs baseline (bcm/yr)

| | 2027 | 2028 | 2029 | 2030 | 2031 | Basis |
|---|---|---|---|---|---|---|
| Qatar repairs faster | 0 | +4 | +10 | +10 | +6 | Peace lets QatarEnergy rebuild the 17 % and keep North Field East (32 Mt/y) on schedule. The baseline catches up by 2031–32. |
| Russian LNG to Asia | 0 | +2 | +7 | +10 | +12 | US sanctions relief for Arctic LNG 2 (≈ 27 bcm capacity) frees US and Qatari cargoes for Europe. Russian gas stays out of the EU (Reg. 2026/261). |
| Shorter voyages | +1 | +3 | +2 | 0 | 0 | Open Red Sea and Hormuz: higher effective fleet capacity. |
| EU storage refilled faster (offset) | 0 | −2 | 0 | 0 | 0 | After 61 % in Dec 2026, Europe buys more when it is cheaper. |
| Demand (offset) | 0 | −2 | −4 | −5 | −5 | Asian coal-to-gas switching, EU industry. |
| **Net** | **1** | **5** | **15** | **15** | **13** | |

### 5b. Price bridge (EUR/MWh, real 2025)

| | 2027 | 2028 | 2029 | 2030 | 2031 |
|---|---|---|---|---|---|
| Baseline | 45.0 | 31.0 | 29.0 | 27.0 | 25.0 |
| Risk premium (Hormuz LNG, infrastructure attacks, winter risk) | −1.0 | −2.5 | −1.5 | −1.0 | −1.0 |
| Volume (net LNG × coefficient) | −0.2 | −1.2 | −3.0 | −2.6 | −1.9 |
| Oil link (0.111 × ΔBrent) | −0.2 | −0.9 | −0.8 | −0.6 | −0.4 |
| **Sum of drivers** | **−1.4** | **−4.6** | **−5.3** | **−4.2** | **−3.3** |
| **Peace (central)** | **43.6** | **26.4** | **23.7** | **22.8** | **21.7** |

**Why gas falls little in 2027.** The binding constraint is refilling European storage from 61 % and Qatar's physical damage. A ceasefire signed at the end of 2027 fixes neither during 2027.

## 6. Results

| | 2027 | 2028 | 2029 | 2030 | 2031 | 2028–31 average |
|---|---|---|---|---|---|---|
| Brent baseline | 78 | 68.5 | 70.5 | 71.5 | 72 | 70.6 |
| **Brent peace** | **76.3** | **60.0** | **63.0** | **66.3** | **68.2** | **64.4 (−8.8 %)** |
| Brent P10 / P90 (given peace) | 63 / 92 | 45 / 80 | 46 / 87 | 47 / 94 | 48 / 98 | |
| Brent probability-weighted | 77.3 | 64.7 | 67.1 | 69.0 | 70.1 | 67.7 |
| TTF baseline | 45 | 31 | 29 | 27 | 25 | 28.0 |
| **TTF peace** | **43.6** | **26.4** | **23.7** | **22.8** | **21.7** | **23.7 (−15.5 %)** |
| TTF P10 / P90 (given peace) | 32 / 60 | 18 / 40 | 15 / 37 | 15 / 36 | 14 / 34 | |
| TTF probability-weighted | 44.4 | 29.0 | 26.6 | 25.1 | 23.5 | 26.1 |

**In USD/boe for comparison with oil:** the peace TTF 2028–31 average of €23.7 equals $47.6/boe. The baseline average of €28 equals $56.4/boe.

## 7. Uncertainty

### Bands: P10/P90 of the annual average, conditional on peace

The bands are log-normal around the central path.

| | 2027 | 2028 | 2029 | 2030 | 2031 |
|---|---|---|---|---|---|
| σ Brent | 0.15 | 0.22 | 0.25 | 0.27 | 0.28 |
| σ TTF | 0.25 | 0.32 | 0.34 | 0.35 | 0.36 |

- **What the bands capture:** baseline uncertainty and driver uncertainty together. For Brent this is ±28 % in 2028, widening to ±36 % in 2031. For TTF it is ±41 % widening to ±46 %.
- **Calibration:**
  - Long-dated option-implied volatility is roughly 25–30 % for Brent and higher for TTF. This is an assumption, typical for 2–5-year tenors.
  - Mean reversion, and the fact that annual averages are less volatile than point prices, narrow the bands.
  - The bands are cross-checked against the ±30 % or more errors that EIA reports for 3–5-year price projections in its AEO Retrospective Review.
- **This replaces v1's narrow ad-hoc bands.** The P90 is now above the baseline, as it should be: peace removes a premium, but it does not remove price risk.
- **Correlation:** oil and gas annual log-changes are assumed correlated at ρ ≈ 0.5, through the oil link and LNG competition. A joint "both at P10" outcome has a probability of about 3 %, against 1 % if they were independent.

### Partial peace, timing and named cases

| Case | Probability | ΔBrent 2027…2031 | ΔTTF 2027…2031 | Avg Δ 2028–31 (Brent / TTF) |
|---|---|---|---|---|
| Full peace by end-2027 (central) | 25 % | −1.7 / −8.5 / −7.5 / −5.2 / −3.8 | −1.4 / −4.6 / −5.3 / −4.2 / −3.3 | −6.3 / −4.4 |
| Middle East only | 20 % | −1.3 / −6.9 / −6.3 / −4.9 / −4.1 | −0.9 / −3.2 / −3.5 / −2.3 / −1.5 | −5.6 / −2.6 |
| Ukraine only | 20 % | −0.3 / −1.4 / −1.4 / −1.1 / −0.8 | −0.4 / −1.2 / −1.8 / −1.8 / −1.9 | −1.2 / −1.7 |
| No peace (baseline) | 35 % | 0 | 0 | 0 / 0 |
| Peace one year later (end-2028) | – | −0.8 / −3.1 / −8.5 / −7.5 / −5.2 | −0.7 / −2.0 / −4.6 / −5.3 / −4.2 | −6.1 / −4.0 |
| Peace + OPEC+ price war (no cuts, extra barrels) | – | Brent 76.3 / 57.3 / 56.2 / 57.6 / 59.3 | – | −13.0 / – |
| Peace + Russian pipeline gas partly back (15–20 bcm from 2029) | – | – | TTF 43.6 / 26.4 / 20.7 / 19.3 / 18.7 | – / −6.7 |
| Peace + firm OPEC+ and strong demand/restocking | – | Brent 76.9 / 63.4 / 67.3 / 71.0 / 72.1 | TTF 44.0 / 27.9 / 25.1 / 23.9 / 22.7 | −2.2 / −3.1 |

**Notes on the cases**
- **Middle East only:**
  - What it includes: Iran, the Gulf, freight, 70 % of the premium, and the Qatar and shipping gas effects.
  - OPEC+ and shale offsets are scaled down (×0.6) because the shock is smaller.
- **Ukraine only:**
  - What it includes: Russian barrels, 30 % of the premium, Arctic LNG 2, and 40 % of the gas premium.
  - The effect is small because the energy ceasefire is already priced. In December 2025 the same news moved Brent much more, because the market was looser and nothing was priced in.
- **Probabilities:** these are Feltverdi's judgement. Full settlement in both regions within 12 months is demanding, and partial outcomes are more likely. The total probability of some peace is 65 %.

## 8. What it means for the Norwegian shelf

1. **Gas falls more than oil in percentage terms.** Over 2028–31 TTF falls −15.5 % and Brent −8.8 %, so **gas-heavy fields lose most**. v1 said the opposite, which was wrong.
   - Norwegian gas is sold at hub prices (TTF, NBP, THE). The netback is hub minus Gassco transport tariffs, about $2/boe or €1/MWh, which is the site's `GAS_TARIFF`. The TTF change therefore passes through almost one-for-one.
   - The EU ban on Russian gas keeps volumes for Norwegian gas, but it does not protect the price.
2. **Shelf value on the Futures page.** The page uses a flat real price equal to each path's 2028–31 average, all other model settings unchanged:

   | Path | Brent | Gas | Shelf value | vs baseline |
   |---|---|---|---|---|
   | Baseline | $71 | $56/boe | NOK 1.22 tn | – |
   | **Peace** | **$64** | **$48/boe** | **NOK 1.03 tn** | **−16 %** |
   | Probability-weighted | $68 | $52/boe | NOK 1.13 tn | −7 % |

   The flat-price method overstates the effect a little, because the peace gap closes by 2035 (see the deck below).
3. **The 78 % marginal tax rate cushions the loss for owners.** With 22 % corporate tax plus 56 % special tax and full cost deductions, the state bears most of the revenue change.
4. **Long-run deck for valuation (real 2025).** After 2031 the baseline glides to IEA STEPS 2035, and the peace gap halves each year. From 2035 the two paths are equal and flat to 2050: peace does not change long-run marginal cost.

   | | 2031 | 2032 | 2033 | 2034 | 2035–2050 |
   |---|---|---|---|---|---|
   | Brent baseline | 72 | 72.8 | 73.5 | 74.3 | 75 |
   | Brent peace | 68.2 | 70.9 | 72.6 | 73.8 | 75 |
   | TTF baseline (€/MWh) | 25 | 23 | 21 | 19 | 17 |
   | TTF peace (€/MWh) | 21.7 | 21.4 | 20.2 | 18.6 | 17 |

   **Exception:** a permanent return of Russian pipeline gas to the EU would lower long-run TTF by €2–3/MWh.

## 9. Historical analogues and what they imply

| Event | What happened | Implication here |
|---|---|---|
| 1991 Gulf War | WTI fell from ≈ $32 to $21 on 17 Jan 1991 when the air campaign succeeded (Dallas Fed) | The premium can vanish in a day, but here peace comes gradually and much is priced in, so the 2027 effect is only −$1.5. |
| 2003 Iraq | Brent fell from ≈ $34 (late Feb) to ≈ $25 when the war started in March (−25 %) | The premium goes when the outcome becomes clear, not when barrels arrive. The premium effect peaks in 2028, before the volume effect. |
| 2016 JCPOA | Iran's exports doubled to ≈ 2 mb/d by May 2016, four months after Implementation Day (EIA; Wilson Center) | Iran can ramp fast. The 2028 average of +1.0 mb/d is cautious, and upside risk is in the low case. |
| 1986 | Saudi Arabia abandoned price defence; Brent averaged $27.6 (1985) → $14.4 (1986) (Energy Institute) | An OPEC+ price war is the low case, not the central one. OPEC+ fiscal needs are much higher today. |
| 1998 | Iraqi oil-for-food barrels plus higher OPEC quotas met weak Asian demand; Brent averaged $12.7 (−34 %) | Sanctioned barrels returning into a loose market cause big falls, which is the 2027–28 set-up. Hence the largest effect is in 2028. |
| 2014–16 | Brent $99 (2014) → $52 (2015) → $44 (2016); US crude output fell ≈ 1 mb/d from mid-2015 to late 2016 | Shale responds with a 12–18-month lag, so the non-OPEC offset starts in 2029. |
| 2022–23 gas | TTF peaked at €339/MWh (26 Aug 2022), then averaged ≈ €41 in 2023 as LNG imports rose and EU demand fell ≈ 15 % | Gas prices fall fast once volume arrives, but storage must be refilled first. Hence a small 2027 effect and a larger one in 2028–29. |
| Dec 2025 | Brent fell below $60 on Russia–Ukraine deal hopes (S&P Global) | Russia alone can move prices in a loose market. Today the energy ceasefire is already priced, so "Ukraine only" gives just −$1.2. |

**Counter-evidence and upward forces in the central case:**
- stock rebuilding (−0.3 / −0.2 mb/d in 2028–29)
- OPEC+ cuts
- the shale response
- faster EU storage refill
- residual premium (the 2028 premium removal is only about 60–80 % of what is left)

## 10. Risks

- **Peace fails or is partial:** back to the baseline or higher (Goldman's risk case: ≈ $100 in 2027). This is captured in the probability-weighted path.
- **OPEC+ without the UAE splits into a price war:** Brent ≈ $56–59 in 2029–31 (case table).
- **The 2027 surplus proves to be "on paper"** because stocks are at decade lows. The price fall then comes later (see the 12-month slip case).
- **EU politics readmits Russian pipeline gas:** −€3–6/MWh from 2029 (case table). The regulation would need to be amended.
- **Model risk:** the price-per-barrel coefficient ($4.5 per mb/d) is the key parameter.
  - At $3 per mb/d the 2028 effect is −7.3. At $6 per mb/d it is −9.7.
  - For gas, ±25 % on the coefficient moves the 2029 effect by ±€0.8.

## 11. Sources

**Primary**
- EIA, Short-Term Energy Outlook, November 2026 – https://www.eia.gov/outlooks/steo/report/global_oil.php
- IEA, Oil Market Report, November 2026 – https://www.iea.org/reports/oil-market-report-november-2026
- IEA, Global Gas Security Review 2026 – https://www.iea.org/reports/global-gas-security-review-2026
- IEA, World Energy Outlook 2026 (STEPS) – https://www.iea.org/reports/world-energy-outlook-2026
- World Bank, Commodity Markets Outlook, October 2026 – https://www.worldbank.org/en/news/press-release/2026/10/28/commodity-markets-outlook-october-2026
- ECB staff macroeconomic projections, September 2026 (futures as of 19 Aug 2026) – https://www.ecb.europa.eu/press/projections/html/ecb.projections202609_ecbstaff~8e340fc69d.en.html
- Meld. St. 1 (2026–2027) Nasjonalbudsjettet 2027 – https://www.regjeringen.no/no/dokumenter/meld.-st.-1-20262027/id3175768/
- Regulation (EU) 2026/261 on phasing out Russian natural gas imports – https://eur-lex.europa.eu/eli/reg/2026/261/oj/eng
- Dallas Fed Energy Survey, Q1 2026 (new-well break-even $66 WTI) – https://www.dallasfed.org/research/surveys/des/2026/2601
- EIA Today in Energy, Iran after sanctions relief (2016) – https://www.eia.gov/todayinenergy/detail.php?id=24592
- EIA, AEO Retrospective Review – https://www.eia.gov/outlooks/aeo/retrospective/
- Energy Institute, Statistical Review of World Energy (historical Brent) – https://www.energyinst.org/statistical-review
- Dallas Fed, 1991 review of oil markets – https://www.dallasfed.org/~/media/documents/research/swe/1991/swe9102a.pdf
- Caldara, Cavallo & Iacoviello (2019), "Oil price elasticities and oil price fluctuations", Journal of Monetary Economics – https://doi.org/10.1016/j.jmoneco.2018.08.004
- Kilian & Murphy (2014), "The role of inventories and speculative trading in the global market for crude oil", Journal of Applied Econometrics

**Analysts and research**
- Rystad Energy, Russia crude production – https://www.rystadenergy.com/news/russia-crude-production-constraint
- Goldman Sachs, How will the Iran conflict impact oil prices – https://www.goldmansachs.com/insights/articles/how-will-the-iran-conflict-impact-oil-prices
- Wilson Center, Iran's nuclear deal one year on – https://wilsoncenter.org/article/year-irans-nuclear-deal-helping-its-economy-not-much-some-hoped

**News and trade press (secondary: figures to verify against primary data)**
- S&P Global, What a Russia–Ukraine peace deal could mean for oil markets – https://www.spglobal.com/energy/en/news-research/latest-news/crude-oil/121625-factbox-what-a-russia-ukraine-peace-deal-could-mean-for-oil-markets
- OGJ, OPEC+ defers 2027 output decision – https://www.ogj.com/general-interest/economics-markets/news/55421942/opec-defers-2027-output-decision-amid-production-capacity-disputes
- Argus, TTF drops on Iran's offer to reopen Hormuz – https://www.argusmedia.com/en/news-and-insights/latest-market-news/2881277-ttf-drops-to-eu70-mwh-on-iran-s-offer-to-reopen-hormuz
- Al Jazeera, "Energy ceasefire" – https://www.aljazeera.com/news/2026/10/12/energy-ceasefire-whats-behind-trumps-love-hate-ties-to-russian-oil
- Brent curve levels (Crux Investor, Commodity Board), Hormuz flow share (Trading Economics), Qatar damage (QatarEnergy via Argus), Iran exports (Kpler via press): secondary, used only for the starting point.

**Judgement items** (Feltverdi, stated as such): the deflators, the gas storage and Qatar baseline adjustments, the price coefficients, the driver volumes, the probabilities and the band widths.
