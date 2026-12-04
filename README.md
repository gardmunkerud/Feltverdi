# Feltverdi.no

Feltverdi.no estimates the after-tax value of every oil and gas field on the Norwegian Continental Shelf. You can look at a single field or switch to company mode, which adds up a company's shares across all its fields. The site is free and public, in Norwegian and English.

- **Overview:** the value of the whole shelf, a field map, the most valuable fields, and value by sea area, product and owner.
- **Valuation, field mode:** key figures, a production history and forecast chart, an after-tax cash flow chart, and the licensees with each one's share of the value. You can value any owner's share or enter your own, override the field's assumptions, see the cash flow year by year, and export it as CSV.
- **Valuation, company mode:** total value, net production and reserves, the largest value contributors, and every field share the company owns.
- **Rankings:** fields and companies in sortable, filterable tables.
- **Method:** how the model calculates, and its limitations.
- **Global assumptions** at the top of every page: Brent, gas price (€/MWh), USD/NOK and discount rate. Everything recalculates instantly in the browser. The assumptions, field overrides, language and currency are stored locally in the browser.

## Setup

```
npm.cmd install          # also copies Chart.js, Leaflet and the Inter font into public/vendor
npm.cmd run build:data   # downloads Sodir data and the base map into public/data
npm.cmd run dev          # http://localhost:3300
npm.cmd test             # tests for the valuation engine
```

`npm run build:data -- --cache` rebuilds from the downloaded raw files in `data/raw` without fetching again.

## Architecture

The site is static. `public/` can be hosted anywhere, for example Netlify, Cloudflare Pages or GitHub Pages, as long as `npm run build:vendor` and `npm run build:data` have been run first. `server.js` is only a local development server with security headers.

```
scripts/build-data.js   fetches Sodir FactPages (CSV) → public/data/fields.json, plus Natural Earth → public/data/coast.json
scripts/copy-vendor.js  copies browser libraries from node_modules into public/vendor
public/js/valuation.js  the valuation engine (works in both the browser and Node)
public/js/app.js        the front end (hash routes: #/, #/felt/<slug>, #/selskap/<slug>, #/rangering, #/metode)
public/js/i18n.js       Norwegian and English text, plus the method page
public/css/styles.css   design (dark theme, Inter font)
tests/                  node --test
```

**Merged assets:** fields that Sodir lists separately but that are developed and known as one asset are combined into a single field in [scripts/merge-fields.js](scripts/merge-fields.js). So far this covers **Yggdrasil**, which is Hugin, Munin, Fulla and Hugin Satellitter.

**Norwegian status texts:** Sodir publishes four sections of each field description in Norwegian (reservoir, recovery, transport and development), but the Status section only in English.
- [data/status-nb.json](data/status-nb.json) holds a Norwegian translation of every status text, stored together with the English text it was translated from.
- [scripts/status-nb.js](scripts/status-nb.js) adds `statusTextNb` to each field, as part of build-data. It uses a translation only while its English source still matches Sodir's current text.
- When Sodir rewrites a status, the Norwegian page shows the English original, labelled as such, until the translation is updated.
- `node scripts/status-nb.js` lists the texts that need translating.

**Menu:** there is no Verdsett item. Field and company pages are reached from Rangering, and Rangering is highlighted while they are open. Norwegian amounts stay in milliarder all the way up (1 470 mrd., never 1,47 bill.); English switches to tn from a million million.
- Production, investments and reserves are added together.
- Owner shares are weighted by each part's recoverable volumes.
- The field page links to each part's Sodir page.
- The deal analysis converts stakes in a part into a stake in the merged field.

**Phones (rule for every change):** the phone version must look as good as the desktop version, or better.
- The bottom tab bar is built by `app.js` from the desktop menu (`<nav class="nav">` in `index.html`): the first four items go in the bar and the rest under "Mer", in the same order. Change the menu only in `index.html`; never hand-write phone menu items.
- Tables use the full card width with compact cells. A table still wider than the screen keeps its first column fixed while the rest scrolls, with a fade on the right edge (`markScrollTables`). Main list tables (Rangering, Nye funn) hide secondary columns so they fit without scrolling.
- The "i" icons and reference marks get a finger-sized tap area on touch screens.
- Charts with years along the bottom use `yearTicks()` for the x-axis ticks: round years only (every 1, 2, 5, 10, 20 … years), never tilted, at most 6 labels on a phone and 12 on a wider screen. Use it for every new year chart instead of `maxTicksLimit`.
- Check a new page at 390 px width (iPhone) before shipping: no sideways page scroll, no clipped labels, readable text.

## New discoveries ("Nye funn")

The page lists every discovery that has no plan for development and operation (PDO) yet. It is set up like Rangering: you can search, filter by sea area and status, and sort any column. The data comes from [scripts/build-discoveries.js](scripts/build-discoveries.js), which writes public/data/discoveries.json. build-data runs it at the end, or you can run `npm run build:discoveries`.

- **Which discoveries:** those Sodir lists as "production in clarification phase", "production likely but unclarified" or "production not evaluated". Discoveries where production is unlikely are left out, because Sodir gives them no resource estimate.
- **Columns:** operator, discovery well and year, and Sodir's resource estimate (from the `discovery_reserves` table, in million boe). The table also shows the likely concept and an estimated development cost, in total and per barrel.
- **Cost model:** it is calibrated each time the data is built, from what developments on the shelf have actually cost. Each field's total investment (history plus Sodir's expected future investment) is converted to real 2025 USD and fitted as cost = a × volume^b.
  - Subsea tie-backs use fields approved since 2015: about 26 fields, b ≈ 0.82, a tight fit.
  - Standalone developments use fields approved since 2005: about 15 fields, b ≈ 0.87.
  - The Barents Sea gets 20 % extra. The range shown is ± one standard deviation of the fit.
