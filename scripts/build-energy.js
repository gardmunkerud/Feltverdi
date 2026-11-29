// Builds public/data/energy.json: the world's primary energy use by source, 1965 to the latest year, for the Futures
// page. Source: Energy Institute – Statistical Review of World Energy, via Our World in Data (chart
// "energy-consumption-by-source-and-country", CC BY 4.0). Units: TWh in the source, stored as exajoules (EJ).
// From the 2026 edition the Review counts nuclear by the heat used and hydro, wind and solar by the electricity they
// produce (physical energy content), as the IEA does.
// Run: npm run build:energy (also run at the end of build-data).
const fs = require('fs');
const path = require('path');

const URL = 'https://ourworldindata.org/grapher/energy-consumption-by-source-and-country.csv?useColumnShortNames=true';
const OUT = path.join(__dirname, '..', 'public', 'data', 'energy.json');
const RAW = path.join(__dirname, '..', 'data', 'raw', 'owid-energy-by-source.csv');
const TWH_PER_EJ = 277.778;
// Source columns → our keys, grouped into fossil fuels and the rest.
const SOURCES = [
  ['coal', 'coal_twh', 'fossil'], ['oil', 'oil_twh', 'fossil'], ['gas', 'gas_twh', 'fossil'],
  ['nuclear', 'nuclear_twh', 'other'], ['hydro', 'hydro_twh', 'other'], ['wind', 'wind_twh', 'other'], ['solar', 'solar_twh', 'other'],
  ['bio', 'biofuels_twh', 'other'], ['otherRen', 'other_renewables_twh', 'other'],
];

async function build({ useCache = false } = {}) {
  let text;
  if (useCache && fs.existsSync(RAW)) text = fs.readFileSync(RAW, 'utf8');
  else {
    const res = await fetch(URL, { headers: { 'User-Agent': 'feltverdi-data-build' } });
    if (!res.ok) throw new Error(`energy: HTTP ${res.status}`);
    text = await res.text();
    fs.mkdirSync(path.dirname(RAW), { recursive: true });
    fs.writeFileSync(RAW, text);
  }
  const [head, ...lines] = text.trim().split('\n');
  const cols = head.split(',');
  const at = (row, name) => { const v = parseFloat(row[cols.indexOf(name)]); return Number.isFinite(v) ? v : 0; };
  const years = [];
  for (const line of lines) {
    const row = line.split(',');
    if (row[0] !== 'World' || Number(row[cols.indexOf('year')]) < 1965) continue; // the Statistical Review's own series starts in 1965
    const y = { year: Number(row[cols.indexOf('year')]) };
    for (const [k, c] of SOURCES) y[k] = Math.round((at(row, c) / TWH_PER_EJ) * 100) / 100;
    years.push(y);
  }
  years.sort((a, b) => a.year - b.year);
  const out = {
    generated: new Date().toISOString().slice(0, 10), unit: 'EJ',
    source: 'Energy Institute – Statistical Review of World Energy (2026), via Our World in Data (CC BY 4.0)',
    sourceUrl: 'https://ourworldindata.org/energy-mix',
    groups: Object.fromEntries(SOURCES.map(([k, , g]) => [k, g])),
    years,
  };
  fs.writeFileSync(OUT, JSON.stringify(out));
  const last = years[years.length - 1];
  const total = SOURCES.reduce((s, [k]) => s + last[k], 0);
  const fossil = SOURCES.filter((x) => x[2] === 'fossil').reduce((s, [k]) => s + last[k], 0);
  console.log(`Wrote world energy ${years[0].year}–${last.year} to public/data/energy.json: ${last.year} total ${total.toFixed(0)} EJ, fossil ${(fossil / total * 100).toFixed(1)} %`);
}

module.exports = { build };
if (require.main === module) build({ useCache: process.argv.includes('--cache') }).catch((e) => { console.error(e); process.exit(1); });
