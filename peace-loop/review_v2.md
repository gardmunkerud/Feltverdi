# Review v2

**Score: 6/10**

(Bar: 9 = publishable by a professional research desk with only cosmetic edits. This is a transparent, reproducible, well-structured piece of work. The arithmetic is clean. The causal structure and the baseline construction are not yet at desk standard.)

## Strengths

- **Reproducibility and bridge arithmetic.** I ran `node peace-loop/model.js`. Every table in the markdown (4a, 4b, 5a, 5b, section 6, the case table, the long-run deck) matches the model output. I recomputed these by hand and they agree.
  - Oil: net volumes 0.05 / 0.75 / 0.40 / 0.20 / 0.10. Overhang S = 0.05 / 0.775 / 0.79 / 0.595 / 0.40. Price effect −4.5·S = −0.2 / −3.5 / −3.5 / −2.7 / −1.8. Driver sums −1.7 / −8.5 / −7.5 / −5.2 / −3.8.
  - Gas: net 1 / 5 / 15 / 15 / 13 bcm. Oil link 0.125·0.3·3.412/1.15 = 0.111 €/MWh per $/bbl. Driver sums −1.4 / −4.6 / −5.3 / −4.2 / −3.3.
  - Averages and unit conversions: −8.8 % and −15.5 % for 2028–31, and €23.7/MWh = $47.6/boe.
- **Baseline definition.** Only incremental effects are counted. The baseline is "conflicts unresolved but contained", tied to the World Bank CMO wording. The v1 problem of mixing levels with deltas is gone. The Iran 0.25 mb/d baseline is explicit.
- **Real-versus-nominal discipline.** Deflators, FX and unit constants are stated. The anchor deflation reproduces (81.4, 74.7, 68.1, 41.3, 28.3, 25.5). The point-versus-average warning on the Dec-27 contract is good practice.
- **Driver decomposition.** Premium, freight and volume are separated for oil. Each volume line has a stated basis and an explicit offset (OPEC+, shale, demand, restocking). The shale lag is tied to the 2015–16 experience. The Dallas Fed break-even of $66 WTI is a good primary cross-check on the floor.
- **Sub-scenarios and probability weights.** There are partial-peace cases (ME-only, Ukraine-only), a timing slip and four named cases. The probability-weighted path is the right object for valuation. The "Ukraine only is small because already priced" argument is sensible.
- **Historical analogues.** Eight analogues with quantified outcomes. The 1986 and 1998 cases (price crash when sanctioned or OPEC barrels meet a loose market) and 2014–16 are used to shape timing. The spot-checkable figures are right: 1991 WTI $32 to $21, 1986 Brent $27.6 to $14.4, 1998 about $12.7, TTF peak €339 on 26 Aug 2022, 2023 average about €41.
- **Sourcing discipline.** Primary, analyst and secondary sources are tiered. Judgement items are listed explicitly, which is rare and good. The EU Regulation 2026/261 timeline is stated with dates.
- **Valuation hooks.** There is a long-run deck to 2050 with convergence by 2035. The gas netback treatment (hub minus the Gassco tariff) is right, and it correctly reverses the v1 claim that oil falls more than gas.

## Weaknesses (ranked, most important first)

1. **The baseline is the market curve, but the "no peace" probability weight treats it as a no-peace world. This is a logical inconsistency.**
   - A forward or consensus anchor (EIA, World Bank, ECB futures, the Brent strip) is already a probability-weighted expectation. It includes some chance of peace and some chance of escalation.
   - The paper defines "baseline = conflicts unresolved but contained" and assigns it a 35 % weight as "No peace".
   - It also subtracts a "war premium" from that same baseline.
   - Escalation or relapse (Hormuz re-closure, a Russia–NATO incident) has no branch in the probability tree. The "No peace" case has ΔBrent = 0 by construction.
   - Result: the probability-weighted path (67.7 for 2028–31) is not a true expected value. The tree is asymmetric, with downside branches only, and the central baseline is not a clearly defined state of the world. Section 10 mentions the "peace fails → higher" risk, but it is not in the numbers.
