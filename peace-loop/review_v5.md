**Score: 8/10**

v4 scored 7.5. v5 closes most of the nine required improvements with real work, not prose: a 2,000-draw full-uncertainty simulation, curve-only and agency-only market paths, a derived oil coefficient and an independent gas episode, a capped Iran case, a defended probability structure, a re-run "peace a year later" case, the 1,270 vs 1,462 reconciliation and the pipeline-gas text errors. I re-ran `node peace-loop/model.js` and `model_out.json` came out byte-identical, so the numbers reproduce. The report is still short of 9 for three reasons. The market anchor is still not settlement data. The price coefficients and supply responses are still hand-calibrated, and the model's own breakeven figures sit awkwardly against its OPEC+ and shale responses. Several 2026 inputs are second-hand and unverifiable from the document. The honesty about these gaps is real credit, but the gaps remain.

## Strengths
- **Reproducible and consistent.** Every headline figure I recomputed matches (details below). The weighted-tree check row reproduces M to within 0.1. The valuation uses the site's own engine, and the year-by-year delta table sums to the NPV difference.
- **R1 is properly fixed.** The "robust range" is replaced by a simulation that varies all the judgement parameters and the probabilities at once. It shows two views, market-consistent and surprise. Combined weak and strong corners are run through the model and the valuation (1,446 / 1,332). The summary now says the sign can flip (+$0.8) and how rarely (0.5 %). This is the most important v4 gap and it is handled well.
- **R2 is partly fixed.** The curve-only, agency-only and equal-weight M paths are solved separately. The finding is that the level moves by up to $5 but the effect by under $0.5 ($3.1–3.8), which is informative. A stance is taken on the two gas paths (about 60 % on the higher path), and NCS values are given for both.
- **R3 is substantially better.** The oil arithmetic is explicit (0.96 / (0.10 + 0.06) = 6 %). The medium-run Kilian & Murphy variant gives 3 % and is used as the low end of the range. The circular cross-check is dropped, and the IEA 3.8 mb/d surplus is explicitly checked for Gulf normalisation. An independent gas episode (2019 LNG, IGU) is added and honestly labelled an upper bound.
- **R4, R5, R6, R7 and R9 are largely done.**
  - The Iran cap at pre-war exports (1.35 mb/d) is applied, and the tornado is corrected.
  - Russian relief is sized against crude that already flows to India and China.
  - The overhang-versus-2035 convergence is explained and bounded by the permanent variant.
  - All three text errors are fixed: pipeline €3.1–3.6 and €5–6, seven tornado rows, and the "what matters" list.
  - The probabilities have a stated dependence structure (joint 25 % vs 18 % under independence, φ = 0.29) and an escalation analogue.
  - The NCS reconciliation is added, with the half-year tax lag and the warning that per-$ sensitivities do not apply to front-loaded deltas (the 101 vs 59 arithmetic checks).
  - A `costScale` variant is added.
  - The escalation branch uses a crisis correlation (0.95), and "peace a year later" is re-run through the model.
- **Candid "still not done" list.** The unresolved items (no ICE settlements, no WEO page reference, second-hand 2026 facts, probabilities by judgement) are stated at the top, not hidden.
- **Decision-relevant NCS output.** The effect is a small −4 %, with the FX offset (−1.8 %), the gas-heavy and oil-heavy split, and the low-gas path all shown.

