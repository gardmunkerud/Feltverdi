# Review v3

**Score: 7/10**

## Strengths
- The structure is reproducible and unusually transparent. Every driver is a table, every bridge adds up, and a judgement register lists the hand-set parameters. Few sell-side notes expose this much.
- The probability-tree idea is right. The market path is treated as an expectation over outcomes, and the status quo is solved so the weighted average equals the market path. This fixes the v2 problem of comparing peace with a "market" that already priced part of it.
- The war premium is now checked against what the status quo actually contains. This removes v2's double count and is honest about it.
- Oil and gas use one price-impact framework: % of the SQ price per mb/d or bcm of imbalance. The OPEC+ offset and shale response are endogenous and calibrated against episodes (2014-16, 2017-18, 2020).
- Uncertainty is empirical. Bands use the sigma of h-year changes in the Pink Sheet data, with a measured oil-gas correlation of 0.75. Both a conditional-on-peace and an all-outcomes distribution are given, and the warning that bands are marginal, not path-wise, is correct.
- The NCS valuation runs on the site's own engine, on full decks to 2050, after tax. It shows the useful finding that the value effect is small (-3.9%), with gas-heavy and oil-heavy fields split out and an FX offset.
- The analogue table says what each case implies and what it would do if applied directly. Anchors are dated. Data gaps are admitted.

## Weaknesses (ranked, most important first)
1. **The market path is not a clean probability-weighted expectation.** It is a blend of EIA and World Bank forecasts, a curve, IEA STEPS (a policy scenario), and a pre-October ECB number. Forecasts are not market-implied. Futures carry a risk premium and thin liquidity, and a physical-measure probability tree should not be tied to them without saying so. The decisive step "tree must average to M" therefore forces the SQ to equal M (SQ is only +0.7 to +1.8 Brent above M in 2028-31) through an identity, not through evidence. The size of the peace effect is mostly set by the five hand-set probabilities and the escalation deltas. Their sensitivity is given only for full peace at 15-35%, with no output shown.
2. **The gas market path rests on unobserved or judgemental numbers.** TTF Cal-28 is Cal-27 x 0.70 ("not observed: judgement"). The gap to the older observed anchors is large: ECB €30.3, National Budget €27.3, against €45 used. The 2029-31 path (35/29/25) has no anchor, and it is just a glide toward STEPS 2035. The Cal-27 TTF of about €68 is "indicative" from a TradingView snapshot. The straight mean of the quoted Jan (84.7) and Dec (59.5) is 72.1, so the 68 should be shown as a monthly average. Gas is 2/3 of the shelf-value effect, and its levels are the weakest part of the work.
3. **The oil "peace" volumes and effects are hand-set with thin sourcing.** Iran at +1.0 to +1.3 mb/d, Russian sanctions relief of +0.5 mb/d, and the 6% per mb/d coefficient are not derived from a balance. Caldara et al. is a loose citation for the coefficient. The shale coefficient is calibrated on a single episode (2014-16). The result is a 2028 oil effect of -$5.8 that comes mainly from the volume row (-$4.3). The outcome-specific paths for "Middle East only" and "Ukraine only" are not decomposed anywhere, so the tree's building blocks (two of five branches, 35% of the weight) cannot be checked.
4. **The escalation branch and the tree's tails are weakly grounded.** The deltas (+$18 / +€20) are tied to a Goldman risk case and the October TTF spike. The 10% probability and the persistence profile have no analogue. Escalation is the only branch that pushes the SQ below M's anchor, so it directly sets the SQ level.
5. **Some inputs to the NCS deck are inconsistent or unsourced.**
   - The 2026 "actual" is shown as €50 TTF, while section 4 speaks of spot at €70-80 and an October spike above €100. This needs a source and a reconciliation.
   - The 2032-35 glide is described as "the peace gap halving each year", but the gaps run 2.7 (2031), 0.9, 0.2, 0.1 for oil, which is not halving.
   - The STEPS 2035 anchor ($75, €17) is used as the long-term price for all scenarios, so the whole post-2035 valuation is independent of peace.
   - The tax treatment ("78% marginal with investment deductions") is not shown. The oil ($10 bn per $1) and gas (NOK 27 bn per €1) valuation sensitivities are not decomposed by year, so they cannot be checked by hand.
6. **Source quality is uneven.** Key 2028-31 Brent anchors come from a "Commodity Board" secondary site and "Aug-Nov notes". There is no named primary source for the Cal-28+ curve. IEA WEO 2026 numbers are "published summary figures". Several press and Kpler/Argus figures are used second-hand. The caveat is stated but not resolved. Hormuz at 80% of flows and the Iran 0.25 mb/d figure are material to the 2027 balance.
7. **Residual internal inconsistencies and gaps.** The oil-to-gas link is fixed at 30% pass-through with no sensitivity. The real/nominal deflators are given as a table, but the source of the CPI forecast is not. Peace is assumed "by end-2027" but the 2027 effect starts in January (premium, voyages), and the timing profile within 2027 is not modelled. The 75% scaling of historical sigma is a judgement. The time-varying nature of the Brent-gas correlation in a crisis is not discussed.
8. **Historical analogues are used for illustration, not for calibration.** For example, the 1991 and 2003 cases appear but do not feed any parameter. The 2022-23 gas case is the best analogue and is given only as a headline.