2. **The 2028 war-premium deduction (−$4) is not consistent with the paper's own baseline.**
   - Section 4b says the premium still in the baseline is "$5–7 in 2027–28". That estimate is drawn from the Cal-27 strip ($78.5 real) against Goldman's Hormuz-open case ($71 real).
   - The 2028 baseline is $68.5 real. That is already below Goldman's Hormuz-open $71. It is an average of a stale August ECB futures figure, an extrapolated "≈" Cal-28, and the IEA STEPS interpolation, which by construction has no war premium.
   - So 2028 has roughly zero identifiable premium left, yet −$4 is removed.
   - This is possible double-counting of the volume effect, since the Iran barrels are the same thing that removes the premium. It is also the largest single non-volume item in the headline $60 for 2028. The "60–80 % of what is left" justification contradicts the 2028 anchor arithmetic.
3. **The baseline anchors are stale or invented, and they are mixed in vintage.**
   - ECB futures are dated 19 Aug 2026. That predates the 28 Oct TTF spike and is 3.5 months old.
   - The Cal-27 Brent "≈ $83" does not follow from the three points given. The mean of Jan 94.9, Feb 90.5 and Dec 77 is about 87.5, and they are not evenly representative of the year. It is a judgemental interpolation.
   - Cal-28 "≈ $73, extrapolated from the Dec-27 contract" is an extrapolation, not an observation. Two of the three 2028 oil anchors are therefore not independent market data.
   - For gas, spot is €70–80 now, but the Cal-27 baseline is €45 real (about €47 nominal). That is 35–40 % below spot and is built from an August futures price plus a judgemental +€4.
   - The current TTF Cal-27 and Cal-28 settlement should be used. If it is above €55, the 2027 gas baseline and the whole gas bridge shift up.
   - The IEA STEPS price path ($68 to $75) is a policy-scenario assumption, not a market forecast. It is used as a 2028 anchor and as the 2029–31 glide target, with no discussion of its status.
4. **Internal inconsistency between the gas baseline adjustments and the gas price coefficient.**
   - The 2028 baseline adds +€4 for about 30 bcm/yr of lost LNG (IEA 150 bcm over 5 years). That implies about €0.13/bcm.
   - The bridge then uses €0.25/bcm in 2028.
   - The same volume is priced at two different slopes in the same year. Either the +€4 is too low or the 0.25 coefficient is too high.
   - The 17 % Qatari capacity loss is about 13 Mt/yr or about 18 bcm/yr, not 30, so the 150 bcm figure needs reconciling with the Qatar line.
5. **Several gas drivers are not clearly caused by peace.**
   - "Qatar repairs faster" (+10 bcm in 2029–30, over half of the entire stated loss) depends on equipment lead times, not on a ceasefire. The mechanism is thin, and the case is assumed rather than argued.
   - "Russian LNG to Asia +12 bcm from sanctions relief on Arctic LNG 2" ignores the fact that sanctioned Arctic LNG 2 cargoes already reach Chinese buyers. The incremental volume is the part that is currently stranded, and this is not quantified. The chain "frees US and Qatari cargoes for Europe" is asserted.
   - Gas volumes of 15 bcm have a direct price effect of only −€3.0, while the premium and oil-link lines are equally important. The gas bridge is the weakest part of the paper in causal terms.
6. **The oil price-per-barrel coefficient conflates different mechanisms.**
   - $4.5 per mb/d is derived from short-run elasticities of about 0.1 (Caldara et al.). It is applied to a stock S(t) that persists for years, in a market with a baseline surplus of 3.8 mb/d.
   - In a surplus market the price is floored by the cost curve (shale, OPEC+ tolerance), so a linear coefficient is not valid. The paper discusses the floor qualitatively but does not build it into the model.
   - The coefficient is "short-run", yet the OPEC+ and shale responses are also modelled in volumes. This is described as not double-counting, but the stock decay of 0.5 is an unsourced parameter that directly drives 2029–30. No empirical basis is given.
   - The sensitivity (at $3 and $6, the 2028 effect is −7.3 and −9.7) covers the coefficient only and does not cover the driver volumes, which are the larger uncertainty.