## Weaknesses (ranked)
1. **The market path M is still not observed market data.** Brent Cal-28 comes from a secondary website (WTI strip plus $4). Brent 2029–31 comes from "Aug–Nov notes". TTF Cal-28 is Cal-27 × 0.70 (declared judgement), and TTF 2029–31 (35/29/25) is a glide with no anchor. Cal-27 "≈ 68" is still not reproduced from the monthly data: the endpoints average 72.1, as the report admits in 8d. The 2028 anchor weights (2 for the secondary-source curve) and the ½/½ curve-STEPS blend are unjustified. The variant tests (curve-only / agency-only / equal weights) vary only the Brent blend, not the shape of the gas path. Because the NCS result is about two-thirds gas-driven, the gas M is the weakest link.
2. **The effect is defined relative to a self-solved status quo, so part of the "robustness" is mechanical.** The market-consistent view re-solves SQ so that the tree averages M. Peace then sits below M in 100 % of draws by construction (share ≥ 0 is 0 %). Only the surprise view carries real information. The text presents "peace is always below the market path" as a finding in 8c, when it follows from the identity. The summary's P10–P90 columns mix the two views without saying that one is partly a tautology.
3. **The coefficients and supply responses are still calibrated by judgement, and some are in tension with the model's own sources.**
   - The "0.06 supply elasticity for the rest of supply" that turns 4.8 % into 6 % is asserted, not sourced. The medium-run elasticity (3 %) is relegated to the low end of a triangular distribution (3 / 6 / 10) rather than being the central case for a five-year imbalance.
   - The gas coefficient (0.6 % per bcm) rests on one episode (2019) that the report calls an upper bound at 0.8 %. The central value is therefore close to the upper bound, and the range 0.4–0.8 % is asymmetric around the evidence. The implied gas elasticity (about 0.3) is double oil's, justified by qualitative argument only.
   - The central peace Brent (about $65 real, about $61 WTI) is below the report's own cited shale new-well breakeven ($66 WTI, Dallas Fed). It is also far below the Saudi fiscal breakeven (over $80). Yet the modelled shale response is only −0.3 mb/d by 2031 and OPEC+ cuts only 30–70 % of the new barrels. The tension is not discussed in the shale or OPEC+ method text. The tornado covers OPEC+ and shale in ranges, but the central case should be defended against these breakevens.
4. **Persistence of the price gap is still awkward.** Supply is permanent, the overhang is about 1 mb/d for five years, and the gap is then forced to zero by 2035 through the halving rule. Section 8e explains this with demand growth and a flat long-run supply curve, but gives no number. The permanent variant (−4.7 %) is the honest bound, but the central case is an assumption, not a result.
5. **Sourcing.** The primary list is long and dated, and the deflators are now disclosed as Feltverdi's own assumptions. The most decision-relevant 2026 numbers are still second-hand or unverifiable from the text: Hormuz at 80 %, Iran exports at 0.25 mb/d and output at 2.48 mb/d, TTF monthly quotes, the Ukraine import need of 4–5 bcm/yr. The WEO STEPS prices have no table reference. The upstream cost indices are "quoted from memory". The 1,462 vs 1,270 explanation is qualitative ("higher early years account for the +15 %"). It gives no decomposition showing how much comes from 2026–27 prices and how much from the later years.
6. **Probabilities remain judgement.** The new argument (shared US-led package, Russia–Iran links) is reasonable, but φ = 0.29 and the 25/20/15/30/10 split have no base rate. The simulation range (15–35 %, 5–20 %) is sensible, and the effect on the answer is small ($2.8–4.3), so this is now a minor issue.
7. **Minor internal slips.**
   - The tornado label "Iran ±0.5 mb/d" is symmetric, but the high side is capped at +0.35 (the text does say so).
   - Section 6 uses ≈ 600 bcm and 1.7 % for global LNG trade, and 8e uses ≈ 560 bcm and 1.8 %.
   - "90 % of the PV loss in 2027–31" is actually 94 % (55.3 / 59.1).
   - `model_out.json` still carries the dropped `implied` cross-check (5 $/mb/d, 6.3 %), which is now unused.
   - Whether the combined weak and strong corners valued in the NCS table use the re-solved or the surprise SQ is not stated. The corner Brent delta of −0.7 (re-solved) differs from +0.8 (surprise), and the NCS value is attached to one of them.
8. **Bands.** The historical σ × 0.75 remains arbitrary (range 60–100 %), and the gas σ is dominated by 2022. The crisis regime is now in, which is good. The bands are "price uncertainty" only, which the text states.

