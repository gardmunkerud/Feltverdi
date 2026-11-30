// Builds public/data/prices.json: price history for the Futures charts.
// - Brent: daily spot price (Europe Brent Spot Price FOB, USD/bbl) from the US Energy Information Administration
//   (public domain), via FRED (series DCOILBRENTEU), from 2000.
// - European gas: monthly average from the World Bank Pink Sheet (Natural gas, Europe, USD/MMBtu; from April 2015 the
//   Netherlands TTF), from 2000. No open (freely licensed) source publishes daily TTF prices; exchange data (ICE, EEX)
//   is licensed, so monthly is the finest open frequency.
// Run: npm run build:prices (also run at the end of build-data, after the World Bank monthly file has been fetched).
const fs = require('fs');
const path = require('path');
const { readXlsx } = require('./xlsx-lite');

const BRENT_URL = 'https://fred.stlouisfed.org/graph/fredgraph.csv?id=DCOILBRENTEU';
const RAW = path.join(__dirname, '..', 'data', 'raw');
const OUT = path.join(__dirname, '..', 'public', 'data', 'prices.json');
const FROM = 2000;

async function build({ useCache = false } = {}) {
  // ---- Brent, daily ----
  const bf = path.join(RAW, 'fred_brent_daily.csv');
  let text;
  if (useCache && fs.existsSync(bf)) text = fs.readFileSync(bf, 'utf8');
  else {
    const res = await fetch(BRENT_URL, { headers: { 'User-Agent': 'feltverdi-data-build' } });
    if (!res.ok) throw new Error(`Brent daily: HTTP ${res.status}`);
    text = await res.text();
    fs.mkdirSync(RAW, { recursive: true });
    fs.writeFileSync(bf, text);
  }
  // Stored compactly: the first date, then [days since that date, price] per trading day.
  const rows = text.trim().split(/\r?\n/).slice(1).map((l) => l.split(','))
    .filter(([d, v]) => +d.slice(0, 4) >= FROM && Number.isFinite(parseFloat(v)) && parseFloat(v) > 0);
  const start = rows[0][0]; const t0 = Date.parse(start + 'T00:00:00Z');
  const brent = rows.map(([d, v]) => [Math.round((Date.parse(d + 'T00:00:00Z') - t0) / 864e5), Math.round(parseFloat(v) * 100) / 100]);

  // ---- European gas, monthly (World Bank monthly file, fetched by build-data's history step) ----
  const wf = path.join(RAW, 'wb-monthly.xlsx');
  if (!fs.existsSync(wf)) throw new Error('prices: data/raw/wb-monthly.xlsx missing – run npm run build:data first');
  const mrows = readXlsx(fs.readFileSync(wf)).rows('Monthly Prices');
  const h = mrows.find((r) => r.includes('Natural gas, Europe'));
  const ig = h.indexOf('Natural gas, Europe');
  const gas = mrows.filter((r) => /^\d{4}M\d{2}$/.test(String(r[0])) && +String(r[0]).slice(0, 4) >= FROM && Number.isFinite(parseFloat(r[ig])))
    .map((r) => [`${String(r[0]).slice(0, 4)}-${String(r[0]).slice(5)}`, Math.round(parseFloat(r[ig]) * 100) / 100]);

  const out = {
    generated: new Date().toISOString().slice(0, 10),
    brent: { unit: 'USD/bbl', freq: 'daily', start, last: rows[rows.length - 1][0], d: brent,
      source: 'U.S. Energy Information Administration – Europe Brent Spot Price FOB (public domain), via FRED, Federal Reserve Bank of St. Louis (DCOILBRENTEU)', url: 'https://fred.stlouisfed.org/series/DCOILBRENTEU' },
    gas: { unit: 'USD/MMBtu', freq: 'monthly', last: gas[gas.length - 1][0], m: gas,
      source: 'World Bank – Commodity Price Data (The Pink Sheet), Natural gas, Europe; from April 2015 Netherlands TTF (CC BY 4.0)', url: 'https://www.worldbank.org/en/research/commodity-markets' },
  };
  fs.writeFileSync(OUT, JSON.stringify(out));
  console.log(`Wrote prices: Brent daily ${start}–${out.brent.last} (${brent.length} days), European gas monthly ${gas[0][0]}–${out.gas.last} (${gas.length} months), ${Math.round(fs.statSync(OUT).size / 1024)} kB`);
}

module.exports = { build };
if (require.main === module) build({ useCache: process.argv.includes('--cache') }).catch((e) => { console.error(e); process.exit(1); });