7. **The uncertainty bands are asserted, not derived.**
   - The σ values of 0.15–0.28 (Brent) and 0.25–0.36 (TTF) are described as calibrated. They are in fact chosen.
   - Implied volatility of 25–30 % over a 2-year horizon would give σ of about 0.38 or more. The paper argues for narrowing through mean reversion and averaging, but gives no number.
   - The P10 for 2028 is $45. The OPEC+ price-war case gives $57, so the stated P10 is much deeper than the named downside case. The relationship between the named cases and the percentile bands is not explained.
   - The band is described as covering "baseline and driver uncertainty together", but is applied around the peace path, not the weighted path.
   - The 3 % joint-tail figure and the ρ ≈ 0.5 value are not sourced.
   - Bands are applied separately to each year, so they cannot be used for path-dependent valuation (every year at P10 is not a P10 path).
8. **The NCS section is thin and partly outside the reproducible chain.**
   - The shelf-value table (NOK 1.22 / 1.03 / 1.13 tn) is hard-coded in the markdown. It does not come from `model.js`, and it is not in `futures.json → peace`, so it cannot be reproduced from the pipeline. I could not find it in `build_json.js`.
   - The table uses flat prices (Brent $71, gas $56/boe) to 2050. These contradict the paper's own deck in the same section, which converges to $75 and €17/MWh (about $34/boe) by 2035. A flat €28/MWh gas price for 25 years is far above the stated baseline long-run, and it makes both the level and the delta questionable.
   - "Overstates a little" is not quantified. It could be large, because the gas gap closes by 2035.
   - It is unclear whether the values are pre-tax or post-tax. The statement "state bears most" sits next to a 16 % value drop with no reconciliation.
   - FX is held at USD/NOK 10.0. NOK typically weakens when oil falls, which partly offsets a USD price drop, so peace would not be neutral for FX.
   - Nothing is said about service-cost deflation, investment sanctioning thresholds, or which field types (gas-heavy versus late-life oil) are most exposed.
9. **Minor numerical and textual inconsistencies.**
   - Section 10 and `futures.json` risks say Russian pipeline gas returning would pull TTF down "−€3–6/MWh from 2029". The case table gives −3.0 / −3.5 / −3.0 versus the peace path. The −€6 appears only versus baseline. State the reference.
   - The text says "−16 %" in the JSON NCS note (TTF average) while the same figure, −16 %, is the shelf-value decline in the table. The coincidence is confusing.
   - The "+4" adjustments in the baseline are described as judgement but appear as hard-coded constants in the model.
   - The 2027 net oil volume prints as 0.05 in the markdown and 0.1 in model output (rounding to one decimal). This is cosmetic.
   - The JCPOA analogue says exports "doubled". Pre-JCPOA exports were about 1.1 mb/d, and the post-deal level was about 2.0 mb/d. That is closer to +0.9, so "doubled" is a mild overstatement.
10. **Sources.**
   - Dating is current (Nov 2026 EIA and IEA, Oct 2026 World Bank), which is good.
   - Weaknesses: key starting-point facts (Iran exports, Hormuz flow share, curve levels, Qatar damage) rest on secondary sources. The IEA WEO 2026 STEPS price numbers and the Dallas Fed figures could not be independently checked by me, because they postdate my knowledge. Peer-reviewed elasticity work is used to support a number that the paper then sets by judgement. Kilian & Murphy is cited without a figure. No OIES, Rystad or Wood Mackenzie view on LNG supply is used for the gas volumes.
   - Several URLs are listed as sources without a retrieval date or a quoted figure.

