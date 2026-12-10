# Review v1
**Score: 5/10**

Reviewer note: I did not web-verify the 2026 events and publications cited (they post-date what I can independently confirm). I judged them for internal logic, source type and use. Items flagged "unverified" should be checked by the author against the primary documents.

## Strengths
- Correct framing: the scenario is a delta against an explicit baseline, and the author sees that the Dec-2027 futures contract (about $77) and the IEA 2027 surplus mean much of the normalisation is already priced in. This is the most professional insight in the piece.
- Driver-by-driver tables (oil and gas) with mechanism, size and price effect are the right structure and are easy to audit.
- Real-2025 basis is stated up front, and the headline tables match futures.json exactly (see checks below).
- Sensible modelling choices: the EU Russian-gas ban is held in the central case, and Russian pipeline return is isolated in the low case. The converging gap after 2029 (supply response) is the right shape.
- A risks section includes "peace fails" and a price-war case. Limited use of sources: dated and named agencies for the baseline anchors.

## Weaknesses (ranked, most important first)
1. **The driver arithmetic does not reconcile to the headline deltas, and gas fails outright.**
   - Gas 2028: the drivers are Hormuz −2 to −3, oil link −1, demand +1 to +2. That nets about −1 to −3, yet the table shows −5. The "from 2029" drivers do not apply in 2028.
   - Gas oil-link and demand: the markdown lists −1 and +1 to +2, but the JSON collapses them to "≈ 0". The two files describe the same driver differently.
   - Gas 2031: no driver explains a −4 that persists.
   - Oil: the central delta is a hand-picked −10, not a sum. The ranges (−8 to −13) are never shown as a bridge year by year. The oil effect of −7 and −5 in 2030–31 is justified in one sentence with no quantification.
   - Section 4 oil text: "3–5 % of world supply-weighted price per 1 mb/d" is garbled. Section 4 also mixes volume effects in mb/d with price effects in $ without a bridge.
2. **Likely double-counting and an undefined baseline.**
   - The baseline already carries a "residual premium of $3–5" for 2029–31, but the IEA interpolation (≈ $71–72) is described as the baseline with the premium added on top. It is unclear whether the 72 includes it.
   - The IEA's 2027 surplus of 3.8 mb/d is explicitly conditional on Gulf flows recovering, and Hormuz is already at 80 %. The Iran-export, Hormuz-premium and shipping drivers therefore partly sit in the baseline already.
   - The Russia driver says "Goldman: $5–9 below base" and is also "incl. above" in the volume line (JSON). Goldman's range is a different counterfactual from this scenario and cannot be reused as a driver effect without adjustment.
   - The Iran baseline export figure is inconsistent: 0.25 mb/d in section 2, 0.5 mb/d in the driver table. The uplift of +0.8–1.1 mb/d is derived from the 0.5 figure; from 0.25 it would be +1.35.
3. **Real versus nominal is applied inconsistently.**
   - World Bank 2027 ($79 nominal) is described as a source for a real-2025 baseline of $81, without deflation (it would be about $75 real).
   - The ECB 2028 figure ($73.6 nominal) is used as $73 "real", which is effectively no deflation. EIA STEO is deflated, ECB and WB are not.
   - The baseline therefore sits above every anchor except EIA, with no explicit rationale.
   - The deflator, the FX rate and the Brent-to-TTF unit conversion are never stated. "€24/MWh ≈ $48/boe" implicitly uses about 1.7 MWh/boe and about 1.17 USD/EUR. The real-EUR deflator for TTF and the real-USD deflator for Brent are not reconciled.
4. **The NCS conclusion contradicts the numbers.**
   - Section 6 says gas-heavy fields lose less in relative terms. The 2028–31 average falls −11 % for Brent (72.3 to 64.3) but −17 % for TTF (29 to 24). Gas falls more in relative terms, so the stated conclusion is wrong on the document's own data, unless fiscal or contractual effects are argued, and they are not.
   - The valuation guidance is also thin. It gives no price beyond 2031 (NCS fields produce to 2050), no NOK/USD, no NCS gas netback versus TTF, no discount rate or tax and no mention of the Norwegian special-tax cost deductions that cushion low prices.
   - A valuation user needs a long-run terminal price and a Brent-gas-FX bundle, and a probability weighting between baseline and peace.
