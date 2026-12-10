// Writes futures.json → peace from model_out.json plus the bilingual text. Run after model.js.
const fs = require('fs');
const M = require('./model_out.json');
const F = __dirname + '/../public/data/futures.json';
const d = JSON.parse(fs.readFileSync(F, 'utf8'));
const Y = M.Y;
const pts = (arr) => Y.map((y, i) => [y, arr[i]]);
const baseArr = (o) => Y.map((y) => o[y]);
const L = (nb, en) => ({ nb, en });
const V = M.oilVol, G = M.gasVol;

d.peace = {
  version: 2,
  asOf: '2026-12-10',
  basis: 'real2025',
  title: L('Fredsscenario', 'Peace Scenario'),
  lead: L('Hva skjer med olje- og gassprisen hvis krigen i Ukraina og konfliktene i Midtøsten (krigen mellom USA og Iran i 2026 og angrepene på skipsfarten i Gulfen og Rødehavet) ender i våpenhvile og fred innen utgangen av 2027? Scenarioet måles som en endring fra en referansebane der konfliktene ikke er løst, men holdes i sjakk. Hver drivkraft er tallfestet år for år, og summen gir fredsbanen.',
    'What happens to oil and gas prices if the war in Ukraine and the conflicts in the Middle East (the 2026 US–Iran war and the attacks on shipping in the Gulf and the Red Sea) end in a ceasefire and peace by the end of 2027? The scenario is measured as a change from a baseline in which the conflicts are unresolved but contained. Every driver is quantified year by year, and the sum gives the peace path.'),
  years: [2025, 2026, ...Y],
  conventions: [
    L('Alle tall er kalenderårssnitt i faste 2025-priser (Brent i USD, gass i EUR/MWh). Desember 2027-kontrakten (77 dollar nominelt) er en punktpris og kan ikke sammenlignes direkte med årssnittet.',
      'All figures are calendar-year averages in real 2025 money (Brent in USD, gas in EUR/MWh). The December 2027 contract ($77 nominal) is a point price and not directly comparable with the annual average.'),
    L(`Deflatorer (2025 = 1): USD-KPI 2027 ${M.usdDefl[2027]}, 2028 ${M.usdDefl[2028]}, 2031 ${M.usdDefl[2031]}; euro-HKPI 2027 ${M.eurDefl[2027]}, 2028 ${M.eurDefl[2028]}, 2031 ${M.eurDefl[2031]} (rundt 2 % i året etter energisjokket i 2026). EUR/USD ${M.EURUSD}, ${M.MWH_PER_BOE} MWh per fat o.e., USD/NOK 10,0 – samme forutsetninger som verdimodellen.`,
      `Deflators (2025 = 1): US CPI 2027 ${M.usdDefl[2027]}, 2028 ${M.usdDefl[2028]}, 2031 ${M.usdDefl[2031]}; euro-area HICP 2027 ${M.eurDefl[2027]}, 2028 ${M.eurDefl[2028]}, 2031 ${M.eurDefl[2031]} (about 2 % a year after the 2026 energy shock). EUR/USD ${M.EURUSD}, ${M.MWH_PER_BOE} MWh per boe, USD/NOK 10.0 – the same assumptions as the valuation model.`),
    L('Referansebanen inneholder allerede det markedet priser inn: Hormuz tilbake mot full flyt i løpet av 2027, IEAs overskudd, dagens terminkurve og det som er igjen av krigspremien. Fredsbanen teller bare det som kommer i tillegg – mer olje fra Iran og Russland, lavere premie og frakt, og motreaksjonene.',
      'The baseline already contains what the market prices: Hormuz back towards full flow during 2027, the IEA surplus, today\'s futures curve and what is left of the war premium. The peace path counts only what comes on top – more oil from Iran and Russia, a lower premium and freight, and the responses.'),
    L(`Volum blir til pris slik: 1 mill. fat/dag ekstra (≈ 1 % av verdens tilbud) senker Brent med ${String(M.OIL_USD_PER_MBD).replace('.', ',')} dollar (≈ 6 %), i tråd med kortsiktige tilbuds- og etterspørselselastisiteter på rundt 0,1 hver (Caldara mfl. 2019). Halvparten av fjorårets lageroverheng henger igjen. For gass senker 10 mrd. Sm³ ekstra LNG (≈ 1,7 % av LNG-handelen) TTF med 1,5–2,5 euro/MWh, avtagende etter hvert som LNG-bølgen gjør markedet slakkere.`,
      `Volume becomes price like this: an extra 1 mb/d (≈ 1 % of world supply) lowers Brent by $${M.OIL_USD_PER_MBD} (≈ 6 %), in line with short-run supply and demand elasticities of about 0.1 each (Caldara et al. 2019). Half of last year's stock overhang remains. For gas, an extra 10 bcm of LNG (≈ 1.7 % of LNG trade) lowers TTF by €1.5–2.5/MWh, declining as the LNG wave loosens the market.`),
  ],
  oil: {
    actual: [[2025, 69], [2026, 94]],
    baseline: pts(baseArr(M.oilBase)),
    peace: pts(M.oilPeace),
    low: pts(M.oilP10),
    high: pts(M.oilP90),
    weighted: pts(M.wOil),
    anchors: [
      { y: 2027, src: L('EIA STEO nov. 2026', 'EIA STEO Nov 2026'), nom: 86, real: 81.4 },
      { y: 2027, src: L('Verdensbanken CMO okt. 2026', 'World Bank CMO Oct 2026'), nom: 79, real: 74.7 },
      { y: 2027, src: L('Terminkurven Cal-27, 30. nov. 2026 (≈)', 'Futures strip Cal-27, 30 Nov 2026 (≈)'), nom: 83, real: 78.5 },
      { y: 2028, src: L('ECB, terminpriser 19. aug. 2026', 'ECB, futures 19 Aug 2026'), nom: 73.6, real: 68.1 },
      { y: 2028, src: L('Terminkurven Cal-28 (≈, ekstrapolert)', 'Futures strip Cal-28 (≈, extrapolated)'), nom: 73, real: 67.5 },
      { y: 2028, src: L('IEA WEO 2026 STEPS (68 → 75 dollar i 2035)', 'IEA WEO 2026 STEPS ($68 → $75 in 2035)'), nom: null, real: 70.1 },
    ],
    volumes: { unit: L('mill. fat/dag', 'mb/d'), rows: [
      { name: L('Iran eksporterer igjen', 'Iran exports again'), how: L('Blokaden oppheves tidlig i 2028; eksporten fra 0,25 mot 1,55 mill. fat/dag. Etter atomavtalen i 2016 doblet Iran eksporten til rundt 2 mill. fat/dag på fire måneder.', 'Blockade lifted early 2028; exports from 0.25 towards 1.55 mb/d. After the 2016 nuclear deal Iran doubled exports to about 2 mb/d in four months.'), vals: V.iran },
      { name: L('Sanksjoner mot Russland lettes', 'Russian sanctions eased'), how: L('Ledig kapasitet 0,6–0,7 mill. fat/dag (Rystad); færre angrep på raffinerier. Energivåpenhvilen fra oktober 2026 ligger allerede i referansebanen.', 'Spare capacity 0.6–0.7 mb/d (Rystad); fewer refinery strikes. The October 2026 energy ceasefire is already in the baseline.'), vals: V.russia },
      { name: L('Gulfen: resten av normaliseringen', 'Gulf: the rest of normalisation'), how: L('Forsikring og eskorte gjør at de siste fatene kommer raskere enn i referansebanen.', 'Insurance and escorts bring the last barrels back sooner than in the baseline.'), vals: V.gulf },
      { name: L('Lagre fylles opp (motvekt)', 'Stock rebuilding (offset)'), how: L('Beredskaps- og kommersielle lagre bygges opp igjen etter trekkene i 2026 når prisen faller.', 'Strategic and commercial stocks are rebuilt after the 2026 draws as prices fall.'), vals: V.restock },
      { name: L('OPEC+ kutter (motvekt)', 'OPEC+ cuts (offset)'), how: L('Saudi-Arabias budsjettbalanse krever langt over 80 dollar; OPEC+ (uten UAE) kutter rundt halvparten av de nye fatene, med ett halvårs forsinkelse.', 'Saudi fiscal break-even is well above $80; OPEC+ (without the UAE) cuts about half of the new barrels, with a half-year lag.'), vals: V.opec },
      { name: L('Skifer og andre utenfor OPEC (motvekt)', 'Shale and other non-OPEC (offset)'), how: L('Nye skiferbrønner trenger 66 dollar WTI (Dallas Fed, 1. kv. 2026) ≈ 68 dollar Brent i 2025-priser. Under det faller boringen med 12–18 måneders forsinkelse, som i 2015–16.', 'New shale wells need $66 WTI (Dallas Fed, Q1 2026) ≈ $68 Brent in 2025 money. Below that, drilling falls with a 12–18-month lag, as in 2015–16.'), vals: V.shale },
      { name: L('Etterspørsel (motvekt)', 'Demand (offset)'), how: L('Lavere pris og gjenoppbygging i Ukraina og Gulfen; elektrifiseringen fra 2026 reverseres ikke.', 'Lower prices and reconstruction in Ukraine and the Gulf; the 2026 electrification push is not reversed.'), vals: V.demand },
    ], net: M.OB.net, overhang: M.OB.S },
    bridge: [
      { name: L('Krigspremien forsvinner', 'War premium removed'), how: L('Den delen av premien som fortsatt ligger i referansebanen (Goldman anslo over 20 dollar på toppen).', 'The part of the premium still in the baseline (Goldman put it above $20 at the peak).'), vals: M.OB.prem },
      { name: L('Frakt og forsikring', 'Freight and insurance'), how: L('Rødehavet og Hormuz åpne: Gulf-olje blir billigere levert i Europa, og Brent mister litt mot andre oljer.', 'Red Sea and Hormuz open: Gulf crude is cheaper delivered to Europe, so Brent loses a little against other grades.'), vals: M.OB.frt },
      { name: L('Volum (netto, med lageroverheng)', 'Volume (net, with stock overhang)'), how: L(`Netto volum fra tabellen over, pluss halvparten av fjorårets overheng, × ${String(M.OIL_USD_PER_MBD).replace('.', ',')} dollar per mill. fat/dag.`, `Net volume from the table above, plus half of last year's overhang, × $${M.OIL_USD_PER_MBD} per mb/d.`), vals: M.OB.vol },
    ],
    delta: M.OB.tot,
  },
  gas: {
    actual: [[2025, 36], [2026, 50]],
    baseline: pts(baseArr(M.gasBase)),
    peace: pts(M.gasPeace),
    low: pts(M.gasP10),
    high: pts(M.gasP90),
    weighted: pts(M.wGas),
    anchors: [
      { y: 2027, src: L('ECB, terminpriser 19. aug. 2026 (+4 for lave lagre)', 'ECB, futures 19 Aug 2026 (+4 for low storage)'), nom: 43.3, real: 41.3 },
      { y: 2028, src: L('ECB, terminpriser 19. aug. 2026', 'ECB, futures 19 Aug 2026'), nom: 30.3, real: 28.3 },
      { y: 2028, src: L('Nasjonalbudsjettet 2027: 9,2 USD/MMBtu', 'Norwegian National Budget 2027: USD 9.2/MMBtu'), nom: 27.3, real: 25.5 },
      { y: 2035, src: L('IEA WEO 2026 STEPS: EUs importpris 5,7 USD/MMBtu', 'IEA WEO 2026 STEPS: EU import price USD 5.7/MMBtu'), nom: null, real: 16.9 },
    ],
    volumes: { unit: L('mrd. Sm³ LNG per år', 'bcm LNG per year'), rows: [
      { name: L('Qatar reparerer raskere', 'Qatar repairs faster'), how: L('Fred lar QatarEnergy gjenoppbygge de ødelagte 17 % og holde oppstarten av North Field East (32 mill. tonn/år). I referansebanen tar det opptil fem år.', 'Peace lets QatarEnergy rebuild the destroyed 17 % and keep North Field East (32 Mt/y) on schedule. In the baseline it takes up to five years.'), vals: G.qatar },
      { name: L('Russisk LNG til Asia', 'Russian LNG to Asia'), how: L('Sanksjonslettelser for Arctic LNG 2 (≈ 27 mrd. Sm³ kapasitet) frigjør amerikanske og qatarske laster til Europa. EU-forbudet holder russisk gass ute av EU.', 'Sanctions relief for Arctic LNG 2 (≈ 27 bcm capacity) frees US and Qatari cargoes for Europe. The EU ban keeps Russian gas out of the EU.'), vals: G.russLng },
      { name: L('Kortere seilaser', 'Shorter voyages'), how: L('Rødehavet og Hormuz åpne gir mer effektiv LNG-flåte.', 'Open Red Sea and Hormuz make the LNG fleet go further.'), vals: G.ship },
      { name: L('EU-lagre fylles raskere (motvekt)', 'EU storage refilled faster (offset)'), how: L('Etter 61 % fylling i desember 2026 kjøper Europa mer når prisen faller.', 'After 61 % in December 2026, Europe buys more as prices fall.'), vals: G.storage },
      { name: L('Etterspørsel (motvekt)', 'Demand (offset)'), how: L('Asiatisk kraft og europeisk industri bruker mer gass til lavere pris.', 'Asian power and European industry use more gas at lower prices.'), vals: G.demand },
    ], net: M.GB.net },
    bridge: [
      { name: L('Risikopremie', 'Risk premium'), how: L('Mindre premie for Hormuz-LNG, angrep på infrastruktur og vinterrisiko.', 'Smaller premium for Hormuz LNG, infrastructure attacks and winter risk.'), vals: M.GB.prem },
      { name: L('Volum (netto LNG)', 'Volume (net LNG)'), how: L(`Netto LNG fra tabellen over × ${M.GAS_EUR_PER_BCM.join(' / ').replace(/\./g, ',')} euro/MWh per mrd. Sm³.`, `Net LNG from the table above × ${M.GAS_EUR_PER_BCM.join(' / ')} €/MWh per bcm.`), vals: M.GB.vol },
      { name: L('Oljekoblingen', 'Oil link'), how: L('Oljeindekserte LNG-kontrakter (12,5 % av Brent) i Asia; om lag 30 % slår gjennom på TTF.', 'Oil-indexed LNG contracts (12.5 % of Brent) in Asia; about 30 % passes through to TTF.'), vals: M.GB.link },
    ],
    delta: M.GB.tot,
  },
  bands: L(`Lav og høy er P10 og P90 for årssnittet, gitt fred. Bredden følger historiske prognosefeil (EIA, AEO Retrospective Review) og implisitt volatilitet i opsjoner: ±${Math.round(M.sOil[1] * 128)} % for Brent og ±${Math.round(M.sGas[1] * 128)} % for gass i 2028, voksende til ±${Math.round(M.sOil[4] * 128)} % og ±${Math.round(M.sGas[4] * 128)} % i 2031. Olje og gass er korrelert (ρ ≈ 0,5): en lav oljepris trekker gassen ned gjennom oljekoblingen og konkurransen om LNG.`,
    `Low and high are the P10 and P90 of the annual average, given peace. The width follows historical forecast errors (EIA, AEO Retrospective Review) and option-implied volatility: ±${Math.round(M.sOil[1] * 128)} % for Brent and ±${Math.round(M.sGas[1] * 128)} % for gas in 2028, widening to ±${Math.round(M.sOil[4] * 128)} % and ±${Math.round(M.sGas[4] * 128)} % in 2031. Oil and gas are correlated (ρ ≈ 0.5): a low oil price pulls gas down through the oil link and the competition for LNG.`),
  probs: { full: M.P.full, me: M.P.me, ua: M.P.ua, none: M.P.none },
  cases: [
    { name: L('Full fred innen 2027 (sentral)', 'Full peace by 2027 (central)'), p: M.P.full, oil: M.OB.tot, gas: M.GB.tot },
    { name: L('Bare Midtøsten', 'Middle East only'), p: M.P.me, oil: M.meOil, gas: M.meGas },
    { name: L('Bare Ukraina', 'Ukraine only'), p: M.P.ua, oil: M.uaOil, gas: M.uaGas },
    { name: L('Ingen fred (referansebanen)', 'No peace (the baseline)'), p: M.P.none, oil: Y.map(() => 0), gas: Y.map(() => 0) },
    { name: L('Fred et år senere (slutten av 2028)', 'Peace a year later (end-2028)'), p: null, oil: M.slipOil, gas: M.slipGas },
    { name: L('Fred + priskrig i OPEC+', 'Peace + OPEC+ price war'), p: null, oil: Y.map((y, i) => Math.round((M.oilPriceWar[i] - M.oilBase[y]) * 10) / 10), gas: null },
    { name: L('Fred + russisk rørgass delvis tilbake', 'Peace + Russian pipeline gas partly back'), p: null, oil: null, gas: Y.map((y, i) => Math.round((M.gasRuPipe[i] - M.gasBase[y]) * 10) / 10) },
    { name: L('Fred + stram OPEC+ og sterk etterspørsel', 'Peace + firm OPEC+ and strong demand'), p: null, oil: Y.map((y, i) => Math.round((M.oilFirm[i] - M.oilBase[y]) * 10) / 10), gas: Y.map((y, i) => Math.round((M.gasFirm[i] - M.gasBase[y]) * 10) / 10) },
  ],
  probNote: L('Sannsynlighetene er Feltverdis skjønn: full fred i begge regioner innen 12 måneder er krevende, delvis fred er mer sannsynlig. Den vektede banen er referansebanen pluss de sannsynlighetsvektede endringene.',
    'The probabilities are Feltverdi\'s judgement: full peace in both regions within 12 months is demanding; partial peace is more likely. The weighted path is the baseline plus the probability-weighted changes.'),
  longrun: { years: M.LY, oilBase: M.oilLR, oilPeace: M.oilLR.map((v, i) => Math.round((v + M.gapO[i]) * 10) / 10), gasBase: M.gasLR, gasPeace: M.gasLR.map((v, i) => Math.round((v + M.gapG[i]) * 10) / 10),
    note: L('Etter 2031 glir referansebanen mot IEAs STEPS-bane for 2035 (75 dollar og rundt 17 euro/MWh), og forskjellen halveres hvert år. Fra 2035 og ut feltenes levetid (2050) er prisene flate i faste priser og like i begge baner – freden endrer ikke langsiktig marginalkost. Unntak: hvis russisk rørgass kommer varig tilbake til EU, ligger gassen 2–3 euro/MWh lavere på lang sikt.',
      'After 2031 the baseline glides to the IEA STEPS path for 2035 ($75 and about €17/MWh), and the gap halves each year. From 2035 to the end of field life (2050) prices are flat in real terms and equal in both paths – peace does not change long-run marginal cost. Exception: if Russian pipeline gas returns to the EU for good, gas sits €2–3/MWh lower in the long run.') },
  start: [
    L('Brent snittet rundt 97 dollar i 2026 (94 i 2025-priser; topp 126 dollar 30. april). Terminkurven faller bratt: rundt 95 dollar for januar 2027 og 77 dollar for desember 2027.', 'Brent averaged about $97 in 2026 ($94 in 2025 money; peak $126 on 30 April). The futures curve falls steeply: about $95 for January 2027 and $77 for December 2027.'),
    L('Oljestrømmen gjennom Hormuz var tilbake på rundt 80 % av førkrigsnivå i oktober. Iran eksporterer bare rundt 0,25 mill. fat/dag under USAs blokade (Kpler), mot rundt 1,6 før krigen.', 'Oil flows through Hormuz were back at about 80 % of pre-war levels in October. Iran exports only about 0.25 mb/d under the US blockade (Kpler), against about 1.6 before the war.'),
    L('IEA venter et overskudd på rundt 3,8 mill. fat/dag i 2027 hvis Gulf-eksporten normaliseres. Lagrene på land er på tiårslave, så en del av overskuddet går til å fylle dem.', 'The IEA expects a surplus of about 3.8 mb/d in 2027 if Gulf exports normalise. Onshore stocks are at decade lows, so part of the surplus goes into refilling them.'),
    L('Gasslagrene i EU var 61 % fulle 6. desember (74 % året før), og rundt 17 % av Qatars LNG-kapasitet er ødelagt. EUs forordning 2026/261 forbyr russisk rørgass på langsiktige kontrakter fra 30. september 2027 (senest 1. november 2027).', 'EU gas storage was 61 % full on 6 December (74 % a year earlier), and about 17 % of Qatar\'s LNG capacity is destroyed. EU Regulation 2026/261 bans Russian pipeline gas on long-term contracts from 30 September 2027 (1 November 2027 at the latest).'),
  ],
  history: [
    { event: L('1991 Gulfkrigen', '1991 Gulf War'), what: L('WTI falt fra rundt 32 til 21 dollar 17. januar da luftkrigen lyktes.', 'WTI fell from about $32 to $21 on 17 January when the air campaign succeeded.'), lesson: L('Premien kan forsvinne på en dag – men her kommer freden gradvis, og mye er priset inn. Derfor bare −1,5 dollar i 2027.', 'The premium can vanish in a day – but here peace comes gradually and much is priced in. Hence only −$1.5 in 2027.') },
    { event: L('2003 Irak', '2003 Iraq'), what: L('Brent falt fra rundt 34 dollar i slutten av februar til rundt 25 dollar da krigen startet i mars (−25 %).', 'Brent fell from about $34 in late February to about $25 when the war began in March (−25 %).'), lesson: L('Premien forsvinner når utfallet blir klart, ikke når fatene kommer: premien er størst i 2028.', 'The premium goes when the outcome is clear, not when barrels arrive: the premium effect peaks in 2028.') },
    { event: L('2016 Iran-avtalen', '2016 Iran deal'), what: L('Eksporten doblet seg til rundt 2 mill. fat/dag innen mai 2016, fire måneder etter at sanksjonene ble lettet.', 'Exports doubled to about 2 mb/d by May 2016, four months after sanctions were lifted.'), lesson: L('Iran kan øke raskt: +1,0 mill. fat/dag i snitt for 2028 er forsiktig.', 'Iran can ramp fast: +1.0 mb/d on average in 2028 is cautious.') },
    { event: L('1986 og 2014–16', '1986 and 2014–16'), what: L('Da Saudi-Arabia sluttet å forsvare prisen, falt Brent fra 28 til 14 dollar (1985–86) og fra 99 til 44 dollar (2014–16). Amerikansk produksjon falt rundt 1 mill. fat/dag fra 2015 til 2016.', 'When Saudi Arabia stopped defending the price, Brent fell from $28 to $14 (1985–86) and from $99 to $44 (2014–16). US output fell about 1 mb/d from 2015 to 2016.'), lesson: L('Priskrig er lav bane, ikke sentral: OPEC+ trenger høyere priser nå. Skiferen svarer med 12–18 måneders forsinkelse.', 'A price war is the low case, not central: OPEC+ needs higher prices now. Shale responds with a 12–18-month lag.') },
    { event: L('1998', '1998'), what: L('Irakisk olje (olje for mat) og høyere OPEC-kvoter møtte svak asiatisk etterspørsel; Brent snittet 13 dollar (−34 %).', 'Iraqi oil-for-food barrels and higher OPEC quotas met weak Asian demand; Brent averaged $13 (−34 %).'), lesson: L('Sanksjonerte fat tilbake i et slakt marked gir store fall – som i 2027–28.', 'Sanctioned barrels returning into a loose market cause big falls – as in 2027–28.') },
    { event: L('2022–23 gass', '2022–23 gas'), what: L('TTF falt fra 339 euro/MWh (26. august 2022) til rundt 41 euro i snitt i 2023, da LNG-importen økte og etterspørselen falt rundt 15 %.', 'TTF fell from €339/MWh (26 August 2022) to an average of about €41 in 2023 as LNG imports rose and demand fell about 15 %.'), lesson: L('Gassprisen faller fort når volum kommer – men lagrene må fylles først, så fallet i 2027 er lite.', 'Gas falls fast when volume arrives – but storage must be refilled first, so the 2027 fall is small.') },
    { event: L('Desember 2025', 'December 2025'), what: L('Brent falt under 60 dollar på håp om en avtale mellom Russland og Ukraina (S&P Global).', 'Brent fell below $60 on hopes of a Russia–Ukraine deal (S&P Global).'), lesson: L('Russland alene beveget prisen mye i et slakt marked; i dag ligger energivåpenhvilen allerede i prisen, så «bare Ukraina» gir bare −1 til −1,5 dollar.', 'Russia alone moved prices a lot in a loose market; today the energy ceasefire is already priced, so "Ukraine only" gives just −$1 to −1.5.') },
  ],
  ncs: [
    L('Gass faller mer enn olje i prosent: 2028–31 i snitt −16 % for TTF mot −9 % for Brent. Gasstunge felt taper altså mest. Norsk gass selges til hubpris (TTF/NBP) minus tariff (rundt 2 dollar per fat o.e.), så TTF-fallet slår rett igjennom.',
      'Gas falls more than oil in percentage terms: on average 2028–31, −16 % for TTF against −9 % for Brent. Gas-heavy fields therefore lose most. Norwegian gas is sold at hub prices (TTF/NBP) less tariffs (about $2 per boe), so the TTF fall passes straight through.'),
    L('Skattesystemet demper: med 78 % marginalskatt og fradrag for kostnader bærer staten mesteparten av inntektsfallet.',
      'The tax system cushions: with a 78 % marginal tax rate and cost deductions, the state bears most of the revenue loss.'),
    L('Verdien av sokkelen er mest følsom for 2027–2034. Fra 2035 er prisene like i begge baner, så den langsiktige verdien endres lite.',
      'Shelf value is most sensitive to 2027–2034. From 2035 prices are equal in both paths, so long-run value changes little.'),
  ],
  risks: [
    L('Freden ryker eller blir delvis → referansebanen eller høyere (Goldmans risikobane: rundt 100 dollar i 2027). Dette ligger i den vektede banen.', 'Peace fails or is partial → the baseline or higher (Goldman\'s risk case: about $100 in 2027). This is in the weighted path.'),
    L('OPEC+ uten UAE kan sprekke og ende i priskrig (se tabellen over).', 'OPEC+ without the UAE may split and end in a price war (see the table above).'),
    L('Overskuddet i 2027 kan vise seg å være «på papiret» fordi lagrene er lave; da kommer prisfallet senere.', 'The 2027 surplus may prove to be "on paper" because stocks are low; the price fall then comes later.'),
    L('En politisk beslutning om å slippe russisk rørgass inn i EU igjen vil trekke gassprisen ned 3–6 euro/MWh fra 2029.', 'A political decision to let Russian pipeline gas back into the EU would pull gas down €3–6/MWh from 2029.'),
  ],
  sources: [
    { org: 'EIA', pub: 'Short-Term Energy Outlook, nov. 2026', pubEn: 'Short-Term Energy Outlook, Nov 2026', url: 'https://www.eia.gov/outlooks/steo/report/global_oil.php' },
    { org: 'IEA', pub: 'Oil Market Report, nov. 2026', pubEn: 'Oil Market Report, Nov 2026', url: 'https://www.iea.org/reports/oil-market-report-november-2026' },
    { org: 'IEA', pub: 'Global Gas Security Review 2026', url: 'https://www.iea.org/reports/global-gas-security-review-2026' },
    { org: 'IEA', pub: 'World Energy Outlook 2026', url: 'https://www.iea.org/reports/world-energy-outlook-2026' },
    { org: 'Verdensbanken', orgEn: 'World Bank', pub: 'Commodity Markets Outlook, okt. 2026', pubEn: 'Commodity Markets Outlook, Oct 2026', url: 'https://www.worldbank.org/en/news/press-release/2026/10/28/commodity-markets-outlook-october-2026' },
    { org: 'ECB', pub: 'Staff projections, sept. 2026', pubEn: 'Staff projections, Sep 2026', url: 'https://www.ecb.europa.eu/press/projections/html/ecb.projections202609_ecbstaff~8e340fc69d.en.html' },
    { org: 'Finansdepartementet', orgEn: 'Norwegian Ministry of Finance', pub: 'Nasjonalbudsjettet 2027', pubEn: 'National Budget 2027', url: 'https://www.regjeringen.no/no/dokumenter/meld.-st.-1-20262027/id3175768/' },
    { org: 'EU', pub: 'Forordning (EU) 2026/261', pubEn: 'Regulation (EU) 2026/261', url: 'https://eur-lex.europa.eu/eli/reg/2026/261/oj/eng' },
    { org: 'Dallas Fed', pub: 'Energy Survey, 1. kv. 2026', pubEn: 'Energy Survey, Q1 2026', url: 'https://www.dallasfed.org/research/surveys/des/2026/2601' },
    { org: 'EIA', pub: 'Iran etter sanksjonslettelsene (2016)', pubEn: 'Iran after sanctions relief (2016)', url: 'https://www.eia.gov/todayinenergy/detail.php?id=24592' },
    { org: 'EIA', pub: 'AEO Retrospective Review', url: 'https://www.eia.gov/outlooks/aeo/retrospective/' },
    { org: 'Caldara, Cavallo, Iacoviello', pub: 'Oil price elasticities (JME 2019)', url: 'https://doi.org/10.1016/j.jmoneco.2018.08.004' },
    { org: 'Rystad Energy', pub: 'Russisk oljeproduksjon', pubEn: 'Russian crude production', url: 'https://www.rystadenergy.com/news/russia-crude-production-constraint' },
    { org: 'Goldman Sachs', pub: 'Iran-konflikten og oljeprisen', pubEn: 'The Iran conflict and oil prices', url: 'https://www.goldmansachs.com/insights/articles/how-will-the-iran-conflict-impact-oil-prices' },
    { org: 'S&P Global', pub: 'Fredsavtale og oljemarkedet', pubEn: 'A peace deal and oil markets', url: 'https://www.spglobal.com/energy/en/news-research/latest-news/crude-oil/121625-factbox-what-a-russia-ukraine-peace-deal-could-mean-for-oil-markets' },
    { org: 'OGJ', pub: 'OPEC+ utsetter 2027-kvotene', pubEn: 'OPEC+ defers 2027 quotas', url: 'https://www.ogj.com/general-interest/economics-markets/news/55421942/opec-defers-2027-output-decision-amid-production-capacity-disputes' },
    { org: 'Energy Institute', pub: 'Statistical Review of World Energy 2025', url: 'https://www.energyinst.org/statistical-review' },
    { org: 'Dallas Fed', pub: 'Oljemarkedet 1991', pubEn: 'Oil markets 1991', url: 'https://www.dallasfed.org/~/media/documents/research/swe/1991/swe9102a.pdf' },
  ],
};
// drop the v1 driver lists
fs.writeFileSync(F, JSON.stringify(d, null, 2) + '\n');
console.log('peace v2 written');