## Concrete improvements required to reach 9 (numbered, actionable)

1. **Fix the probability tree and the definition of the baseline.** Either (a) define the baseline as the market-implied expectation and add an explicit escalation or relapse branch with an upside price delta, so that the weighted path equals the baseline by construction (a martingale check), or (b) define a separate "contained status quo" state and show how the curve decomposes into it plus peace and escalation. Show the check numerically.
2. **Rebuild the 2028 premium line from the baseline.** Show, year by year, how much war premium each baseline anchor contains. The IEA STEPS anchor has none. Then cap the premium removal at what is actually in the baseline. Reconcile it with Goldman's $71 real "Hormuz open" figure. If the premium in 2028 is near zero, the 2028 peace price rises toward $63–64. Quantify and update.
3. **Refresh and de-risk the anchors.**
   - Replace the ECB August futures with the settlement curve of early December 2026 for both Brent and TTF (Cal-27, Cal-28 and Cal-29 if traded).
   - Replace "≈" figures with actual settlements and state the date.
   - Remove the +€4 judgemental top-ups, or derive them using the same coefficient as the bridge.
   - Explain why the 2027 TTF baseline is 35–40 % below the current spot.
   - State that IEA STEPS is a policy scenario and explain why it is an appropriate anchor, or substitute a market-based one.
4. **Make the gas bridge physically grounded and self-consistent.**
   - Use one price-per-bcm coefficient for the baseline adjustment and the bridge, or explain the difference.
   - Reconcile 17 % of Qatari capacity (about 18 bcm) with the 150 bcm figure.
   - For each gas driver, give a physical basis tied to a source (QatarEnergy repair schedule, Arctic LNG 2 cargo history in 2025–26, the US and Qatar new-capacity timetable with commissioning dates). Show why peace changes it.
   - Net out the Arctic LNG 2 volume already going to China.
   - Show a global LNG balance (supply, demand, spare capacity) for 2027–31 so that the coefficient can be checked against a supply-curve view.
5. **Make the oil price response non-linear and sourced.** Add a cost-curve floor (shale full-cycle cost, OPEC+ fiscal tolerance), or at least show the price path with a floor clamp. Source the stock-decay parameter of 0.5 from history, for example 2015–16 or 2020. Run a sensitivity on the driver volumes (Iran ramp ±0.5 mb/d, OPEC+ offset 30–70 %, shale response timing), and show a tornado chart or table of the 2028–31 average.
6. **Derive the bands properly.** Use a stated approach: the historical error distribution of the EIA or the World Bank 3–5-year forecast, or an options-implied volatility scaled by horizon, and report the numbers. Show the empirical coverage if possible. Relate the named cases (price war, firm OPEC+) to percentiles (for example, the price-war case is about P25). Provide a mean and a P10/P50/P90 for the probability-weighted path, which is the one that gets used in valuations, not only for the peace path.
7. **Put the NCS valuation into the reproducible pipeline and fix its price inputs.**
   - Run `valuation.js` with the year-by-year path (peace, baseline, weighted) including the long-run deck, not flat averages.
   - Write the shelf values into `futures.json` and generate the markdown from the model output.
   - State pre-tax or post-tax, the discount rate, and the USD/NOK path.
   - Add the split by oil and gas and the sensitivity of NOK value per $1/bbl and per €1/MWh.
   - Add an FX offset case and a cost-deflation case.
8. **Tighten the analogue section.**
   - Add one or two analogues for sanctions-relief and gas (the 2009 LNG glut, the 2019–20 gas glut) and a post-conflict normalisation case (Iraq 2003–04).
   - Correct the JCPOA wording (about +0.9 mb/d in four months) and state that Iran ramps from a different base now (damaged infrastructure, storage drawdown).
   - For each analogue, state what the central case would look like if it were applied directly, so the reader can compare.
