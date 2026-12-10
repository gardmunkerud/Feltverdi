// Writes futures.json → peace (v3) from model_out.json plus the bilingual text. Run after model.js.
const fs = require('fs');
const M = require('./model_out.json');
const F = __dirname + '/../public/data/futures.json';
const d = JSON.parse(fs.readFileSync(F, 'utf8'));
const Y = M.Y;
const pts = (arr) => Y.map((y, i) => [y, arr[i]]);
const L = (nb, en) => ({ nb, en });
const nbN = (x) => String(x).replace('.', ',');
const FO = M.FULL.oil, FG = M.FULL.gas, DO = M.D.full.oil, DG = M.D.full.gas;
const thNb = (n) => Number(n).toLocaleString('nb-NO'); const thEn = (n) => Number(n).toLocaleString('en-US');
const avg = (a) => Math.round(a.slice(1).reduce((x, y) => x + y, 0) / 4 * 10) / 10;
const chg = Math.round((M.val.peace / M.val.baseline - 1) * 1000) / 10;

d.peace = {
  version: 4,
  asOf: '2026-12-10',
  basis: 'real2025',
  title: L('Fredsscenario', 'Peace Scenario'),
  lead: L('Hva skjer med olje- og gassprisen hvis krigen i Ukraina og konfliktene i Midtøsten (krigen mellom USA og Iran i 2026 og angrepene på skipsfarten) ender i våpenhvile og fred innen utgangen av 2027? Markedets priser i dag er et vektet snitt av mulige utfall – fred, status quo og ny opptrapping. Vi skiller utfallene fra hverandre, tallfester hver drivkraft år for år og verdsetter sokkelen på hele prisbanen.',
    'What happens to oil and gas prices if the war in Ukraine and the conflicts in the Middle East (the 2026 US–Iran war and the attacks on shipping) end in a ceasefire and peace by the end of 2027? Today\'s market prices are a weighted average of possible outcomes – peace, status quo and renewed escalation. We separate the outcomes, quantify every driver year by year and value the shelf on the full price path.'),
  years: [2025, 2026, ...Y],
  oil: {
    actual: [[2025, 69], [2026, 94]], baseline: pts(M.bO), sq: pts(M.sqO), peace: pts(M.peaceO), low: pts(M.MCpeace.oil.p10), high: pts(M.MCpeace.oil.p90),
    wLow: pts(M.MCall.oil.p10), wHigh: pts(M.MCall.oil.p90),
    anchors: M.oilAnchors.map((a) => ({ y: a.y, src: L(a.src, a.src), nom: a.nom, real: a.real, w: a.w })).concat([{ y: 2029, src: L('IEA WEO 2026 STEPS (politikkscenario), 50 % vekt 2029–31', 'IEA WEO 2026 STEPS (policy scenario), 50 % weight 2029–31'), nom: null, real: 70.8 }]),
    volumes: { unit: L('mill. fat/dag', 'mb/d'), rows: [
      { name: L('Iran eksporterer igjen', 'Iran exports again'), how: L('Blokaden oppheves tidlig i 2028; eksporten fra 0,25 mot 1,55 mill. fat/dag. Etter atomavtalen i 2016 økte eksporten med rundt 0,9–1 mill. fat/dag på fire–fem måneder, delvis fra lager. Produksjonen er 2,48 mill. fat/dag og mye går til lager, så fatene finnes.', 'Blockade lifted early 2028; exports from 0.25 towards 1.55 mb/d. After the 2016 nuclear deal exports rose about 0.9–1 mb/d in four to five months, partly from storage. Output is 2.48 mb/d with much going to storage, so the barrels exist.'), vals: FO.iran },
      { name: L('Sanksjoner mot Russland lettes', 'Russian sanctions eased'), how: L('Ledig kapasitet 0,6–0,7 mill. fat/dag (Rystad). Energivåpenhvilen fra oktober 2026 ligger allerede i status quo.', 'Spare capacity 0.6–0.7 mb/d (Rystad). The October 2026 energy ceasefire is already in the status quo.'), vals: FO.russia },
      { name: L('Gulfen: resten av normaliseringen', 'Gulf: the rest of normalisation'), how: L('Forsikring og eskorte bringer de siste fatene raskere tilbake.', 'Insurance and escorts bring the last barrels back sooner.'), vals: FO.gulf },
      { name: L('Lagre fylles opp (motvekt)', 'Stock rebuilding (offset)'), how: L('Beredskaps- og kommersielle lagre bygges opp etter trekkene i 2026 (IEA: lagre på land på tiårslave).', 'Strategic and commercial stocks are rebuilt after the 2026 draws (IEA: onshore stocks at decade lows).'), vals: FO.restock },
      { name: L('Gjenoppbygging (motvekt)', 'Reconstruction (offset)'), how: L('Ekstra etterspørsel fra gjenoppbygging i Ukraina og Gulfen. Prisresponsen i etterspørselen ligger i priskoeffisienten, ikke her.', 'Extra demand from reconstruction in Ukraine and the Gulf. The price response of demand is in the price coefficient, not here.'), vals: FO.recon },
      { name: L('OPEC+ kutter (motvekt, beregnet)', 'OPEC+ cuts (offset, computed)'), how: L('Andelen av de nye fatene OPEC+ kutter stiger når prisen faller: 30 % ved 70 dollar eller mer, 70 % ved 58 dollar eller mindre (som i 2017 og 2020), med et halvt års forsinkelse.', 'The share of the new barrels OPEC+ cuts rises as the price falls: 30 % at $70 or more, 70 % at $58 or less (as in 2017 and 2020), with a half-year lag.'), vals: DO.opec },
      { name: L('Skifer (motvekt, beregnet)', 'Shale (offset, computed)'), how: L(`Nye brønner trenger 66 dollar WTI (Dallas Fed, 1. kv. 2026). Tilbudet faller ${nbN(M.SHALE_K)} mill. fat/dag per dollar fjorårets pris lå under status quo, kalibrert på 2014–16 (−45 dollar ga rundt −1,1 mill. fat/dag).`, `New wells need $66 WTI (Dallas Fed, Q1 2026). Supply falls ${M.SHALE_K} mb/d per $1 that last year's price was below the status quo, calibrated on 2014–16 (−$45 gave about −1.1 mb/d).`), vals: DO.shale },
    ], net: DO.net, overhang: DO.S },
    bridge: [
      { name: L('Krigspremie', 'War premium'), how: L('Begrenset til det status quo faktisk inneholder (se premiesjekken): 1 dollar i 2027, 0,5 i 2028, deretter null.', 'Capped at what the status quo actually contains (see the premium check): $1 in 2027, $0.5 in 2028, then zero.'), vals: M.FULL.oilPrem },
      { name: L('Frakt og forsikring', 'Freight and insurance'), how: L('Rødehavet og Hormuz åpne: Gulf-olje blir billigere levert i Europa, og Brent mister litt mot andre oljer.', 'Red Sea and Hormuz open: Gulf crude is cheaper delivered to Europe, so Brent loses a little against other grades.'), vals: M.FULL.oilFrt },
      { name: L('Volum (med lageroverheng)', 'Volume (with stock overhang)'), how: L(`Overheng × ${M.OIL_C * 100} % av status quo-prisen per mill. fat/dag (kortsiktige elastisiteter ≈ 0,1 for tilbud og etterspørsel, Caldara mfl. 2019). Halvparten av overhenget henger igjen neste år (2017–18 brukte OECD-lagrene rundt to år på å normaliseres).`, `Overhang × ${M.OIL_C * 100} % of the status-quo price per mb/d (short-run supply and demand elasticities ≈ 0.1, Caldara et al. 2019). Half of the overhang remains the next year (in 2017–18 OECD stocks took about two years to normalise).`), vals: DO.vol },
    ],
    delta: DO.tot,
  },
  gas: {
    actual: [[2025, 36], [2026, M.GAS26]], baseline: pts(M.bG), sq: pts(M.sqG), peace: pts(M.peaceG), low: pts(M.MCpeace.gas.p10), high: pts(M.MCpeace.gas.p90),
    wLow: pts(M.MCall.gas.p10), wHigh: pts(M.MCall.gas.p90),
    anchors: M.gasAnchors.map((a) => ({ y: a.y, src: L(a.src, a.src), nom: a.nom, real: a.real ?? null })),
    volumes: { unit: L('mrd. Sm³ per år', 'bcm per year'), rows: [
      { name: L('Arctic LNG 2 uten sanksjoner', 'Arctic LNG 2 without sanctions'), how: L('Selger allerede rundt 7 mill. tonn til Kina med rabatt (CERA: 7,24 mill. tonn i 2027). Uten sanksjoner kan to tog gå fullt (≈ 13 mill. tonn): +6 mill. tonn ≈ +8 mrd. Sm³ fra 2030, som frigjør andre laster til Europa. Russisk gass er fortsatt forbudt i EU.', 'Already sells about 7 Mt to China at a discount (CERA: 7.24 Mt in 2027). Without sanctions two trains can run fully (≈ 13 Mt): +6 Mt ≈ +8 bcm from 2030, freeing other cargoes for Europe. Russian gas remains banned in the EU.'), vals: FG.ruLng },
      { name: L('Qatar: litt raskere reparasjon', 'Qatar: slightly faster repairs'), how: L('Tog 4 og 6 (12,8 mill. tonn/år ≈ 17 mrd. Sm³) er tilbake fra midten av 2029 uansett (QatarEnergy, 5. des. 2026). Fred kan gi noen måneders forsprang.', 'Trains 4 and 6 (12.8 Mt/y ≈ 17 bcm) return from mid-2029 regardless (QatarEnergy, 5 Dec 2026). Peace may give a few months\' head start.'), vals: FG.qatar },
      { name: L('Kortere seilaser', 'Shorter voyages'), how: L('Rødehavet og Hormuz åpne gir mer effektiv LNG-flåte.', 'Open Red Sea and Hormuz make the LNG fleet go further.'), vals: FG.ship },
      { name: L('Ukraina trenger mindre import', 'Ukraine needs fewer imports'), how: L('Russiske angrep kuttet Ukrainas egen produksjon, og landet har importert rundt 4–5 mrd. Sm³ i året fra EU. Med fred henter produksjonen seg inn.', 'Russian strikes cut Ukraine\'s own output, and it has imported about 4–5 bcm a year from the EU. With peace, output recovers.'), vals: FG.ukraine },
      { name: L('EU-lagre fylles raskere (motvekt)', 'EU storage refilled faster (offset)'), how: L('Etter 61 % fylling i desember 2026 kjøper Europa mer når prisen faller.', 'After 61 % in December 2026, Europe buys more as prices fall.'), vals: FG.storage },
    ], net: DG.net },
    bridge: [
      { name: L('Risikopremie', 'Risk premium'), how: L('Premie for vinterrisiko, angrep på infrastruktur og Hormuz-LNG i status quo; TTF var over 100 euro i oktober.', 'Premium for winter risk, infrastructure attacks and Hormuz LNG in the status quo; TTF was above €100 in October.'), vals: DG.prem },
      { name: L('Volum (netto)', 'Volume (net)'), how: L(`Netto volum × ${nbN(M.GAS_C * 100)} % av status quo-prisen per mrd. Sm³ (10 mrd. Sm³ ≈ 1,7 % av LNG-handelen gir ≈ 6 %).`, `Net volume × ${M.GAS_C * 100} % of the status-quo price per bcm (10 bcm ≈ 1.7 % of LNG trade gives ≈ 6 %).`), vals: DG.vol },
      { name: L('Oljekoblingen', 'Oil link'), how: L('Oljeindekserte LNG-kontrakter (12,5 % av Brent) i Asia; om lag 30 % slår gjennom på TTF.', 'Oil-indexed LNG contracts (12.5 % of Brent) in Asia; about 30 % passes through to TTF.'), vals: DG.link },
    ],
    delta: DG.tot,
  },
  summary: {
    oil: { m: avg(M.bO), sq: avg(M.sqO), p: avg(M.peaceO), rangeVsM: [Math.min(...M.grid.map((g) => g.dOil)), Math.max(...M.grid.map((g) => g.dOil))] },
    gas: { m: avg(M.bG), sq: avg(M.sqG), p: avg(M.peaceG), rangeVsM: [Math.min(...M.grid.map((g) => g.dGas)), Math.max(...M.grid.map((g) => g.dGas))] },
    value: { m: M.val.baseline, p: M.val.peace, lowGasM: M.val.baselineGasLow, lowGasP: M.val.peaceGasLow, perm: M.val.peacePermanent },
  },
  robust: { grid: M.grid, premSens: M.premSens, gasLow: M.gasLow, implied: M.implied,
    note: L(`Resultatet tåler endringer i sannsynlighetene: fred senker Brent med ${nbN(-Math.max(...M.grid.map((g) => g.dOil)))}–${nbN(-Math.min(...M.grid.map((g) => g.dOil)))} dollar og TTF med ${nbN(-Math.max(...M.grid.map((g) => g.dGas)))}–${nbN(-Math.min(...M.grid.map((g) => g.dGas)))} euro mot markedet (snitt 2028–31) i hele rutenettet. Markedsbanen er en blanding av prognoser og terminpriser med risikopremie, ikke en ren forventning; flyttes den ±3 dollar og ±5 euro, endres fredseffekten med høyst 0,5 dollar og 0,2 euro.`,
      `The result is robust to the probabilities: peace lowers Brent by $${-Math.max(...M.grid.map((g) => g.dOil))}–${-Math.min(...M.grid.map((g) => g.dOil))} and TTF by €${-Math.max(...M.grid.map((g) => g.dGas))}–${-Math.min(...M.grid.map((g) => g.dGas))} against the market (2028–31 average) across the whole grid. The market path is a blend of forecasts and futures with a risk premium, not a clean expectation; moving it by ±$3 and ±€5 changes the peace effect by at most $0.5 and €0.2.`) },
  branches: ['me', 'ua'].map((k) => ({ k, oil: M.D[k].oil, gas: M.D[k].gas })),
  tree: [
    { k: 'full', name: L('Full fred innen 2027', 'Full peace by 2027'), p: M.PROB.full },
    { k: 'me', name: L('Bare Midtøsten', 'Middle East only'), p: M.PROB.me },
    { k: 'ua', name: L('Bare Ukraina', 'Ukraine only'), p: M.PROB.ua },
    { k: 'sq', name: L('Status quo (ingen avtale, holdes i sjakk)', 'Status quo (no deal, contained)'), p: M.PROB.sq },
    { k: 'esc', name: L('Ny opptrapping (Hormuz stengt igjen)', 'Renewed escalation (Hormuz closed again)'), p: M.PROB.esc },
  ].map((s) => ({ ...s, oil: M.scenPaths[s.k].oil, gas: M.scenPaths[s.k].gas })),
  treeCheck: { oil: M.wO, gas: M.wG },
  treeNote: L('Markedsbanen (terminpriser og prognoser) er et vektet snitt av utfallene. Status quo-banen er derfor løst slik at det sannsynlighetsvektede snittet av alle fem utfallene blir lik markedsbanen (kontrollraden). Sannsynlighetene er Feltverdis skjønn. Opptrapping følger Goldmans risikobane (rundt 100 dollar i 2027) og gasspiggen i oktober 2026.',
    'The market path (futures and forecasts) is a weighted average of the outcomes. The status-quo path is therefore solved so that the probability-weighted average of all five outcomes equals the market path (the check row). The probabilities are Feltverdi\'s judgement. Escalation follows Goldman\'s risk case (about $100 in 2027) and the October 2026 gas spike.'),
  premCheck: M.premCheck,
  cases: [
    { name: L('Fred allerede i første halvår 2027', 'Peace already in H1 2027'), oil: M.early.oil, gas: M.early.gas },
    { name: L('Fred et år senere (slutten av 2028)', 'Peace a year later (end-2028)'), oil: M.slipO.map((v, i) => Math.round((M.sqO[i] + v) * 10) / 10), gas: M.slipG.map((v, i) => Math.round((M.sqG[i] + v) * 10) / 10) },
    { name: L('Fred + priskrig i OPEC+', 'Peace + OPEC+ price war'), oil: M.caseO.priceWar, gas: null, pct: M.priceWarPct },
    { name: L('Fred + russisk rørgass delvis tilbake (15–20 mrd. Sm³ fra 2029)', 'Peace + Russian pipeline gas partly back (15–20 bcm from 2029)'), oil: null, gas: M.caseG.ruPipe },
    { name: L('Fred + stram OPEC+ og sterk lageroppbygging', 'Peace + firm OPEC+ and strong restocking'), oil: M.caseO.firm, gas: M.caseG.firm, pct: M.firmPct },
  ],
  tornado: M.tornado.map((t) => ({ ...t, name: L({ 'Iran ramp ±0.5 mb/d': 'Iran-økning ±0,5 mill. fat/dag', 'OPEC+ offset 30 % / 70 %': 'OPEC+ kutter 30 % / 70 %', 'Price per mb/d ±33 % (4 % / 8 %)': 'Pris per mill. fat/dag ±33 % (4 % / 8 %)', 'Premium removal 0 / 2× ': 'Premiefjerning 0 / 2×', 'Russian LNG 0 / +50 %': 'Russisk LNG 0 / +50 %' }[t.name], t.name.trim()) })),
  central: M.central,
  bands: L(`Spennet er P10–P90 fra 20 000 simuleringer. Usikkerheten er hentet fra historien: standardavviket til h-års endringer i reale årssnitt (Brent 1987–2025: ${M.sigB.map(nbN).join(' / ')} for 1–5 år; europeisk gass 2005–2025: ${M.sigG.map(nbN).join(' / ')}). Fordi historien også inneholder kriger og kriser, som nå ligger i utfallstreet, bruker vi 75 % av dette innenfor hvert utfall. Olje og gass er korrelert med ρ = ${nbN(M.rho)} (årlige endringer 2005–2025). Den grønne flaten gjelder gitt fred; tabellen viser også spennet over alle utfall.`,
    `The band is P10–P90 from 20,000 simulations. The uncertainty comes from history: the standard deviation of h-year changes in real annual averages (Brent 1987–2025: ${M.sigB.join(' / ')} for 1–5 years; European gas 2005–2025: ${M.sigG.join(' / ')}). Because history also contains wars and crises, which are now in the outcome tree, we use 75 % of this within each outcome. Oil and gas are correlated with ρ = ${M.rho} (annual changes 2005–2025). The green area is given peace; the table also shows the range across all outcomes.`),
  longrun: { years: M.LY, oilBase: M.LR.oil.base, oilPeace: M.LR.oil.peace, gasBase: M.LR.gas.base, gasPeace: M.LR.gas.peace,
    note: L('Etter 2031 glir begge baner mot IEAs STEPS-nivå for 2035 (75 dollar og rundt 17 euro/MWh), og forskjellen halveres hvert år. Fra 2035 til 2050 er prisene flate og like. Unntak: hvis russisk rørgass kommer varig tilbake til EU, ligger gassen 2–3 euro/MWh lavere på lang sikt.',
      'After 2031 both paths glide to the IEA STEPS level for 2035 ($75 and about €17/MWh), and the gap halves each year. From 2035 to 2050 prices are flat and equal. Exception: if Russian pipeline gas returns to the EU for good, gas sits €2–3/MWh lower in the long run.') },
  decks: M.decks,
  valuation: { ...M.val, taxNote: L('Skatt: 22 % selskapsskatt + 71,8 % særskatt på grunnlaget etter selskapsskatt = 78 % marginalskatt; investeringer fradragsføres direkte (særskatt) og over seks år (selskapsskatt); skatten betales et halvt år etter inntekten. Gass: hubpris minus Gassco-tariff (2 dollar per fat o.e.).', 'Tax: 22 % corporate tax + 71.8 % special tax on the base after corporate tax = 78 % marginal rate; investments are expensed directly (special tax) and over six years (corporate tax); tax is paid half a year after the income. Gas: hub price less the Gassco tariff ($2 per boe).'), note: L('Sokkelens verdi etter skatt (78 % marginalskatt), nåverdi med 8 % realrente, alle felt, med Feltverdis modell og hele prisbanen år for år (2026 faktisk, 2027–35 fra banene, flatt etter 2035). USD/NOK 10,0.',
    'Shelf value after tax (78 % marginal rate), present value at 8 % real, all fields, using Feltverdi\'s model and the full price path year by year (2026 actual, 2027–35 from the paths, flat after 2035). USD/NOK 10.0.') },
  judgement: [
    { k: L('Sannsynligheter (fred / Midtøsten / Ukraina / status quo / opptrapping)', 'Probabilities (peace / Middle East / Ukraine / status quo / escalation)'), v: '25 / 20 / 15 / 30 / 10 %', range: L('full fred 15–35 %', 'full peace 15–35 %') },
    { k: L('Oljepris per mill. fat/dag', 'Oil price per mb/d'), v: '6 %', range: '4–8 %' },
    { k: L('Gasspris per mrd. Sm³', 'Gas price per bcm'), v: L('0,6 %', '0.6 %'), range: L('0,4–0,8 %', '0.4–0.8 %') },
    { k: L('Lageroverheng igjen etter ett år', 'Stock overhang left after one year'), v: '50 %', range: L('30–70 % (2017–18: ≈ 2 år å tømme)', '30–70 % (2017–18: ≈ 2 years to clear)') },
    { k: L('Skiferrespons per dollar', 'Shale response per dollar'), v: '0,025', range: L('0,025 (2014–16) – 0,045 (2020)', '0.025 (2014–16) – 0.045 (2020)') },
    { k: L('Iran-økning 2028 (snitt)', 'Iran ramp 2028 (average)'), v: L('+1,0 mill. fat/dag', '+1.0 mb/d'), range: L('0,5–1,5 (2016: +0,9–1 på 4–5 mnd.)', '0.5–1.5 (2016: +0.9–1 in 4–5 months)') },
    { k: L('Olje → gass gjennomslag', 'Oil-to-gas pass-through'), v: '30 %', range: '15–45 %' },
    { k: L('OPEC+-andel kuttet', 'OPEC+ share cut'), v: L('30–70 % (etter pris)', '30–70 % (by price)'), range: L('30 % / 70 % fast (2017: 1,8 mill. fat/dag ved ≈ 50 $; 2020: 9,7 ved ≈ 20 $)', '30 % / 70 % fixed (2017: 1.8 mb/d at ≈ $50; 2020: 9.7 at ≈ $20)') },
    { k: L('Krigspremie olje 2027 / 2028', 'Oil war premium 2027 / 2028'), v: L('1 / 0,5 $', '$1 / $0.5'), range: '0–2 $' },
    { k: L('Risikopremie gass 2027–28', 'Gas risk premium 2027–28'), v: '2 €', range: '0–4 €' },
    { k: L('Opptrapping: Brent / TTF 2027', 'Escalation: Brent / TTF 2027'), v: '+18 $ / +20 €', range: '+10–30 $' },
    { k: L('Andel av historisk usikkerhet innen et utfall', 'Share of historical uncertainty within an outcome'), v: '75 %', range: '60–100 %' },
    { k: L('TTF Cal-28 (ikke observert)', 'TTF Cal-28 (not observed)'), v: L('≈ 47,6 € nominelt', '≈ €47.6 nominal'), range: '40–55 €' },
  ],
  conventions: [
    L('Alle tall er kalenderårssnitt i faste 2025-priser (Brent i USD, gass i EUR/MWh). Desember 2027-kontrakten (77 dollar nominelt) er en punktpris, ikke et årssnitt.', 'All figures are calendar-year averages in real 2025 money (Brent in USD, gas in EUR/MWh). The December 2027 contract ($77 nominal) is a point price, not an annual average.'),
    L(`Deflatorer (2025 = 1): USD-KPI 2027 ${nbN(M.usdDefl[2027])}, 2028 ${nbN(M.usdDefl[2028])}, 2031 ${nbN(M.usdDefl[2031])}; euro-HKPI 2027 ${nbN(M.eurDefl[2027])}, 2028 ${nbN(M.eurDefl[2028])}, 2031 ${nbN(M.eurDefl[2031])}. EUR/USD 1,15, 1,75 MWh per fat o.e., USD/NOK 10,0 – samme som verdimodellen.`, `Deflators (2025 = 1): US CPI 2027 ${M.usdDefl[2027]}, 2028 ${M.usdDefl[2028]}, 2031 ${M.usdDefl[2031]}; euro HICP 2027 ${M.eurDefl[2027]}, 2028 ${M.eurDefl[2028]}, 2031 ${M.eurDefl[2031]}. EUR/USD 1.15, 1.75 MWh per boe, USD/NOK 10.0 – the same as the valuation model.`),
    L('Markedsbanen bruker de nyeste terminprisene vi fant (Brent 30. nov. 2026; TTF-månedskontrakter fra oktober–november 2026, veiledende) og EIA og Verdensbanken for 2027. ECB-tallene fra august og Nasjonalbudsjettet er eldre enn gasspiggen i oktober og vises bare som referanse. IEA STEPS er et politikkscenario, ikke en markedsprognose, og brukes bare for 2029–31 (halv vekt) og 2035.', 'The market path uses the latest futures we found (Brent 30 Nov 2026; TTF monthly contracts from October–November 2026, indicative) and EIA and the World Bank for 2027. The August ECB figures and the National Budget predate the October gas spike and are shown for reference only. IEA STEPS is a policy scenario, not a market forecast, and is used only for 2029–31 (half weight) and 2035.'),
    L('Gass 2027 ligger under dagens spotpris (70–80 euro) fordi terminkurven faller gjennom 2027: januar 84,7 og desember 59,5 euro.', 'Gas 2027 sits below today\'s spot (€70–80) because the futures curve falls through 2027: January €84.7 and December €59.5.'),
  ],
  start: [
    L('Brent snittet rundt 97 dollar i 2026 (94 i 2025-priser; topp 126 dollar 30. april). Terminkurven 30. november: 94,9 (jan. 2027), 90,5 (feb.) og rundt 77 dollar (des. 2027).', 'Brent averaged about $97 in 2026 ($94 in 2025 money; peak $126 on 30 April). Futures on 30 November: $94.9 (Jan 2027), $90.5 (Feb) and about $77 (Dec 2027).'),
    L('Hormuz var tilbake på rundt 80 % av førkrigsnivå i oktober. Iran eksporterer rundt 0,25 mill. fat/dag under USAs blokade (Kpler), mot rundt 1,6 før krigen.', 'Hormuz was back at about 80 % of pre-war levels in October. Iran exports about 0.25 mb/d under the US blockade (Kpler), against about 1.6 before the war.'),
    L('IEA venter et overskudd på rundt 3,8 mill. fat/dag i 2027 hvis Gulf-eksporten normaliseres; lagrene på land er på tiårslave.', 'The IEA expects a surplus of about 3.8 mb/d in 2027 if Gulf exports normalise; onshore stocks are at decade lows.'),
    L('EUs gasslagre var 61 % fulle 6. desember (74 % året før). Qatars tog 4 og 6 (12,8 mill. tonn/år, 17 % av kapasiteten) er tilbake tidligst midt i 2029. EUs forordning 2026/261 forbyr russisk rørgass på langsiktige kontrakter fra 30. september 2027 (senest 1. november).', 'EU gas storage was 61 % full on 6 December (74 % a year earlier). Qatar\'s trains 4 and 6 (12.8 Mt/y, 17 % of capacity) return mid-2029 at the earliest. EU Regulation 2026/261 bans Russian pipeline gas on long-term contracts from 30 September 2027 (1 November at the latest).'),
  ],
  history: [
    { event: L('1991 Gulfkrigen', '1991 Gulf War'), what: L('WTI falt fra rundt 32 til 21 dollar 17. januar da luftkrigen lyktes.', 'WTI fell from about $32 to $21 on 17 January when the air campaign succeeded.'), lesson: L('Premien kan forsvinne på en dag. Her er mesteparten alt borte fra terminkurven, så vi fjerner bare 1 dollar i 2027.', 'A premium can vanish in a day. Here most of it has already left the futures curve, so we remove only $1 in 2027.') },
    { event: L('2003–04 Irak', '2003–04 Iraq'), what: L('Brent falt fra rundt 34 til 25 dollar da krigen startet i mars 2003, men steg til 38 dollar i snitt i 2004 da etterspørselen fra Kina tok av og irakisk eksport kom tregt tilbake.', 'Brent fell from about $34 to $25 when the war began in March 2003, but rose to a $38 average in 2004 as Chinese demand took off and Iraqi exports returned slowly.'), lesson: L('Fred er ikke det eneste som styrer prisen: etterspørsel og trege volumer kan snu fallet. Derfor er usikkerheten bred.', 'Peace is not the only price driver: demand and slow volumes can reverse the fall. That is why the uncertainty is wide.') },
    { event: L('2016 Iran-avtalen', '2016 Iran deal'), what: L('Eksporten økte med rundt 0,9–1 mill. fat/dag til rundt 2 mill. fat/dag innen mai 2016, delvis fra flytende lager.', 'Exports rose by about 0.9–1 mb/d to about 2 mb/d by May 2016, partly from floating storage.'), lesson: L('Iran kan øke raskt. +1,0 mill. fat/dag i snitt for 2028 er forsiktig – men infrastrukturen ble skadet i krigen i 2026.', 'Iran can ramp fast. +1.0 mb/d on average in 2028 is cautious – but infrastructure was damaged in the 2026 war.') },
    { event: L('1986, 1998 og 2014–16', '1986, 1998 and 2014–16'), what: L('Da OPEC sluttet å forsvare prisen, falt Brent 48 % (1986), 34 % (1998) og 56 % (2014–16). Amerikansk produksjon falt rundt 1 mill. fat/dag 2015–16.', 'When OPEC stopped defending the price, Brent fell 48 % (1986), 34 % (1998) and 56 % (2014–16). US output fell about 1 mb/d in 2015–16.'), lesson: L('Priskrig er et eget tilfelle (58–63 dollar), ikke sentralbanen. Skiferresponsen er kalibrert på 2014–16.', 'A price war is a separate case ($58–63), not the central path. The shale response is calibrated on 2014–16.') },
    { event: L('2009 og 2019–20 LNG-overskudd', '2009 and 2019–20 LNG gluts'), what: L('Ny LNG fra Qatar (2009) og USA og Australia (2019) møtte svak etterspørsel; europeisk gass falt rundt 40 % begge ganger.', 'New LNG from Qatar (2009) and the US and Australia (2019) met weak demand; European gas fell about 40 % both times.'), lesson: L('LNG-bølgen 2028–30 gir et stort fall uansett fred – det ligger i markedsbanen. Fred gir 3–4 euro ekstra.', 'The 2028–30 LNG wave brings a big fall with or without peace – it is in the market path. Peace adds €3–4.') },
    { event: L('2022–23 gass', '2022–23 gas'), what: L('TTF falt fra 339 euro/MWh (26. august 2022) til rundt 41 euro i snitt i 2023.', 'TTF fell from €339/MWh (26 August 2022) to an average of about €41 in 2023.'), lesson: L('Gassprisen faller fort når krisen letter – men lagrene må fylles først, så 2027 gir lite.', 'Gas falls fast once a crisis eases – but storage must be refilled first, so 2027 gives little.') },
  ],
  ncs: [
    L(`Sokkelen er verdt ${thNb(M.val.baseline)} mrd. kroner på markedsbanen og ${thNb(M.val.peace)} mrd. med fred (${nbN(chg)} %), regnet på hele prisbanen. Fallet er lite fordi fredsgapet bare varer til rundt 2034 og skatten tar 78 %.`, `The shelf is worth NOK ${thEn(M.val.baseline)} bn on the market path and NOK ${thEn(M.val.peace)} bn with peace (${chg} %), computed on the full price path. The fall is small because the peace gap only lasts until about 2034 and tax takes 78 %.`),
    L(`Gasstunge felt faller ${nbN(-M.val.gasHeavy)} % i verdi, oljetunge ${nbN(-M.val.oilHeavy)} %. Norsk gass selges til hubpris minus tariff (rundt 2 dollar per fat o.e.), så TTF-fallet slår rett igjennom.`, `Gas-heavy fields lose ${-M.val.gasHeavy} % of value, oil-heavy ${-M.val.oilHeavy} %. Norwegian gas is sold at hub prices less tariffs (about $2 per boe), so the TTF fall passes straight through.`),
    L(`Følsomhet: 1 dollar høyere Brent i alle år gir rundt ${M.val.perBrent} mrd. kroner; 1 euro/MWh høyere gass gir rundt ${M.val.perGas} mrd.`, `Sensitivity: $1 higher Brent in all years adds about NOK ${M.val.perBrent} bn; €1/MWh higher gas adds about NOK ${M.val.perGas} bn.`),
    L(`Kronen svekkes ofte når oljeprisen faller. Med USD/NOK 10,2 i stedet for 10,0 blir fredsverdien ${thNb(M.val.peaceFx)} mrd. kroner, så rundt halvparten av fallet tas igjen.`, `The krone often weakens when oil falls. With USD/NOK at 10.2 instead of 10.0 the peace value is NOK ${thEn(M.val.peaceFx)} bn, recovering about half the fall.`),
  ],
  ncsExtra: [
    L(`Med lavere gassbane (Cal-28 fra de eldre ankrene, ≈ 27 euro) er sokkelen verdt ${thNb(M.val.baselineGasLow)} mrd. på markedsbanen og ${thNb(M.val.peaceGasLow)} mrd. med fred (${nbN(Math.round((M.val.peaceGasLow / M.val.baselineGasLow - 1) * 1000) / 10)} %).`, `With a lower gas path (Cal-28 from the older anchors, ≈ €27) the shelf is worth NOK ${thEn(M.val.baselineGasLow)} bn on the market path and NOK ${thEn(M.val.peaceGasLow)} bn with peace (${Math.round((M.val.peaceGasLow / M.val.baselineGasLow - 1) * 1000) / 10} %).`),
    L(`Hvis freden holder prisene 3 dollar og 1 euro lavere også etter 2035 (lavere kostnader og risiko), blir fredsverdien ${thNb(M.val.peacePermanent)} mrd. (${nbN(Math.round((M.val.peacePermanent / M.val.baseline - 1) * 1000) / 10)} %).`, `If peace keeps prices $3 and €1 lower beyond 2035 too (lower costs and risk), the peace value is NOK ${thEn(M.val.peacePermanent)} bn (${Math.round((M.val.peacePermanent / M.val.baseline - 1) * 1000) / 10} %).`),
  ],
  risks: [
    L(`Freden ryker: opptrappingsgrenen gir Brent rundt ${Math.round(M.scenPaths.esc.oil[0])} dollar og TTF rundt ${Math.round(M.scenPaths.esc.gas[0])} euro i 2027.`, `Peace fails: the escalation branch gives Brent about $${Math.round(M.scenPaths.esc.oil[0])} and TTF about €${Math.round(M.scenPaths.esc.gas[0])} in 2027.`),
    L('OPEC+ uten UAE kan ende i priskrig: Brent 58–63 dollar i 2028–31.', 'OPEC+ without the UAE may end in a price war: Brent $58–63 in 2028–31.'),
    L('Overskuddet i 2027 kan være «på papiret» fordi lagrene er lave; da kommer fallet senere (se «fred et år senere»).', 'The 2027 surplus may be "on paper" because stocks are low; the fall then comes later (see "peace a year later").'),
    L('Hvis EU slipper russisk rørgass inn igjen, faller TTF ytterligere 3–4 euro/MWh i 2029–31 sammenlignet med fredsbanen.', 'If the EU readmits Russian pipeline gas, TTF falls a further €3–4/MWh in 2029–31 compared with the peace path.'),
  ],
  sources: [
    { org: 'EIA', pub: 'Short-Term Energy Outlook, nov. 2026', pubEn: 'Short-Term Energy Outlook, Nov 2026', url: 'https://www.eia.gov/outlooks/steo/report/global_oil.php', got: '2026-12-10' },
    { org: 'IEA', pub: 'Oil Market Report, nov. 2026', pubEn: 'Oil Market Report, Nov 2026', url: 'https://www.iea.org/reports/oil-market-report-november-2026', got: '2026-12-10' },
    { org: 'IEA', pub: 'Global Gas Security Review 2026', url: 'https://www.iea.org/reports/global-gas-security-review-2026', got: '2026-12-10' },
    { org: 'IEA', pub: 'World Energy Outlook 2026', url: 'https://www.iea.org/reports/world-energy-outlook-2026', got: '2026-12-10' },
    { org: 'Verdensbanken', orgEn: 'World Bank', pub: 'Commodity Markets Outlook, okt. 2026', pubEn: 'Commodity Markets Outlook, Oct 2026', url: 'https://www.worldbank.org/en/news/press-release/2026/10/28/commodity-markets-outlook-october-2026', got: '2026-12-10' },
    { org: 'Verdensbanken', orgEn: 'World Bank', pub: 'Pink Sheet (historiske priser)', pubEn: 'Pink Sheet (historical prices)', url: 'https://www.worldbank.org/en/research/commodity-markets', got: '2026-12-10' },
    { org: 'ECB', pub: 'Staff projections, sept. 2026', pubEn: 'Staff projections, Sep 2026', url: 'https://www.ecb.europa.eu/press/projections/html/ecb.projections202609_ecbstaff~8e340fc69d.en.html', got: '2026-12-10' },
    { org: 'Finansdepartementet', orgEn: 'Norwegian Ministry of Finance', pub: 'Nasjonalbudsjettet 2027', pubEn: 'National Budget 2027', url: 'https://www.regjeringen.no/no/dokumenter/meld.-st.-1-20262027/id3175768/', got: '2026-12-10' },
    { org: 'EU', pub: 'Forordning (EU) 2026/261', pubEn: 'Regulation (EU) 2026/261', url: 'https://eur-lex.europa.eu/eli/reg/2026/261/oj/eng', got: '2026-12-10' },
    { org: 'Dallas Fed', pub: 'Energy Survey, 1. kv. 2026', pubEn: 'Energy Survey, Q1 2026', url: 'https://www.dallasfed.org/research/surveys/des/2026/2601', got: '2026-12-10' },
    { org: 'The National', pub: 'QatarEnergy: reparasjoner (5. des. 2026)', pubEn: 'QatarEnergy repairs (5 Dec 2026)', url: 'https://thenationalnews.com/business/energy/2026/12/05/qatarenergys-damaged-facilities-to-be-back-online-ahead-of-schedule-energy-minister-says', got: '2026-12-10' },
    { org: 'S&P Global', pub: 'Arctic LNG 2 til Kina (aug. 2026)', pubEn: 'Arctic LNG 2 to China (Aug 2026)', url: 'https://www.spglobal.com/energy/en/news-research/latest-news/lng/082826-russian-lng-gains-traction-in-china-as-arctic-lng-2-deliveries-increase', got: '2026-12-10' },
    { org: 'EIA', pub: 'Iran etter sanksjonslettelsene (2016)', pubEn: 'Iran after sanctions relief (2016)', url: 'https://www.eia.gov/todayinenergy/detail.php?id=24592', got: '2026-12-10' },
    { org: 'Caldara, Cavallo, Iacoviello', pub: 'Oil price elasticities (JME 2019)', url: 'https://doi.org/10.1016/j.jmoneco.2018.08.004', got: '2026-12-10' },
    { org: 'Rystad Energy', pub: 'Russisk oljeproduksjon', pubEn: 'Russian crude production', url: 'https://www.rystadenergy.com/news/russia-crude-production-constraint', got: '2026-12-10' },
    { org: 'Goldman Sachs', pub: 'Iran-konflikten og oljeprisen', pubEn: 'The Iran conflict and oil prices', url: 'https://www.goldmansachs.com/insights/articles/how-will-the-iran-conflict-impact-oil-prices', got: '2026-12-10' },
    { org: 'Commodity Board', pub: 'Brent- og WTI-kurven (aug.–nov. 2026)', pubEn: 'Brent and WTI curve notes (Aug–Nov 2026)', url: 'https://commodity-board.com/brent-curve-stays-elevated-as-war-premium-meets-distant-contango', got: '2026-12-10' },
    { org: 'S&P Global', pub: 'Fredsavtale og oljemarkedet', pubEn: 'A peace deal and oil markets', url: 'https://www.spglobal.com/energy/en/news-research/latest-news/crude-oil/121625-factbox-what-a-russia-ukraine-peace-deal-could-mean-for-oil-markets', got: '2026-12-10' },
    { org: 'OGJ', pub: 'OPEC+ utsetter 2027-kvotene', pubEn: 'OPEC+ defers 2027 quotas', url: 'https://www.ogj.com/general-interest/economics-markets/news/55421942/opec-defers-2027-output-decision-amid-production-capacity-disputes', got: '2026-12-10' },
    { org: 'Energy Institute', pub: 'Statistical Review of World Energy', url: 'https://www.energyinst.org/statistical-review', got: '2026-12-10' },
  ],
};
fs.writeFileSync(F, JSON.stringify(d, null, 2) + '\n');
console.log('peace v3 written; shelf change', chg, '%');
