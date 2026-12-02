// Builds public/data/pipelines.json: the transport pipelines on the Norwegian shelf and to Europe (Gassled and others)
// from Sodir FactMaps (layer "Pipelines", NLOD), with the landing terminals and the offshore installations (platforms,
// floaters and riser platforms, from Sodir FactPages). Used by the Infrastruktur page.
// Run: npm run build:pipelines (also run at the end of build-data).
const fs = require('fs');
const path = require('path');

const URL = 'https://factmaps.sodir.no/api/rest/services/Factmaps/FactMapsWGS84/MapServer/311/query?where=1%3D1&outFields=*&returnGeometry=true&outSR=4326&f=geojson&resultRecordCount=2000';
const OUT = path.join(__dirname, '..', 'public', 'data', 'pipelines.json');
const RAW = path.join(__dirname, '..', 'data', 'raw', 'pipelines.geojson');

// Landing terminals for Norwegian gas, oil and condensate, with their positions. (Taken from a fixed list: Sodir
// draws some pipelines from the terminal outwards, so a pipeline's last point is not always the terminal.)
const TERMINALS = {
  // Emden takes Norpipe; Europipe I and II land at the Europipe terminal in Dornum, 30 km north (Sodir names both lines'
  // destination EMDEN, but they end 2 km from the Dornum terminal). Dunkerque: the Franpipe terminal at Loon-Plage, where
  // the line ends – Sodir's point for DUNKERQUE lies 14 km east of it, so this one keeps its fixed position.
  // keep: true also where Sodir's point is the landfall at the shore rather than the plant on land (Easington, Niechorze)
  // or the Dunkerque line's end on the harbour edge: those positions are moved onto the plant site, and the dashed
  // connector covers the short stretch from the line's end (checked against OpenStreetMap's land polygons).
  EMDEN: { name: 'Emden', country: 'DE', lat: 53.38, lon: 7.22 }, DORNUM: { name: 'Dornum', country: 'DE', lat: 53.669, lon: 7.438, sodir: 'EUROPIPE' },
  DUNKERQUE: { name: 'Dunkerque', country: 'FR', lat: 51.04, lon: 2.247, keep: true },
  ZEEBRUGGE: { name: 'Zeebrugge', country: 'BE', lat: 51.33, lon: 3.2 }, EASINGTON: { name: 'Easington', country: 'GB', lat: 53.6495, lon: 0.1135, keep: true },
  'ST.FERGUS': { name: 'St Fergus', country: 'GB', lat: 57.57, lon: -1.84 }, TEESSIDE: { name: 'Teesside', country: 'GB', lat: 54.62, lon: -1.17 },
  KÅRSTØ: { name: 'Kårstø', country: 'NO', lat: 59.27, lon: 5.52 }, KOLLSNES: { name: 'Kollsnes', country: 'NO', lat: 60.55, lon: 4.84 },
  NYHAMNA: { name: 'Nyhamna', country: 'NO', lat: 62.85, lon: 6.95 }, MELKØYA: { name: 'Melkøya', country: 'NO', lat: 70.69, lon: 23.6 },
  TJELDBERGODDEN: { name: 'Tjeldbergodden', country: 'NO', lat: 63.4, lon: 8.7 }, MONGSTAD: { name: 'Mongstad', country: 'NO', lat: 60.81, lon: 5.03 },
  STURE: { name: 'Sture', country: 'NO', lat: 60.62, lon: 4.85 }, 'Niechorze-Pogorzelica, Polen': { name: 'Niechorze (Baltic Pipe)', country: 'PL', lat: 54.0975, lon: 15.0815, keep: true },
};