9. **Clean up the consistency issues.** Align the "−€3–6" text with the case table. Use one reference (peace or baseline) for every delta. Remove the coincident "−16 %" wording, document every hard-coded judgement constant (the premium vectors, the freight vector, the gas premium vector) in a single "judgement register" with a low and high value, and report the 2027 net oil volume as 0.05, not 0.1.
10. **Upgrade the sourcing.** Add retrieval dates and quoted figures for each primary source. Reduce reliance on trade press for starting facts (use IEA OMR for Iran and Hormuz flows, GIIGNL and IEA gas reports for LNG, OPEC MOMR for Iran). Add at least one independent bank or agency view on the 2028 price in a peace case (a Goldman, JP Morgan or IEA scenario, not only the Hormuz-open point), and compare the paper's $60 explicitly.

## Consistency checks (markdown vs model vs futures.json)

| Check | Result |
|---|---|
| Baseline Brent 78 / 68.5 / 70.5 / 71.5 / 72 (md, model, json) | Consistent. Rebuilt from anchors: 2027 mean of (81.4, 74.7, 78.5) = 78.2, rounded to 78; 2028 mean of (68.1, 67.5, 70.1) = 68.57, rounded to 68.5. 2029–31 are hard-coded in the model as the glide. |
| Baseline TTF 45 / 31 / 29 / 27 / 25 | Consistent. 2027 is 41.3 + 4 = 45.3, rounded to 45. 2028 is (28.3 + 25.5)/2 + 4 = 30.9, rounded to 31. The +4 values are hard-coded judgement. 2029–31 are hard-coded. |
| Oil bridge sums (−1.7 / −8.5 / −7.5 / −5.2 / −3.8) | Consistent. I recomputed premium + freight + volume. |
| Peace Brent 76.3 / 60.0 / 63.0 / 66.3 / 68.2 | Consistent across md, model and json. |
| Gas bridge sums and peace TTF 43.6 / 26.4 / 23.7 / 22.8 / 21.7 | Consistent. |
| Overhang S(t) and net volumes | Consistent. Net 2027 is 0.05 in the markdown and rounds to 0.1 in model output (cosmetic). |
| Bands P10/P90 (Brent 63/92 ... 48/98; TTF 32/60 ... 14/34) | Consistent with exp(±1.2816·σ) around the peace path. The "±28 % / ±36 %" and "±41 % / ±46 %" descriptions match 1.2816·σ. |
| Weighted Brent 77.3 / 64.7 / 67.1 / 69.0 / 70.1; TTF 44.4 / 29.0 / 26.6 / 25.1 / 23.5 | Consistent. I recomputed Brent 2028: 68.5 − 2.125 − 1.38 − 0.28 = 64.7. |
| 2028–31 averages (−8.8 %, −15.5 %, $47.6/boe, $56.4/boe) | Consistent. |
| Case table (ME-only, UA-only, slip, price war, pipeline, firm) | Consistent with the model. Averages recomputed: price war −13.0, firm −2.2, pipeline −6.7, gas firm −3.1. |
| Long-run deck (2032–35) | Consistent. Gap halves each year and is zero in 2035. |
| JSON risks text "−3–6 €/MWh from 2029" vs case table | Mismatch of reference. The case gives −3.0 to −3.5 versus peace and −6.3 to −8.3 versus baseline. Text needs a reference. |
| Shelf value (NOK 1.22 / 1.03 / 1.13 tn; −16 % / −7 %) | Not reproducible. It exists only in the markdown. It is not in `model.js`, and `futures.json → peace` has only qualitative NCS notes with no NOK figures. |
| Flat-price inputs ($71 / $56 per boe) vs long-run deck ($75 / €17 ≈ $34 per boe) | Internally inconsistent for a valuation to 2050. |
| JSON lead, conventions and risks vs markdown | Consistent in content. The JSON rounds the NCS percentages to −16 % (TTF) and −9 % (Brent). |