5. **Uncertainty treatment is weak.**
   - The low and high bands are ad hoc (about −9/+6 in 2028), carry no probability or stated confidence level and are not tied to named drivers. The gas low case is −12 by 2029 against a driver range of −4 to −6 for the Russian pipeline case, and it ends at €17, which is the IEA 2035 anchor reached six years early.
   - The bands are conditional on peace and exclude baseline uncertainty. The peace "high" is below baseline in every year, which is odd. Historic three-year-ahead oil forecast errors are about ±$20–25, so the bands look much too narrow.
   - There is no correlation structure (the oil low and gas low are not linked) and no probability that peace occurs by end-2027, so the page cannot supply an expected value.
6. **Historical analogues are thin and partly misapplied.**
   - 1991 is a military-success event and a one-day collapse of a spike. It is not a peace-dividend analogue, and no one is assessing the slower normalisation here. 2022–23 shows reroutings, and the December 2025 note is a one-liner.
   - The strongest analogues are missing: JCPOA 2015–16 (Iran adding about 1 mb/d while OPEC defended share, Brent to $27 by Jan 2016), the 2003 Iraq war premium collapse, the 2014–16 OPEC share war, and the 1986 and 1998 price collapses. Post-crisis stock rebuilding (SPR refills, commercial inventories at decade lows) is a bullish offset the central case ignores. It appears only as a risk.
   - On gas, there is no 2022–23 TTF analogue (the €340 peak to €30, with demand destruction).
7. **Source quality is uneven.**
   - The primary anchors (EIA, IEA, World Bank, ECB, National Budget) are good, but key numbers come from trade press or aggregators (Crux Investor, Commodity Board, Trading Economics, Argus via secondary reporting). The IEA surplus figure is quoted "via Argus".
   - There is no OPEC or Kpler primary data, no Energy Institute or BNEF input, and no sell-side range beyond Goldman. The IEA WEO 2026 anchor is used only as one number each for 2025 and 2035.
   - The EU regulation citation is the Parliament press release, not the regulation text. Timeline details (short-term versus long-term contracts, Hungary and Slovakia exemptions, legal challenges) are lumped.
8. **Missing structural factors.**
   - No supply-demand balance table with the baseline and peace in mb/d for 2027–31.
   - No treatment of: Gulf oil infrastructure damage and spare-capacity rebuild, US shale response with a breakeven (the claim that sub-$65 slows non-OPEC is asserted, not quantified), EUA carbon price and Asian (JKM) demand for gas, the Norwegian pipeline supply role, and the 2027 gas-storage refill cost.
   - A $62 central Brent in 2029 sits near shale marginal cost and below the IEA STEPS long-run anchor ($68–75). The document does not argue why the price can sit below marginal cost for three years.
9. **Clarity and presentation.**
   - The text is concise, but the conventions are unclear: calendar-year average versus year-end (the peace 2027 of $77 equals the Dec-27 contract, a point value, while the baseline 81 is an annual average). Some bullet phrases are cryptic ("incl. above"), and the 2026 level (93 real versus 97 nominal) is not stated on both bases in the table.

