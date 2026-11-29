// Builds public/data/pipelines.json: the transport pipelines on the Norwegian shelf and to Europe (Gassled and others)
// from Sodir FactMaps (layer "Pipelines", NLOD), with the landing terminals. Used by the map on the Futures page.
// Run: npm run build:pipelines (also run at the end of build-data).
const fs = require('fs');
const path = require('path');

const URL = 'https://factmaps.sodir.no/api/rest/services/Factmaps/FactMapsWGS84/MapServer/311/query?where=1%3D1&outFields=*&returnGeometry=true&outSR=4326&f=geojson&resultRecordCount=2000';
const OUT = path.join(__dirname, '..', 'public', 'data', 'pipelines.json');
const RAW = path.join(__dirname, '..', 'data', 'raw', 'pipelines.geojson');

// Landing terminals for Norwegian gas, oil and condensate, with their positions. (Taken from a fixed list: Sodir
// draws some pipelines from the terminal outwards, so a pipeline's last point is not always the terminal.)
const TERMINALS = {
  EMDEN: { name: 'Emden/Dornum', country: 'DE', lat: 53.5, lon: 7.3 }, DUNKERQUE: { name: 'Dunkerque', country: 'FR', lat: 51.03, lon: 2.2 },
  ZEEBRUGGE: { name: 'Zeebrugge', country: 'BE', lat: 51.33, lon: 3.2 }, EASINGTON: { name: 'Easington', country: 'GB', lat: 53.65, lon: 0.12 },
  'ST.FERGUS': { name: 'St Fergus', country: 'GB', lat: 57.57, lon: -1.84 }, TEESSIDE: { name: 'Teesside', country: 'GB', lat: 54.62, lon: -1.17 },
  KÅRSTØ: { name: 'Kårstø', country: 'NO', lat: 59.27, lon: 5.52 }, KOLLSNES: { name: 'Kollsnes', country: 'NO', lat: 60.55, lon: 4.84 },
  NYHAMNA: { name: 'Nyhamna', country: 'NO', lat: 62.85, lon: 6.95 }, MELKØYA: { name: 'Melkøya', country: 'NO', lat: 70.69, lon: 23.6 },
  TJELDBERGODDEN: { name: 'Tjeldbergodden', country: 'NO', lat: 63.4, lon: 8.7 }, MONGSTAD: { name: 'Mongstad', country: 'NO', lat: 60.81, lon: 5.03 },
  STURE: { name: 'Sture', country: 'NO', lat: 60.62, lon: 4.85 }, 'Niechorze-Pogorzelica, Polen': { name: 'Niechorze (Baltic Pipe)', country: 'PL', lat: 54.1, lon: 15.07 },
};

// Fewer points: keep a vertex only when it is ~1 km from the last one kept; 3 decimals (~100 m).
function thin(line) {
  const out = [];
  for (const [x, y] of line) {
    const p = [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000];
    const prev = out[out.length - 1];
    if (!prev || Math.hypot((p[0] - prev[0]) * Math.cos((p[1] * Math.PI) / 180), p[1] - prev[1]) > 0.009) out.push(p);
  }
  const last = line[line.length - 1];
  const end = [Math.round(last[0] * 1000) / 1000, Math.round(last[1] * 1000) / 1000];
  if (out.length < 2 || out[out.length - 1][0] !== end[0] || out[out.length - 1][1] !== end[1]) out.push(end);
  return out;
}

async function build({ useCache = false } = {}) {
  let gj;
  if (useCache && fs.existsSync(RAW)) gj = JSON.parse(fs.readFileSync(RAW, 'utf8'));
  else {
    const res = await fetch(URL, { headers: { 'User-Agent': 'feltverdi-data-build' } });
    if (!res.ok) throw new Error(`pipelines: HTTP ${res.status}`);
    gj = await res.json();
    fs.mkdirSync(path.dirname(RAW), { recursive: true });
    fs.writeFileSync(RAW, JSON.stringify(gj));
  }
  const features = [];
  const terminals = new Map();
  for (const f of gj.features ?? []) {
    const p = f.properties ?? {};
    if (!f.geometry || !['IN SERVICE', 'INSTALLATION'].includes(p.pplCurrentPhase)) continue;
    if (!['Gas', 'Oil', 'Condensate'].includes(p.pplMedium)) continue; // CO2 injection lines are not export routes
    const lines = (f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates).map(thin).filter((l) => l.length > 1);
    if (!lines.length) continue;
    const name = ((p.pplMapLabel || p.pplBelongsToName || '').trim() || (p.fclNameTo && /Polen/.test(p.fclNameTo) ? 'Baltic Pipe' : p.pplName)).replace(/^Statpipie$/, 'Statpipe'); // Sodir has a typo on one segment
    features.push({
      type: 'Feature',
      properties: { name, medium: p.pplMedium.toLowerCase(), dim: p.pplDimension || null, from: p.fclNameFrom || null, to: p.fclNameTo || null, operator: p.cmpLongName || null, building: p.pplCurrentPhase === 'INSTALLATION', url: p.pplFactPageUrl || null },
      geometry: { type: 'MultiLineString', coordinates: lines },
    });
    const t = TERMINALS[p.fclNameTo];
    if (t) {
      const k = t.name;
      if (!terminals.has(k)) terminals.set(k, { ...t, media: new Set() });
      terminals.get(k).media.add(p.pplMedium.toLowerCase());
    }
  }
  const out = {
    generated: new Date().toISOString().slice(0, 10), source: 'Sokkeldirektoratet (Sodir) FactMaps – Pipelines, NLOD',
    type: 'FeatureCollection', features,
    terminals: [...terminals.values()].map((t) => ({ ...t, media: [...t.media] })),
  };
  fs.writeFileSync(OUT, JSON.stringify(out));
  console.log(`Wrote ${features.length} pipelines (${features.filter((f) => f.properties.medium === 'gas').length} gas) and ${out.terminals.length} terminals to public/data/pipelines.json (${(fs.statSync(OUT).size / 1024).toFixed(0)} kB)`);
}

module.exports = { build };
if (require.main === module) build({ useCache: process.argv.includes('--cache') }).catch((e) => { console.error(e); process.exit(1); });