// Every vertex Sodir maps (about 4 200 for the whole network), at 5 decimals (~1 m): the lines stay true when zoomed in
// to a plant. (An earlier version kept one point per km at ~100 m precision, so lines stopped short of the terminals.)
const full = (line) => line.map(([x, y]) => [Math.round(x * 1e5) / 1e5, Math.round(y * 1e5) / 1e5]);
const kmBetween = ([x1, y1], [x2, y2]) => {
  const r = Math.PI / 180; const h = Math.sin(((y2 - y1) * r) / 2) ** 2 + Math.cos(y1 * r) * Math.cos(y2 * r) * Math.sin(((x2 - x1) * r) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
};
// Terminal positions from Sodir's own facility register (the fixed list above is the fallback).
function sodirPositions() {
  const file = path.join(__dirname, '..', 'data', 'raw', 'facility_fixed.csv');
  if (!fs.existsSync(file)) return new Map();
  const deg = (d, m, s, code) => (+d + +m / 60 + +s / 3600) * (/[SW]/.test(code) ? -1 : 1);
  return new Map(parseCsv(fs.readFileSync(file, 'utf8')).filter((r) => r.fclKind === 'ONSHORE FACILITY')
    .map((r) => [r.fclName.trim(), { lat: +deg(r.fclNsDeg, r.fclNsMin, r.fclNsSec, r.fclNsCode).toFixed(5), lon: +deg(r.fclEwDeg, r.fclEwMin, r.fclEwSec, r.fclEwCode).toFixed(5) }]));
}
// Sodir maps some pipelines only to their landfall: Statpipe, Åsgard Transport and the Sleipner condensate line stop at
// Kalstø on Karmøy, about 20 km from the Kårstø plant they belong to. Such a missing last stretch (over CONNECT_KM) is
// added as a separate, marked connector – a straight dashed line from the end Sodir maps to the terminal.
const CONNECT_KM = 0.3;

// Offshore installations on the Norwegian shelf in service, from Sodir's facility list (data/raw/facility_fixed.csv,
// fetched by build-data). Platforms and floating units that process, drill or produce, and the riser platforms of the
// transport system (Draupner, Sleipner R: pipelines meet and gas is routed on – the trunk lines' junctions).
// Wind turbines, flare stacks, bridge supports and subsea templates are left out.
const FLOATING = /FPSO|FSU|SPAR|SEMISUB|TLP|MOPU/;
function parseCsv(text) {
  const rows = []; let row = []; let cell = ''; let q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [h, ...data] = rows;
  return data.filter((r) => r.length === h.length).map((r) => Object.fromEntries(h.map((k, i) => [k, r[i]])));
}
const title = (s) => s.toLowerCase().replace(/(^|[\s/(-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()).replace(/\b(Fpso|Fpu|Fsu|Lq|Rp|Dp|Pdq|Ppd)\b/gi, (m) => m.toUpperCase());
function readInstallations() {
  const file = path.join(__dirname, '..', 'data', 'raw', 'facility_fixed.csv');
  if (!fs.existsSync(file)) { console.warn('installations: data/raw/facility_fixed.csv missing – run npm run build:data'); return []; }
  const deg = (d, m, s, code) => (+d + +m / 60 + +s / 3600) * (/[SW]/.test(code) ? -1 : 1);
  return parseCsv(fs.readFileSync(file, 'utf8'))
    .filter((r) => ['IN SERVICE', 'INSTALLATION'].includes(r.fclPhase) && r.fclSurface === 'Y' && r.fclNationName === 'Norway'
      && !/ONSHORE|LANDFALL|WIND TURBINE/.test(r.fclKind) && /PROCESSING|DRILLING|RISER|PRODUCER|WELLHEAD|EXPORT|STORAGE/.test(r.fclFunctions))
    .map((r) => {
      const riser = /RISER/.test(r.fclFunctions) && !/DRILLING/.test(r.fclFunctions);
      return {
        name: title(r.fclName), type: riser ? 'riser' : FLOATING.test(r.fclKind) ? 'floating' : 'fixed',
        kind: r.fclKind, functions: r.fclFunctions.split(/\s+-\s+/).filter(Boolean),
        field: r.fclBelongsToKind === 'FIELD' ? title(r.fclBelongsToName) : null, system: r.fclBelongsToKind === 'TUF' ? title(r.fclBelongsToName) : /^DRAUPNER/.test(r.fclName) ? 'Gassled' : null, // Sodir links only Draupner S to Gassled; Draupner E is the same hub
        operator: r.fclCurrentOperatorName || null, start: +(r.fclStartupDate || '').slice(-4) || null, depth: +r.fclWaterDepth || null,
        lat: +deg(r.fclNsDeg, r.fclNsMin, r.fclNsSec, r.fclNsCode).toFixed(4), lon: +deg(r.fclEwDeg, r.fclEwMin, r.fclEwSec, r.fclEwCode).toFixed(4),
        url: r.fclFactPageUrl || null,
      };
    })
    .filter((i) => Number.isFinite(i.lat) && Number.isFinite(i.lon))
    .sort((a, b) => a.name.localeCompare(b.name, 'nb'));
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
  const pos = sodirPositions();
  const termAt = (key) => {
    const t = TERMINALS[key]; if (!t) return null;
    const s = !t.keep && pos.get(t.sodir || key);
    const { sodir, keep, ...rest } = t; void sodir; void keep;
    return s ? { ...rest, lat: s.lat, lon: s.lon } : rest;
  };
  const connectors = [];
  for (const f of gj.features ?? []) {
    const p = f.properties ?? {};
    if (!f.geometry || !['IN SERVICE', 'INSTALLATION'].includes(p.pplCurrentPhase)) continue;
    if (!['Gas', 'Oil', 'Condensate'].includes(p.pplMedium)) continue; // CO2 injection lines are not export routes
    const lines = (f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates).map(full).filter((l) => l.length > 1);
    if (!lines.length) continue;
    const name = ((p.pplMapLabel || p.pplBelongsToName || '').trim() || (p.fclNameTo && /Polen/.test(p.fclNameTo) ? 'Baltic Pipe' : p.pplName)).replace(/^Statpipie$/, 'Statpipe'); // Sodir has a typo on one segment
    const props = { name, medium: p.pplMedium.toLowerCase(), dim: p.pplDimension || null, from: p.fclNameFrom || null, to: p.fclNameTo === 'EMDEN' && /^Europipe/.test(name) ? 'DORNUM' : p.fclNameTo || null, operator: p.cmpLongName || null, building: p.pplCurrentPhase === 'INSTALLATION', url: p.pplFactPageUrl || null };
    features.push({ type: 'Feature', properties: props, geometry: { type: 'MultiLineString', coordinates: lines } });
    for (const raw of [p.fclNameTo, p.fclNameFrom]) {
      const key = raw === 'EMDEN' && /^Europipe/.test(name) ? 'DORNUM' : raw;
      const t = termAt(key);
      if (!t) continue;
      if (raw === p.fclNameTo) {
        if (!terminals.has(t.name)) terminals.set(t.name, { ...t, media: new Set() });
        terminals.get(t.name).media.add(p.pplMedium.toLowerCase());
      }
      // The vertex nearest the terminal; if it is more than CONNECT_KM away, Sodir's map stops short of it.
      let best = null;
      for (const l of lines) for (const v of l) { const d = kmBetween(v, [t.lon, t.lat]); if (!best || d < best.d) best = { d, v }; }
      if (best && best.d > CONNECT_KM) connectors.push({ type: 'Feature', properties: { ...props, connector: true, gapKm: Math.round(best.d * 10) / 10, terminal: t.name }, geometry: { type: 'MultiLineString', coordinates: [[best.v, [t.lon, t.lat]]] } });
    }
  }
  features.push(...connectors);
  for (const c of connectors) console.log(`  connector: ${c.properties.name} → ${c.properties.terminal}, ${c.properties.gapKm} km not mapped by Sodir`);
  const installations = readInstallations();
  const out = {
    generated: new Date().toISOString().slice(0, 10), source: 'Sokkeldirektoratet (Sodir) FactMaps – Pipelines, and FactPages – Facilities, NLOD',
    type: 'FeatureCollection', features,
    terminals: [...terminals.values()].map((t) => ({ ...t, media: [...t.media] })),
    installations,
  };
  fs.writeFileSync(OUT, JSON.stringify(out));
  console.log(`Wrote ${features.length} pipelines (${features.filter((f) => f.properties.medium === 'gas').length} gas), ${out.terminals.length} terminals and ${installations.length} offshore installations (${installations.filter((i) => i.type === 'riser').length} riser platforms) to public/data/pipelines.json (${(fs.statSync(OUT).size / 1024).toFixed(0)} kB)`);
}

module.exports = { build };
if (require.main === module) build({ useCache: process.argv.includes('--cache') }).catch((e) => { console.error(e); process.exit(1); });