## Concrete improvements required to reach 9
1. **Replace the secondary-source anchors in M with dated settlement data.** Use ICE Brent Cal-27/28/29 and ICE Endex TTF Cal-27/28/29 on one named date, with the monthly mean for Cal-27 reproduced. If that is impossible, drop the Cal-28 × 0.70 rule and the 35/29/25 glide, and show a gas path variant set (shape, not only level) run through the tree and the valuation.
2. **Present the surprise view as the headline and the market-consistent view as an identity-driven lower bound.** State in the summary that "peace below M in 100 % of draws" is a consequence of the construction. Show the surprise distribution as the primary range.
3. **Defend the peace price level against breakevens.** Reconcile the $65 Brent (about $61 WTI) with the $66 WTI shale breakeven and the Saudi fiscal breakeven. Either show that the shale and OPEC+ responses are consistent with them, or add a case in which a price floor near $68–70 binds, and report that value.
4. **Make the oil coefficient central case consistent with the multi-year argument.** Either use the medium-run 3–4 % as the centre, or show with a table why 6 % is the right centre for a 1 mb/d imbalance lasting five years. Add a second independent gas episode (for example 2009–10 or the 2023–24 LNG additions) so that 0.6 % is not near the top of a one-point range.
5. **Quantify the 2032–35 convergence.** Give a supply-demand number (demand growth and the long-run cost level) behind "gap zero by 2035", or make the permanent variant a co-headline.
6. **Decompose the 1,462 vs 1,270 difference.** Show the NOK bn contribution of 2026–27 prices, of 2028–35 prices, and of the end-state, in a table.
7. **Upgrade the second-hand 2026 inputs.** Use the primary IEA OMR / OPEC MOMR table for Iran exports and output and for Hormuz flows, and give a table reference for the STEPS prices. Replace the "from memory" cost-index claim with a citation or drop the variant.
8. **Tidy the slips.** Harmonise the LNG-trade base, fix "90 %" to 94 %, label the Iran tornado row as −0.5 / +0.35, state which SQ the valued corners use, and remove the dead `implied` field.

## Consistency checks (markdown vs model vs futures.json)
- **Reproducibility.** Running `node peace-loop/model.js` leaves `model_out.json` byte-identical (cmp). The model is deterministic.
- **Headline averages (2028–31).**
  - Market Brent (69.5 + 68.5 + 68 + 67.5) / 4 = 68.4. Peace 64.975. SQ 70.15.
  - Market TTF 33.5. Peace 31.1. SQ 34.4.
  - Peace vs market −3.4 / −2.4 and vs SQ −5.2 / −3.3, as stated. The percentages (−5 %, −7 %, −7.3 %, −9.6 %) are right.
- **Simulation figures.** The −4.1 / −3 / −2.1 and −3 / −2.3 / −1.6 rows, the surprise rows (−4.1 / −2.4 / −1 with 0.5 % ≥ 0, and −3 / −2 / −1), and the corners (+0.8 / −8.6, +0.2 / −5.1) match `full` and `combo` in `model_out.json` and `peace.summary` in `futures.json`.
- **Corner valuations.** 1,446 (−1.1 %) and 1,332 (−8.9 %) match `combo.*.value`. The percentages recompute (1446 / 1462 and 1332 / 1462).
- **Year-by-year tables.** The market, SQ, peace, ME-only, UA-only and escalation paths, the volume tables, the bridges, `D.full`, `D.me` and `D.ua` all match `model_out.json`.
  - Bridge arithmetic: 77.3 − 1 − 0.3 = 76.0. 70.8 − 0.5 − 1 − 4.3 = 65.0. 36.2 − 1 − 2.4 − 0.6 = 32.2. The volume term 0.006 × 36.2 × 11 = 2.4.
- **Anchors.**
  - The 2027 mean (78.7) rounds to 78.5. The 2028 mean (69.57) rounds to 69.5. The 2029 mean (68.45) rounds to 68.5. The 2030 mean (67.9) rounds to 68. The 2031 mean (67.6) rounds to 67.5.
  - The weighted-tree row matches M to within 0.1.
- **Variants.** The 8d mBuild table matches `mBuild`. The 8b probability grid and premium-shift rows match `grid`, `premSens` and `gasLow`. The `probs` block (45 / 40 / 25 / 18 / φ 0.29) matches the text.
- **Valuation.** The values 1,462 / 1,475 / 1,403 / 1,436 / 1,350 / 1,292 / 1,394 / 1,406 match `val`. The year-by-year deltas match, and their PV sum (−59.1) equals 1,462 − 1,403. The 101 vs 59 sensitivity arithmetic is right (3.4 × 10 + 2.4 × 28).
- **futures.json.** `peace.version` is 5, `asOf` is 2026-12-10, and `summary` (including `surprise` and `combo`) and `value` match the markdown. The keys `mBuild`, `probs`, `combo`, `ncsExtra` and `ncsExtra2` are present. Both language notes carry the sign-flip statement.
- **Mismatches found (all minor).**
  - LNG-trade base: 600 bcm and 1.7 % (section 6) vs 560 bcm and 1.8 % (section 8e).
  - "90 % of the PV loss in 2027–31" is 94 % in the model.
  - `model_out.json` retains the unused `implied` block, while the text says the cross-check was dropped.
  - The Iran tornado label is ±0.5, but the high side is the capped +0.35.
  - No material numeric mismatch between markdown, model and site.