- **Concept:** a discovery is a tie-back to the nearest field with its own platform or FPSO, producing or approved, when that field is within 50 km (80 km for gas) and the discovery holds under 300 million boe. Otherwise it is a standalone development.
  - Gas discoveries only tie back to fields that handle gas.
  - Snøhvit and Ormen Lange count as gas hubs, even though their plants are on land.
- **Net present value:** each discovery is valued in the browser with `V.valueDiscovery`, using the same model as the fields and the user's assumptions. It is treated as a field that has not started. Volumes are Sodir's estimate with no reserve growth. Investment is the estimate above: 80 % spread over the build years (3 for a tie-back, 5 for a standalone development, set with the `devYears` override), the rest as drilling per barrel. Opex and removal cost come from seabed templates and subsea wells (about one well per 8 million boe), plus an FPSO for a standalone development; tie-backs pay the host's tariff. First production is 1–3 years to a PDO (by Sodir status) plus the build time, set with the `startIndex` override. The value is for 100 % of the discovery and is shown as a column and as a total next to the development cost.
- **Discovery pages:** each discovery has its own page at `#/funn/<npdid>`, set up like a field page.
  - **Top of the page:** tags (status, area, type, operator, well, licence, concept, a link to Sodir) and a value-for picker (100 % or a licensee's share).
  - **Key figures:** net present value, resources, plateau or peak rate, first and last production year, tax, development cost.
  - **Charts:** production profile and after-tax cash flow.
  - **Licensees:** from `licence_licensee_hst`, the current licensees of the production licence. Unit areas are not split, so they have none.
  - **Overrides:** development cost, plateau years and decline, saved in localStorage `fv:fov`.
  - **Cash flow table:** year by year.
  - The Nye funn list links to these pages instead of Sodir's.
- **Production profile by size:** discoveries under 20 MMboe have no plateau and a plateau rate of 25 % of the volume per year. The steps are 20–50: 1 year at 20 %; 50–100: 2 years at 16 %; 100–250: 3 years at 13 %; 250–600: 4 years at 11 %; larger: 5 years at 10 % (`DISCOVERY_PROFILE`). The decline after the plateau is fitted so the discovery produces Sodir's estimate. Wisting gets 4 years at about 141 kboe/d.
- **Manual corrections:** [data/discovery-overrides.json](data/discovery-overrides.json) holds changes Sodir has not registered yet. So far there is one: Peon's operator is Vår Energi after the deal. build-discoveries applies the file on every build and keeps Sodir's value as `sodirOperator`, and the discovery page shows the note. Remove an entry once Sodir's data shows the change.
- **Map:** the page has a Leaflet map of the discoveries (following the filters). Circles are sized by resources and coloured by type, with producing fields shown faintly; a click opens the discovery page.
- **In company values:** `companyValue(name)` = fields + the company's licence share of each discovery's value (`state.findVals`, computed in `recompute()` with the user's assumptions and discovery overrides).
  - **Rangering → Selskaper:** shows Verdi felt / Nye funn / Totalt, sorted by total.
  - **Front page:** the largest-owners bars use the total.
  - **Company pages:** the value includes discoveries, with a "Nye funn" table.
  - **Discovery-only companies:** companies that hold only discoveries (Wellesley, Source Energy) are listed too.
  - **Unit areas:** discoveries there have no licensee list, so their value (about 3 % of the total) is not assigned to companies.
- **Checks:** Wisting comes out as a standalone development at about USD 11 bn (NOK 114 bn), close to public estimates of around NOK 100 bn. Tie-backs land at USD 13–22 per boe, like Tyrving, Symra and Ørn.

## Futures

The Futures page shows the outlook for oil and European gas prices (the market where Norwegian gas is sold) and what the outlook means for the shelf.

- **Data:** [public/data/futures.json](public/data/futures.json), curated by hand. Every series carries its publication, date, link, price basis (real 2025 USD, real 2027 USD or nominal) and type (scenario, forecast or futures). The numbers are quoted as published.
  - **IEA, World Energy Outlook 2026, table 2.2:** IEA crude oil and EU gas import prices for 2025, 2035 and 2050 (CC BY 4.0). Only the main scenario is shown, Stated Policies (STEPS): oil 68 / 75 / 70 USD/bbl, gas 11.1 / 5.7 / 8.9 USD/MBtu. It builds on adopted and announced policies and lies close to futures and the National Budget. CPS, ARC and NZE were left out to keep the page simple.
  - **EIA, AEO2026:** the baseline Brent path. It was run in January 2026, before the crisis.
  - **World Bank, CMO October 2026:** Brent for 2026–27. Its European gas forecast table was not yet available, so it is left out.
  - **ECB, September 2026 projections:** oil and gas prices implied by futures markets on 19 August 2026.
  - **Ministry of Finance, Meld. St. 1 (2026–2027), table 2.1:** oil and the gas price for Norwegian exports, in real 2027 prices.
  - **More gas scenarios to 2050 (LNG):** only the IEA's main scenario (STEPS) is shown as a European path – the most realistic of its scenarios, close to futures and the National Budget. Alongside it: the UK government's Fossil Fuel Price Assumptions 2025 (DESNZ, table 1: NBP in pence per therm, real 2024; low A / central B / high C = 32 / 66 / 108 from 2040), converted at the 2024 average GBPUSD of 1.278 and drawn as a band A–C with B as a line. The gas chart's axis stops at 200 USD/boe so the outlooks are readable; the 2022 peak is labelled at the top edge.
  - **Demand:** OPEC's World Oil Outlook 2026 publishes demand only (124.1 mb/d in 2050), which is compared with the IEA scenarios.
  - **Rystad Energy (public summaries only; the full reports are for subscribers):** Oil Macro Scenarios, September 2026: oil demand peaks at 107.5 mb/d in 2030 and falls to 88 mb/d in 2050, shown in the demand chart. Global Energy Scenarios 2026, October 2026: primary energy of about 650 EJ in 2025 and 702 EJ in 2050 in the main scenario, Pragmatism, shown in the energy outlook chart. Rystad publishes no long-term oil or gas price path openly, so it is not in the price charts.
- **Updating:** refresh futures.json when a new edition is published. That is the IEA in November, the EIA in spring, the World Bank in April and October, the ECB quarterly, the National Budget in October and OPEC in summer. A test checks that every series has a source, a date and a known price basis.
- **Gas units:** USD/MBtu is converted to EUR/MWh with 1 MBtu = 0.293071 MWh and the model's EURUSD rate.
- **Price history in the oil and gas charts (2000 to today, then the outlooks to 2050):** [scripts/build-prices.js](scripts/build-prices.js) writes public/data/prices.json. build-data runs it at the end, or run `npm run build:prices`. The page loads it the first time Futures opens.
  - **Brent:** daily spot prices from the EIA (public domain), via FRED series DCOILBRENTEU.
  - **European gas:** monthly averages from the World Bank Pink Sheet (TTF from April 2015, CC BY 4.0). Daily TTF is not available as open data (ICE and EEX exchange data is licensed), so monthly is the finest open resolution.
  - **Real dollars:** prices are shown in current dollars ("Løpende $") by default; the "Faste 2025-$" toggle deflates with US CPI, interpolated between annual averages so daily prices have no step at New Year. Outlook values are annual averages, plotted mid-year.
- **What it means for the shelf:** the value of every field is computed with a flat price equal to each scenario's level (IEA in 2035; futures and the budget in 2028). "Bruk" (Use) sets that price as the model's assumption.
- **Oil demand and peak oil:**
  - `futures.json` → `demand` holds OPEC's World Oil Outlook 2026 (105.1 / 113.3 / 121.7 / 124.1 mb/d in 2025 / 2030 / 2040 / 2050) and IEA STEPS (102 / 103 / 102 / 96 in 2025 / 2030 / 2035 / 2050).
  - It also holds context figures from WEO 2026 used by the peak oil text: CPS 106 / 114 mb/d; EVs displace 5.5 mb/d by 2035; China falls from 17 to 15.5 mb/d.
  - The chart notes that OPEC and the IEA define oil demand slightly differently, which is why their 2025 values differ.
- **World energy use:** [scripts/build-energy.js](scripts/build-energy.js) fetches the Energy Institute's Statistical Review (2026 edition, data to 2025) via Our World in Data (chart `energy-consumption-by-source-and-country`, CC BY 4.0) and writes public/data/energy.json, covering 1965 onwards, in EJ, by source. build-data runs it at the end, or you can run `npm run build:energy`.
  - The page shows key figures, stacked bars (fossil fuels at the bottom) with a fossil-share line, and a table.
  - From 2026 the Review uses physical energy content: nuclear by the heat used, and hydro, wind and solar by the electricity produced.
- **World energy use to 2050:** history from energy.json plus `futures.json` → `energyOutlook`, each shown as published.
  - **IEA STEPS:** total energy supply 667 / 719 / 731 / 756 EJ in 2025 / 2035 / 2040 / 2050 (WEO 2026 table A.1b), with CPS (847) and NZE (570) for 2050 in the text. Annex A is CC BY-NC-SA; only a few figures are cited.
  - **DNV:** Energy Transition Outlook 2025 total, peaking at 696 EJ around 2040 and 670 EJ in 2060. The chart ends in 2050, so it shows a derived 2050 point midway between 2040 and 2060 (683 EJ); the 2024 point is derived too (peak +8 %). The 2026 edition gives only oil, gas and the fossil share (about 80 % → 51 % in 2050 → under 40 % in 2060).
  - **Definitions:** the IEA includes traditional biomass and the Energy Institute does not, so levels differ while trends are comparable.
- **Forecast check (EIA 2015 against the outcome):** `futures.json` → `eiaCheck`. The projection is the EIA's International Energy Outlook 2016 (May 2016, history as of May 2015), table A1 reference case: world total 549.3 / 628.9 / 673.9 quadrillion Btu in 2012 / 2020 / 2025. The outcome is the EIA's own International Energy Statistics today (bulk file INTL.zip, series INTL.44-2-WORL-QBTU.A, 2005–2024). The EIA has revised its history since (2012: 526.1 now, partly a new way of counting renewable power), so the projection is rebased – its growth from 2012 applied to today's 2012 figure – and years between the published ones are interpolated at a constant growth rate. Shown in EJ (1 quad = 1.055056 EJ). Result: the 2024 forecast was 672 EJ against 639 EJ actual, about 5 % too high.
## Infrastructure ("Infrastruktur")

The page after Futures in the menu: the oil and gas pipeline network from the Norwegian shelf to Europe, with platforms, riser platforms and terminals.

- **Data:** [scripts/build-pipelines.js](scripts/build-pipelines.js) writes public/data/pipelines.json. build-data runs it at the end, or run `npm run build:pipelines`. The page loads it the first time it opens.
  - **Pipelines:** Sodir FactMaps' Pipelines layer (layer 311, GeoJSON, NLOD), gas, oil and condensate lines in service or being installed.
  - **Detail:** every vertex Sodir maps is kept, at 5 decimals (~1 m), so lines stay true when zoomed in to a plant.
  - **Terminals:** positions from Sodir's facility register. Two exceptions: Europipe I and II land at the Europipe terminal in Dornum, not at Emden (Sodir names Emden as their destination, but the lines end 2 km from Dornum), and Dunkerque uses the Franpipe terminal at Loon-Plage, where the line ends (Sodir's Dunkerque point is 14 km east of it). Where Sodir's point is the landfall at the shore rather than the plant (Easington, Niechorze) or the line's end on the Dunkerque harbour edge, the terminal is placed on the plant site on land, and the dashed connector covers the short gap.
  - **Connectors:** Sodir maps some pipelines only to their landfall. Statpipe, Åsgard Transport and the Sleipner condensate line stop at Kalstø on Karmøy, 20 km from Kårstø. Where a line ends more than 0.3 km from its terminal, the missing last stretch is added as a separate connector: a straight dashed line, marked as unmapped in its tooltip and left out of lengths and routes.
  - **Land:** [scripts/build-infra-land.js](scripts/build-infra-land.js) builds the map's land fill from OpenStreetMap's simplified land polygons (osmdata.openstreetmap.de, © OpenStreetMap contributors, ODbL) into public/data/land/. The site's base map (Natural Earth 1:50m) is too coarse for the plants: it puts Kollsnes, Sture, Melkøya and Dunkerque in the sea, because they sit on islands or at the shore. There are two levels. **overview.json** (about 280 kB) has about 1.5 km detail, with islands under 20 km² dropped, and is used when the map is zoomed out. **detail-*.json** are 4° × 2° tiles (about 80 m), loaded from zoom 7 for the part in view. Both keep the coastline at full detail within a few kilometres of each terminal, and the build checks that every terminal is on land in both. It is not part of the regular build: download the "Simplified, Mercator" zip from osmdata.openstreetmap.de, unpack it into data/raw/osm-land/, then run `npm run build:infra-land`.
  - **Installations:** Sodir FactPages' fixed facilities (data/raw/facility_fixed.csv, fetched by build-data): surface installations on the Norwegian shelf in service that process, drill, produce, store or carry risers. Wind turbines, flare stacks, bridge supports and subsea templates are left out. Riser platforms (riser function, no drilling) are the transport hubs: Draupner E and S, Sleipner R and Johan Sverdrup RP.
- **Map:** five layers that can be switched on and off: gas pipelines, oil and condensate, riser platforms, platforms and terminals.
  - **Lines:** the export trunk lines to the UK and the continent are bold and labelled (labels placed at sea, snapped to each line). Trunk lines in Norway are blue, other gas lines thin, oil orange and condensate purple. Lines under construction are dashed.
  - **Markers:** riser platforms are blue diamonds, labelled once per hub (Draupner, Sleipner). Fixed platforms are small squares and floaters hollow diamonds; a click opens the field page. Processing plants in Norway are squares and receiving terminals abroad circles.
  - **Labels:** marker shapes and map labels sit in an inner element, because Leaflet positions markers with a CSS transform that would undo a rotation or a side offset. Label sides are chosen so names stay clear of each other; phones leave out the Langeled and Vesterled labels around Draupner.
- **Pipeline table:** pipelines over 100 km, grouped by name (Sodir stores each segment separately), with length measured along the mapped route, largest diameter, operator and the route. The route follows the longest path through the segments along the largest diameter, with places on the way listed as "via" (tie-in and connection points are left out).

## History ("Historisk")

The history page calculates each field's value over its whole life. It combines actual production and investments (Sodir) from the first year with historical prices, exchange rates and inflation, plus the model forecast for the remaining years. Every figure is in real terms at the latest CPI year. The page shows three measures:
- **Value before tax:** undiscounted, in real terms.
- **Original value:** the after-tax present value at the year of first investment, using the prices that actually occurred.
- **Real return:** the real internal rate of return before tax.

Sources (fetched by `npm run build:data` into `public/data/history.json`):

| Data | Source |
|---|---|
| Brent (USD/bbl) and European gas (USD/MMBtu), annual nominal | World Bank Commodity Price Data ("Pink Sheet"), CMO-Historical-Data-Annual.xlsx |
| USD/NOK, annual average | Norges Bank, EXR A.USD.NOK.SP |
| Inflation (real terms) | US BLS CPI-U (CPIAUCSL) via FRED, Federal Reserve Bank of St. Louis |
| Production and investments per field | Sodir FactPages (NLOD) |

Simplifications:
- **Opex:** historical operating costs use the same model as the forecast.
- **Tax:** 78% throughout. Royalty and the older tax regimes before 1992 aren't modelled.
- **Investments:** pipelines and onshore facilities aren't included in the field investments, which matters for Snøhvit, Ormen Lange and Troll.
- **NGL:** priced at 60% of Brent.

**Negative cash-flow bars** (field, discovery and deal pages, incl. the DUC page) explain themselves on hover: `negCfLines` in app.js reads the year’s own revenue, operating costs, investment, decommissioning and tax and says why the year is negative (development before first oil, decommissioning, operating costs above revenue, investment above the operating margin, or tax above the pre-tax surplus), plus how much the tax deduction softens the loss. On deal pages, decommissioning is tracked separately from investment for each field in the package.

## Deals

The list of deals lives in `public/data/deals.json`. Each deal has a date, type, parties, fields, value, a source link and a written assessment.

`node scripts/evaluate-deals.js` writes `public/data/deal-metrics.json`. For each deal with an identifiable Norwegian package, it calculates:
- the stakes that changed hands (from Sodir's licence history)
- production the year before and Sodir's reserves at the time
- price per flowing barrel and per barrel of reserves
- the **value in hindsight**: actual cash flow after the deal plus the Feltverdi forecast, discounted at 8% real

The value includes the tax deductions the buyer takes over and the **buyer's synergies**:
- **Announced synergies** (`synergies` in deals.json, with sources): the low end of any stated range is used. Three forms are supported: `postTaxNpv`, booked at the deal date; `preTaxAnnual`, which runs for 10 production years from the year after the deal, after 78 % tax; and `postTaxTotal`, an undiscounted after-tax sum "over time", spread evenly over `years` (default 10) from the year after the deal and then discounted. Examples: Vår–ConocoPhillips USD 0.7 bn (NPV), Vår–Neptune USD 300 m (total over time), Aker BP–Lundin USD 200 m a year, OKEA–Wintershall USD 4 m a year.
- **Otherwise a standard rule** (`SYN_RULE` in the script): opex on the acquired stakes falls by 15 % in fields the buyer operates, or by 10 % where the buyer already held a share on the deal date (read from Sodir's licensee history, `BUYERS` regex per deal). Corporate deals add +3 %. The saving starts the year after the deal and is taken after 78 % tax.
- The yearly after-tax amounts are stored in `deal-metrics.json` (`synergy.rows`) and added to the package cash flow on the deal pages. They therefore count in the value, ratio, verdict, IRR and 8 % break-even Brent, but not in the seller's side.

The value also includes the **discoveries in the deal** (the Nye funn list: discoveries without a PDO):
- **Which:** company deals (seller entities, no field list) take every listed discovery in which the seller held a licence share on the deal date, discovered by then (Sodir's licence history). Asset deals and swaps take only the discoveries named for the deal: a spec's `finds` by name (Vår–DNO: 15 % of Ringhorne Nord), or the licence-history diff for swaps read that way (Equinor–Petoro: Noatun, Carmen, Beta and others). Discoveries Sodir lists without a resource estimate (Arkenstone, Rhadamanthys) can't be valued and stay as notes.
- **Value:** the same model as the Nye funn page (`V.valueDiscovery`): PDO lead and build time from today, then production and tax as for a field, real USD, discounted to the deal's valuation year. A discovery that does not pay at the assumptions (NPV ≤ 0, e.g. Trym Sør) would not be developed and counts as zero.
- **Where:** `finds` and `findsValueUsdM` per deal (or per swap leg) in deal-metrics.json; the value, ratio, verdict band, IRR and break-even references include them. The deal pages value them live with the assumptions bar and list them under the stakes ("Funn i avtalen"); the deal cards show "Herav funn" and the discovery stakes.
- **Effect (standard assumptions):** Aker BP–Lundin +USD 469 m (Wisting 35 %), Vår–Neptune +USD 226 m (Dugong, Ofelia, Noatun, Grosbeak), Vår–ConocoPhillips +USD 178 m (Slagugle 80 %), DNO–Sval +USD 66 m, Vår–Orlen/Concedo +USD 31 m (Vidsyn 25 %). Every hand-set verdict stays in its band.

**Sanctioned projects** not yet in Sodir's reserves can be counted in a deal's base valuation: `sanctioned: [{ slug, remAdd, label }]` in deals.json (gross MMboe added to that field's remaining reserves, `remAdd` in valuation.js). Unlike `upside`, which is shown as a separate scenario, it goes into the value, the reserves and $/boe, the ratio, IRR and break-even, on the deal pages as well as in deal-metrics.json. Used for the Goliat gas export project (+112 MMboe gross, sanctioned by the operator) in Equinor–JAPEX and Vår–Orlen/Concedo. With it, Vår–Orlen/Concedo is fully priced (1.33× the median, USD 7.9 per boe instead of 15.9 on Sodir reserves alone) and now counts in the median, which is 1.09. A decommissioning carry that comes with the stakes (spec decomCarry: field, share, carried part, NOK cap) is valued from the model's decommissioning cost for the field, less the tax deduction the buyer forgoes, and shown under the stakes on the deal page (used for Brage in OKEA–Lime, 2026: about USD 26 m).

**Danish deal (Vår–BlueNord):** BlueNord's 36.8 % of the Danish Underground Consortium (DUC) is valued with its own model, `V.valueDuc` in valuation.js, on [public/data/duc.json](public/data/duc.json) (curated from BlueNord's 2025 reserves statement, annual report, Q2 2026 report and the transaction presentation, with sources).
- **Production:** each hub (Tyra, Halfdan, Dan, Gorm) from its 2026 rate (Tyra at full capacity from 2027) on a constant decline solved so it produces its 2P reserves by licence expiry (8 July 2042); the four approved projects (Halfdan infill, Valdemar UC infill, Tyra SE extension, Tyra North phase 1) from their start years. Total 172.4 MMboe net, as reported.
- **Prices and costs:** oil Brent − 1; gas at TTF with a Danish boe of 5,200 scf ≈ 1.58 MWh. Field opex USD 330 m in 2027 (55 % fixed, −3 % a year; 45 % with production) plus USD 6.3/boe tariffs; capex on BlueNord's guidance; the operator's ABEX estimate (USD 2.27 bn nominal) by period.
- **Danish tax (64 %):** 25 % corporate tax with 15 % declining-balance depreciation; 52 % hydrocarbon tax after the corporate tax, 15 % depreciation and a 30 % uplift (5 % for six years); the 2022–35 price-linked surtax (5 %/10 % of EBIT above 75/85 USD in 2017 money, capped); BlueNord's HCT losses (USD 336 m after tax); losses left at closure refunded. Undisclosed legacy depreciation balances (Tyra II) are not included.
- **Deal:** valued from closing (1 Jan 2027) against the enterprise value (equity 1,330 + adjusted net debt 1,389 incl. hybrid and Q2 dividend = USD 2,719 m), with the announced synergies (USD 250 m after tax, spread over 2027–2032). The deal page (`viewDucDetail` in app.js) recalculates live with the assumptions bar and shows the deal bridge, the hubs and projects, a production chart, the tax breakdown with the government take, scenarios (low/base/high, forward curve, licence extended to 2050), discount rates, cash flow and value against Brent.
- **Also in the value:** undepreciated investments at end-2025 (about USD 1.0 bn, mostly Tyra II: book PP&E 2.55 bn less 0.99 bn deferred tax / 64 %) as opening tax balances; contingent resources (2C, 22.6 MMboe) risked at 60 % with USD 230 m capex; the licence extension to 2050 weighted at 50 % (`extensionProbability`).
- **Share deal:** paid mainly in Vår shares, so it is judged in Vår's own currency (`shareDeal` in deal-metrics.json): Vår is valued with the same model (its Sodir stakes and discoveries, from closing) and against its market enterprise value at announcement (USD 14.7 bn). The market prices Vår at 1.67× model value; Vår paid 1.65× for BlueNord, a ratio of 0.99. Like swaps and share mergers it is kept out of the median.
- **Result (standard assumptions):** DUC value USD 1.45 bn, 1.65 bn with synergies; 0.99 in Vår's own currency – market-level (1.53× the median for cash deals). Break-even Brent about USD 91 flat for 8 % real.

**Every deal gets a verdict.** Where a value is uncertain, the analysis uses the best estimate from public sources and states it (spec comments in evaluate-deals.js, and the assessment text):
- **Swaps:** a buyer's view – the party paying cash (or `buyer` in the spec). Its price is what it gives plus the cash it pays; the value is what it gets, both valued with the same model. The model's general caution cancels out, so swaps are judged on the raw ratio (not against the median) and are left out of the median.
- **Global deals** (INEOS–DONG, Neptune–ENGIE, Harbour–Wintershall Dea): `alloc` gives the Norwegian part of the price by Norway's share of production (70 %, 59 %, 57 %). `pkgFactor` scales the package where only part of a company was bought (Neptune: 70 %).
- **Undisclosed prices:** a press estimate (`price` + `priceNote`), e.g. Point–ExxonMobil at NOK ~8 bn (DN). Faroe: the price less net cash and the UK assets.
- **Discoveries outside Nye funn:** `estFinds` – an estimated discovery valued with the same model (Sierra Solberg Rodrigues, 50 MMboe gross, 49 %); stored in deal-metrics.json (`estDisc`) so the deal pages value it live.
- **Exploration prospects:** `prospects` – risked value = chance of success × value if the mean size is found − the well share after the 78 % refund (Arkenstone, Rhadamanthys, UK P2343). Booked at the deal year at the standard assumptions.
- **Mergers:** legs built from company holdings on a date (`holdings`, with a factor) – Vår Energi's formation: 30.4 % of Eni Norge against 69.6 % of Point Resources.
- **Share mergers** (`merger: true`): judged from the buyer's shareholders' side, with both companies valued by the same model, so the model's caution cancels out. Aker BP–Lundin: Aker BP's shareholders give 43 % of Aker BP's stakes less 43 % of its net debt, plus 57 % of the USD 2.22 bn cash; they get 57 % of Lundin's stakes less 57 % of Lundin's net debt, plus 57 % of the synergies (leg `otherUsdM`). The result is 1.09: market-level, with a normal takeover premium of about 9 % to Lundin's shareholders.

Price divided by value is compared with the median for all complete deals, and that comparison gives the verdict:

| Verdict | Price/value relative to the median |
|---|---|
| Low price | below 0.8× |
| Market-level | 0.8–1.1× |
| Fully priced | 1.1–1.4× |
| High price | above 1.4× |

Each deal with metrics also has an analysis page (`#/deal/<id>`, linked from the deal cards and the ticker). It is calculated live in the browser from the assumptions bar (`stakeCashflow()` in valuation.js):
- the buyer's side: price in real terms, value received, net present value, real after-tax return on the price, and present-value payback
- the seller's side: value given up, value at the prices that applied in the deal year (flat deck), the price effect since, and the cash flow given up
- a chart of after-tax cash flow per year (actual and forecast) with cumulative present value against the price
- value against Brent with the break-even price, scenarios (low, base, high and deal-year prices, plus upside where `upside` is set in deals.json), and a sensitivity table of price deck × discount rate
- the stakes, with each one's share of the value

Fields that grew out of the seller's discoveries after the deal (for example Breidablikk, a 2019 discovery that became a field in 2021) are included using a successor method:
- find the discovery-well licences in which the seller held a share on the deal date
- find the company that took over that share at completion
- attribute the buyer's field share when the field was formed, scaled by how much of the buyer's licence share came from the seller

The calculation uses Sodir's `licence_licensee_hst` and `discovery` tables, downloaded to data/raw.

The headline compares the price with the **typical market value**: model value × the median price/value. The model undervalues every deal in the same way, so the raw net present value is shown as a secondary figure.

**Each side's own valuation** shows the buyer's highest justifiable price against the seller's lowest acceptable price, and whether the price falls inside the bargaining range. It uses:
- the buyer's required return and opex synergies
- the seller's required return

Defaults are set per deal in deals.json under `views`, with a written rationale, and users can adjust them on the page.

Swaps are defined as `legs` in SPEC (what each party gives, plus cash), and each party's net is calculated. The legs come either from fixed shares or from the change in Sodir licence shares between two dates.

To add a new deal: add it to `deals.json` and add its seller in `SPEC` in the script, then run `node scripts/evaluate-deals.js` and write the assessment.

### Automatic deal updates

A cloud routine (Claude Code, "Daily NCS deals check") searches public news every morning for new deals on the Norwegian shelf. For each new deal it adds an entry to `public/data/deals.json`, with the source link, Norwegian and English text, and an assessment of `early` or `na`. It then runs the quality check, commits and pushes to `main`, and Vercel publishes the change.

**Quality check:** `npm run validate:deals`. It is also part of `npm test`, and the routine pushes only if every test passes. It checks:
- required fields, dates and statuses
- https sources
- Norwegian and English texts
- no HTML
- no duplicate deals (same parties within 45 days)
- that verdicts calculated from the model have metrics

Field names that are not in Sodir's data are reported as warnings.

The full numerical analysis of a new deal, done with `SPEC` and `scripts/evaluate-deals.js`, needs the raw Sodir data. That data is not in the repository, so the analysis is done locally.

## Hosting (Vercel)

`vercel.json` contains the setup:
- the build command `npm run build`
- the output folder `public`
- the security headers (CSP and others), plus caching for `/vendor` and `/data`

Every push to `main` deploys automatically once the repository is connected in Vercel.

To update the data: run `npm run build:data` locally, then commit and push the changed `public/data/*.json`.

## Model (short version)

- **Production:** starts from last year's production and declines exponentially. The decline rate is the field's own observed decline over the last five years, with two limits:
  - no faster than producing exactly Sodir's remaining reserves
  - no slower than producing reserves × *reserve growth* (default ×1.6, adjustable in the assumptions bar)

  Plateau and new fields use reserves × 1.3. New fields and fields approved for development get a three-year plateau first.

  The method was calibrated on Sodir history. Backtested from 2010 and 2015, actual production divided by the forecast was 1.14 and 1.06 with this method and the facility-based costs (1.26 and 1.16 with the earlier generic costs), against 1.45 and 1.35 when fitting to reserves alone. Setting reserve growth to ×1.0 reproduces the old method.

  For plateau fields the decline after the plateau is fitted so the total is reserves × 1.3 (at least one plateau year), so it can be steep when reserves are small next to the plateau rate (Johan Sverdrup: about 16 % a year from 2027).

  Shelf check (Nov 2026): the model gives 4.13 / 4.21 / 3.25 million boe/d in 2026 / 2027 / 2030, against Sodir's forecast of about 4.1 million in 2026 and just under 3.5 million in 2030. Sodir's figures include discoveries not yet approved, which the model leaves out.
- **Gas price path (default):** the gas assumption (default €35/MWh ≈ $70/boe) holds through 2027, then falls linearly to $40/boe in 2050 and stays flat (`gasDecline`, `gasHoldUntil`, `gasEndYear`, `gasEndUsdBoe` in `V.DEFAULTS`; `V.gasEurAt(a, year)`). `simulate()` prices gas per year. A checkbox in the gas popover turns it off. Fixed price decks (deal low/high/then, the Futures scenario table and its "Bruk" button) are flat. At the defaults the shelf is USD 125.7 bn (135.1 flat). Deal metrics were regenerated: median 1.07, typical IRR 6.25 %, break-even $74; all verdicts unchanged and the quoted ratios updated.
- **Gas price unit:** the site shows and accepts gas in USD per boe, so it compares directly with Brent (default €35/MWh ≈ $70/boe). The model keeps €/MWh internally (`a.gasEur`), because that is how European gas is traded. The conversion is USD/boe = €/MWh × 1.75 × EURUSD (1.15), and USD/MBtu × 5.97 for sources quoted per MBtu. It is used by the assumption chip and slider, the Futures page and the deal price decks.
- **Prices:** oil is Brent − $1, NGL is 60% of Brent, gas is €/MWh × 1.75 × EURUSD (159 Sm³ at ~11.0 kWh, Gassco's average for delivered gas) minus a USD 2/boe Gassco transport tariff (company production costs, which opex is calibrated to, exclude transport); the tariff is deducted in historical years too. Opex and decommissioning are NOK costs, calibrated at USD/NOK 10 and scaled by 10 / USD/NOK.
- **Costs:**
  - **Opex is field-specific.** It is calculated from each field's facilities ([scripts/facilities.js](scripts/facilities.js), using Sodir's facility register and development wells).
    - Fixed annual cost (USD million):
      - Condeep 60
      - large steel platform 40
      - small platform 14
      - floater/FPSO 52
      - onshore plant 100
      - subsea template 1
      - each open platform well 1.5, each open subsea well 2.5
    - Variable cost: $1 per boe (chemicals, power, CO₂ tax and allowances), plus a $4/boe processing tariff for tie-backs without their own platform.
    - The host field receives that tariff as taxable income (`TIEBACK_HOST` in `valuation.js`, from public field descriptions), in actual years and in the forecast. It is added after the decline is set, so it can extend the host's life but does not change its decline.
    - **Hard cap:** a field's total opex is never above NOK 5 bn a year (gross, 100 % of the field; `OPEX_CAP_NOK`), converted with the assumptions' USD/NOK in forecast years and at the model's NOK-10 cost basis (USD 500 m) in actual years. In 2026 it binds for Troll, Johan Sverdrup and Ekofisk.
    - **Age profile:** there is no separate age factor; old fields cost more per boe because they have more platforms and wells for less production. 2026 median: about $8/boe for fields under 15 years old, 13 for 15–30 years, 18 for older ones (tested). Total opex never rises over time, and the economic limit ends a field when revenue no longer covers opex and 30 % of capex. Old hubs are held by the hub ceiling below.
    - **Operator factors** (`OPEX_OPERATOR`): each operator's fields are scaled so the share-weighted 2026 unit cost matches the company's reported production cost – Aker BP 7.3, Vår Energi 11.1 (2025), Equinor 6 (Norway, 20-F 2025, excl. transport), OKEA 25 (Q3 2025) $/boe; factors 1.277 / 1.048 / 1.06 / 1.435, other operators 1. Shelf opex 2026 about NOK 99 bn net of tie-back tariffs (Norsk Petroleum about 94 for 2025). Re-solve the factors if the facility constants, the cap or the hub ceiling change.
    - **Hub ceiling** (`HUB_OPEX_MAX` = $32/boe at last full-year production) for fields with their own surface facilities: old hubs' well counts include idle wells and they process fields that pay no tariff in the model. Gullfaks, Statfjord, Norne and Ula land at about $33–39/boe in 2026.
    - Fields without a facility profile use the old default by field type.
  - Capex comes from Sodir's expected future investments per field (`field_investment_expected`, the operators' own plans), spread over the production the model expects (Sodir reserves × the middle of the reserve-growth range) and bounded to $1–20 per boe. New fields spend 80 % before first production, spread evenly over the years until start-up. Sodir's figure runs from 1 January of its year (2025), so the part that belongs to years before the forecast start is left out, and years Sodir has not reported yet get an estimate in the actual-year cash flows and the tax deductions. Fields Sodir lists as producing but without production last year are treated as starting this year. Fields without a Sodir figure use their own recent investment intensity, limited to $2–12 per boe.
  - **Decommissioning is per facility.**
    - Plugging each well that is not yet permanently plugged: $8 m on a platform, $18 m subsea.
    - Removing each facility: large steel platform $250 m, small $80 m, floater $120 m, Condeep topside $300 m, subsea template $8 m.
    - The minimum is $0.5 per boe of recoverable volume.
    - The total for fields in production or under development is about $55 bn, about 60 % of it well plugging. In present-value terms this is about 7 % below the licensees' booked decommissioning provisions (Petoro, Aker BP, Vår Energi, ConocoPhillips).
- **Deal prices:** an optional `priceAdjusted` in deals.json replaces the headline price in the analysis. It is used for shares valued at completion. Tax positions bought with a company go on the value side (`taxPosition`). The page shows both prices, with sources.
- **Tax (2022 rules):** 22% corporate tax plus 71.8% special tax with 12.4% uplift, about 78% at the margin.
  - Deductions from past investments that are not yet used are counted with the rules of the investment year (`investmentDeductions()` in valuation.js):
    - before 2022: six-year depreciation in both bases plus uplift (30% until 2012, then 22% falling to 20.8%)
    - investments in 2020–21: expensed immediately with 24% uplift
    - fields with a development plan approved 2020–23 (field `approved`, from Sodir's field status history): 17.69% uplift until production starts
  - The same deductions apply in the forecast, the history page and the deals.
  - Deductions still unused when a field stops producing (past investments, and the corporate-tax depreciation of the last years' capex) are counted in the years they fall due, at the 2022 values (71.8 % special tax, 6.2 % corporate tax): tax is paid per company, so the owners use them against other income on the shelf. They are shown in the decommissioning year.
  - In a deal they follow the stake, so the value the buyer receives includes them (`taxInh` in `stakeCashflow()`).
  - Company tax positions bought with a company (losses carried forward) can be set as `taxPosition` in deals.json, with sources (Aker BP–Hess).
- **Value:** net present value after tax in real terms, discounted from 2026 (mid-year). **Tax is paid half a year later** (`TAX_LAG` = 0.5, `pvCash` in `valuation.js`): petroleum tax is paid in six instalments, three in the income year's second half and three in the next year's first half. Tax saved by deductions, the decommissioning deduction and company tax positions follow the same timing. Used everywhere: fields, companies, the history page, the deal pages and `evaluate-deals.js`. It raised the shelf value about 12 % (129 → 146 bn USD at defaults) and the deal median from 1.09 to 1.02.

## Data and licences

- **Field data:** Sokkeldirektoratet (Sodir) FactPages, under the Norwegian Licence for Open Government Data (NLOD). It must be credited as the source.
- **Base map:** Natural Earth, which is public domain; the Infrastruktur map uses OpenStreetMap's land polygons (ODbL, credited on the map). No third-party map tiles are used, so there are no API keys or traffic limits.
- **Libraries:** Chart.js (MIT), Leaflet (BSD-2), Inter (OFL).

Feltverdi gives simplified estimates and is not investment advice.