## Concrete improvements required to reach 9
1. State clearly that the market path is a blend of forecasts and a risk-laden curve, not a risk-neutral expectation. Either rebuild M from curve data only (with the official ICE/Brent settlements) or show how the result changes if M is raised or lowered by a risk premium of ±$3 and ±€5. Show how the peace delta varies with the SQ and the probabilities (a probability grid, not just the 15-35% line).
2. Publish the branch-level building blocks. For each of "Middle East only" and "Ukraine only", list volume and premium drivers, deltas vs SQ and the fixed-point iterations. Report the SQ-minus-M gap as an explicit output of the probabilities.
3. Replace the €45 / €35 / €29 / €25 gas anchors with observable settlement data. Obtain ICE Endex TTF Cal-27, Cal-28 and Cal-29 closing prices for a stated date, and show the Cal-27 average as the monthly mean. If Cal-28 is not available, show a two-way range (€30 vs €47) and carry both through to the valuation.
4. Derive the oil coefficient and the Iran/Russia volumes from a documented supply-demand balance (IEA OMR table: 2027 surplus of 3.8 mb/d and OPEC+ spare capacity), with a stated Iran capacity ceiling (pre-war 1.6 mb/d), and cross-check them against EIA STEO price/inventory relationships. Add a second calibration episode for shale beyond 2014-16 (2020, or 2023-25).
5. Make the NCS section auditable. Give the year-by-year NOK deltas for oil and gas, the tax assumptions, and the gas-price pass-through. Fix the "halving" description or the deck. Justify using a single STEPS 2035 end-state in all scenarios, with a variant where peace keeps prices $3-5 lower beyond 2035 (service-cost and sanction-threshold effects, now "not modelled"). Source the 2026 TTF €50 and reconcile it with the spot of €70-80.
6. Upgrade the source base. Replace secondary sources for the Cal-28+ Brent curve, Hormuz flows and Iran exports with CME/ICE data, the IEA OMR or OPEC MOMR tables, and Kpler or EIA numbers, with retrieval dates. Quote the exact IEA WEO table with its page reference.
7. Give a timing sensitivity inside 2027. For peace in H1 vs Q4 2027, show the price effects. Add a dynamic correlation or crisis-regime variant for the simulation bands.
8. Use the analogues quantitatively: derive the OPEC+ response, the Iran ramp and the gas-glut price fall from the cited episodes, and carry those parameters into the register as testable ranges. Add a clear one-page summary table of results (price and value effects with bands) at the top.

## Consistency checks (markdown vs model vs futures.json)
- **Re-run:** `node peace-loop/model.js` completed and reproduced the output (MC bands, LR decks, valuation block). Markdown section 7 and 9 values match `model_out.json` exactly: peace given P10/P50/P90 58/75/96 for 2027 and 33/57/98 for TTF; all-outcomes 59/77/101; shelf 1444 / 1459 / 1387 / 1419; defaults 1270; per-Brent 10; per-gas 27; gas-heavy -4.3, oil-heavy -3.4; LR decks 69.4/71.3/73.1/75 and 68.5/71.1/73/75 (peace).
- **futures.json "peace":** the peace, SQ, baseline and band series (oil peace 76/65/65/65.1/64.8, low/high, wLow/wHigh) and the anchors match the markdown. Version 3, asOf 2026-12-10.
- **Tree check recomputed:**
  - Brent 2027: 0.25x76 + 0.2x76.3 + 0.15x77 + 0.3x77.3 + 0.1x95.3 = 78.53 (table 78.5).
  - Brent 2028: 69.5.
  - TTF 2029: 35.01 (table 35). Correct to rounding.
- **Anchor arithmetic:**
  - Real conversions are correct (84.7/1.057 = 80.1, 76/1.081 = 70.3, 72.5/1.128 = 64.3). The 2027-28 weighted means (78.7 -> 78.5; 69.6 -> 69.5) and the 2029-31 50/50 blend (68.45, 67.9, 67.6) match the table.
  - Brent Cal-27 mean = 84.68 (OK).
  - STEPS gas: 5.7 x 3.412 / 1.15 = 16.9 (OK).
- **Oil bridge recomputed:**
  - Net volume 2028 = 0.98 and S = 1.015; volume effect = 0.06 x 70.8 x 1.01 = 4.29 (table 4.3).
  - Net 2029 = 0.52 vs 0.51 in the table (rounding).
  - Sums: -1.3 / -5.8 / -5.3 / -4.9 / -4.7 are correct.
- **Gas bridge recomputed:** 0.006 x 36.2 x 11 = 2.39 (OK). The oil link 0.111 x -5.8 = -0.64 (OK). The gas net volumes (1/3/11/11/11) sum correctly.
- **Summary deltas:** peace vs market 2028-31 (Brent -5.0%, TTF -7.1%) and vs SQ (-7.3%, -9.5%) agree with the markdown (the markdown gives -9.6% for TTF vs SQ, a 0.1 pt rounding difference).
- **Glide:** the "halving" description does not match the 2032-35 gaps (see weakness 5).
- **Shelf-value plausibility:** NOK 10 bn per $1 and 27 bn per €1, applied to the front-loaded deltas, give roughly -40 to -60 bn, consistent with the -57 bn reported. The bridge is not shown year by year, so it was not fully verifiable.
- **Not verified:** web-sourced 2026 facts (QatarEnergy, Reg. 2026/261, Dallas Fed Q1 2026, etc.) postdate my knowledge. I judged their use, not their existence.