## Concrete improvements required to reach 9 (numbered, actionable)
1. Add a year-by-year bridge table for oil and for gas (baseline, then each driver in $/bbl or €/MWh, then peace) that sums exactly to the published delta. Show the volume-to-price conversion with the elasticity and the supply/demand mb/d balance for 2027–31. Fix the garbled elasticity sentence.
2. Resolve the double counting. State what is already in the baseline (Hormuz at 80 %, the IEA surplus, the residual premium, the futures curve) and what is incremental. Use only the incremental amount for each driver, and drop Goldman's $5–9 as a standalone effect unless it is adjusted.
3. Deflate every anchor consistently. Give a table of source, nominal value, deflator, real-2025 value and baseline value. Justify why the baseline sits above the WB and ECB real-adjusted values (or lower it). Publish the FX rate, the boe conversion, and the real deflators for USD and EUR.
4. Correct section 6. Compute the oil and gas percentage losses from the actual deck, and either fix the "gas-heavy fields lose less" claim or justify it with a stated mechanism (fiscal, pricing basis, cost structure). Provide NCS-ready outputs: a price deck through 2050, a terminal real price and the NOK/USD, the TTF-to-NCS netback, and a probability-weighted deck (e.g. peace probability) next to the peace case.
5. Rebuild the uncertainty bands. Define them (for example P10/P90 conditional on peace, or named discrete sub-scenarios), calibrate the width to historical forecast errors, include the baseline's own uncertainty and make the oil and gas bands correlated. Explain why the gas low case reaches the IEA 2035 level by 2029, or move it. Add an explicit "peace fails/partial" probability-weighted path.
6. Expand the historical analogues to JCPOA 2015–16, Iraq 2003, 1986, 1998 and 2014–16 for oil, and 2022–23 for gas. Quantify what each implies for the size and timing of the peace effect. Add the counter-evidence (post-crisis inventory rebuild, SPR refill, infrastructure rebuild) as an explicit upward driver in the central case or as the high case.
7. Replace press and aggregator citations with primary sources where they exist (IEA OMR surplus, OPEC MOMR, Kpler or EIA Iran data, the EU regulation text, the QatarEnergy statement) and mark unverified trade-press numbers. Fix the Iran baseline (0.25 versus 0.5 mb/d). Align the JSON source list to the markdown (the JSON lacks IEA WEO, National Budget, OGJ, Argus, Al Jazeera).
8. Quantify the supply-response claim (shale breakeven, non-OPEC capex) that makes the gap narrow in 2030–31, and justify a $62 price against marginal-cost floors and against OPEC+ fiscal break-evens. Add the gas side: EUA, JKM, Norwegian supply and storage refill needs.
9. Clarify the conventions: calendar-year average throughout (and show the Dec-27 contract against the 2027 average), plus a sensitivity table (peace timing slip of 12 months, Iran-only or Russia-only peace).
10. Bring the JSON into line with the text: restore the oil-link and demand gas drivers, split the Iran and Russia volume effects, and add the NCS section and the stated assumptions so the page does not lose them.

## Consistency checks (markdown vs futures.json)
- **Oil baseline, peace, low and high (2027–31):** identical in both files (81/73/72/72/72; 77/63/62/65/67; 74/54/55/60/63; 79/69/68/70/71). The 2026 value of 93 and the 2025 actual of 69 are present in the JSON only.
- **Gas baseline, peace, low and high (2027–31):** identical (45/34/30/27/25; 43/29/24/22/21; 41/26/18/17/17; 44/32/27/25/23). The 2025 actual of 36 and the 2026 value of 50 are in the JSON only.
- **Peace average claims:** 2028–31 Brent average 64.25 (stated about 64) and TTF 24 (stated 24). Consistent.
- **Oil driver rows:** JSON merges Iran and Russia (Russia shown as "inc. above" against a volume effect of −3 to −5 on the Iran row). The markdown has them as separate rows with Russia carrying its own Goldman-based range. Not equivalent. The effect ranges in the JSON for the risk premium, freight, OPEC+ (+2 to +3) and demand (+1 to +2) match the markdown.
- **Gas driver rows:** the JSON gives the oil link and demand as "≈ 0", while the markdown gives −1 and +1 to +2 as separate rows. This is a divergence, and neither reproduces the −5 delta for 2028.
- **Section 5 (history) and risks:** present and close to verbatim in the JSON. The markdown's section 6 (NCS), the elasticity paragraph and the "gas reacts less than oil" paragraph are absent from the JSON. The JSON has 10 sources against 15 in the markdown.
- **Start rows:** the JSON has four condensed bullets that agree in content (97 nominal, $95/$77, 80 % Hormuz, 0.25 mb/d, 3.8 mb/d surplus, 61 % storage, 17 % Qatar). The Iran 0.25 versus 0.5 mb/d inconsistency exists within the markdown, and the JSON carries only 0.25.
- **Encoding:** UTF-8 is clean when read as UTF-8 (the minus signs and Norwegian letters are intact). The mojibake appeared only in a console read, not in the file.
