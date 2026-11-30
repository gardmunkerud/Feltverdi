// Builds public/data/coast/: a detailed coastline around each gas plant and receiving terminal, for the Infrastruktur
// map when zoomed in close (the base map's Natural Earth outline is too coarse there – it puts Kårstø and Kollsnes in
// the sea). Source: OpenStreetMap (natural=coastline, via the Overpass API), © OpenStreetMap contributors, ODbL.
// Each area (about 50 × 50 km, nearby terminals share one) is simplified to ~40 m and islets shorter than 800 m around are
// dropped; the page loads an area only when the map is zoomed in over it, so the site stays self-contained.
// Not part of the regular build (Overpass is a shared service): run npm run build:coast-detail when terminals change.
const fs = require('fs');
const path = require('path');

const OUT = path.join(__dirname, '..', 'public', 'data', 'coast');
// The main Overpass server and public mirrors, tried in turn when one is busy.
const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
const HALF_LAT = 0.22; const TOL_M = 40; const MIN_LEN_M = 800;
const RAW = path.join(__dirname, '..', 'data', 'raw', 'coast'); // Overpass answers, kept so a rerun resumes and re-simplifies offline
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function simplify(pts, tol, lat0) {
  const k = Math.cos((lat0 * Math.PI) / 180) * 111320; const P = pts.map(([x, y]) => [x * k, y * 110540]);
  if (pts.length < 3) return pts;
  // A closed ring (an island) starts and ends at the same point, so the line between its ends has no length and every
  // point would count as on it – the island would vanish. Split it at the point farthest from the start instead.
  const [sx, sy] = pts[0]; const [ex, ey] = pts[pts.length - 1];
  if (sx === ex && sy === ey && pts.length > 3) {
    let far = 1, fd = -1;
    for (let i = 1; i < P.length - 1; i++) { const d = Math.hypot(P[i][0] - P[0][0], P[i][1] - P[0][1]); if (d > fd) { fd = d; far = i; } }
    return simplify(pts.slice(0, far + 1), tol, lat0).concat(simplify(pts.slice(far), tol, lat0).slice(1));
  }
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop(); const [x1, y1] = P[a]; const [x2, y2] = P[b];
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1; let md = 0, mi = -1;
    for (let i = a + 1; i < b; i++) { const d = Math.abs(dy * P[i][0] - dx * P[i][1] + x2 * y1 - y2 * x1) / L; if (d > md) { md = d; mi = i; } }
    if (md > tol) { keep[mi] = 1; stack.push([a, mi], [mi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
// Joins ways that continue one another (a way's last point is the next way's first) into longer lines.
function joinWays(ways) {
  const key = ([x, y]) => `${x.toFixed(7)},${y.toFixed(7)}`;
  const byStart = new Map(); ways.forEach((w, i) => { const k = key(w[0]); if (!byStart.has(k)) byStart.set(k, []); byStart.get(k).push(i); });
  const ends = new Set(ways.map((w) => key(w[w.length - 1])));
  const used = new Uint8Array(ways.length); const out = [];
  const grow = (i) => {
    const line = ways[i].slice(); used[i] = 1;
    for (;;) {
      const next = (byStart.get(key(line[line.length - 1])) || []).find((j) => !used[j]);
      if (next == null) break;
      used[next] = 1; line.push(...ways[next].slice(1));
    }
    return line;
  };
  // Start from ways nothing leads into (open coastlines), then whatever is left (closed rings such as islands).
  ways.forEach((w, i) => { if (!used[i] && !ends.has(key(w[0]))) out.push(grow(i)); });
  ways.forEach((w, i) => { if (!used[i]) out.push(grow(i)); });
  return out;
}
const lengthM = (pts, lat0) => { const k = Math.cos((lat0 * Math.PI) / 180) * 111320; let s = 0; for (let i = 1; i < pts.length; i++) s += Math.hypot((pts[i][0] - pts[i - 1][0]) * k, (pts[i][1] - pts[i - 1][1]) * 110540); return s; };

async function build() {
  const P = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'public', 'data', 'pipelines.json'), 'utf8'));
  // Areas: one per terminal, merged when terminals are close (Kollsnes, Sture and Mongstad; Emden and Dornum).
  const areas = [];
  for (const t of P.terminals) {
    const a = areas.find((x) => Math.abs(x.lat - t.lat) < 0.35 && Math.abs(x.lon - t.lon) < 0.6);
    if (a) { a.names.push(t.name); a.pts.push([t.lat, t.lon]); a.lat = a.pts.reduce((s, p) => s + p[0], 0) / a.pts.length; a.lon = a.pts.reduce((s, p) => s + p[1], 0) / a.pts.length; }
    else areas.push({ names: [t.name], pts: [[t.lat, t.lon]], lat: t.lat, lon: t.lon, home: t.country === 'NO' });
  }
  areas.sort((a, b) => b.home - a.home); // the Norwegian plants first: their fjord coasts need the detail most
  fs.mkdirSync(OUT, { recursive: true });
  const index = []; const missing = [];
  for (const a of areas) {
    const halfLon = HALF_LAT / Math.cos((a.lat * Math.PI) / 180);
    const lats = a.pts.map((p) => p[0]); const lons = a.pts.map((p) => p[1]);
    const bbox = [Math.min(...lats) - HALF_LAT, Math.min(...lons) - halfLon, Math.max(...lats) + HALF_LAT, Math.max(...lons) + halfLon].map((v) => +v.toFixed(3));
    const slug = a.names[0].toLowerCase().replace(/æ/g, 'ae').replace(/ø/g, 'o').replace(/å/g, 'a').normalize('NFKD').replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '');
    const q = `[out:json][timeout:120];way["natural"="coastline"](${bbox.join(',')});out geom;`;
    const rawFile = path.join(RAW, slug + '.json');
    let json = fs.existsSync(rawFile) ? JSON.parse(fs.readFileSync(rawFile, 'utf8')) : null;
    const fetched = !json;
    const offline = process.argv.includes('--offline'); // rebuild from data/raw/coast only, no Overpass requests
    for (let attempt = 0; attempt < (offline ? 0 : 6) && !json; attempt++) {
      try {
        const res = await fetch(OVERPASS[attempt % OVERPASS.length], { method: 'POST', signal: AbortSignal.timeout(100000), headers: { 'User-Agent': 'feltverdi-data-build', 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(q) });
        if (res.ok) { json = await res.json(); fs.mkdirSync(RAW, { recursive: true }); fs.writeFileSync(rawFile, JSON.stringify(json)); continue; }
        console.warn(`${slug}: HTTP ${res.status}, retrying`);
      } catch (e) { console.warn(`${slug}: ${e.cause?.code || e.message}, retrying`); }
      await sleep(5000 + attempt * 5000);
    }
    // Overpass still busy: skip this area for now (the map keeps the coarse outline there); a rerun fills it in.
    if (!json) { console.warn(`${slug}: skipped – Overpass did not answer; run again later`); missing.push(a.names.join(', ')); continue; }
    // OpenStreetMap splits the coastline into many short ways. Join them end to start into continuous coastlines first;
    // only then drop the short ones (skerries), so no gaps open in the mainland coast.
    const lines = [];
    let raw = 0;
    const chains = joinWays(json.elements.map((w) => (w.geometry || []).map((g) => [g.lon, g.lat])).filter((p) => p.length > 1));
    for (const pts of chains) {
      raw += pts.length;
      if (lengthM(pts, a.lat) < MIN_LEN_M) continue;
      lines.push(simplify(pts, TOL_M, a.lat).map(([x, y]) => [Math.round(x * 1e5) / 1e5, Math.round(y * 1e5) / 1e5]));
    }
    const file = `${slug}.json`;
    fs.writeFileSync(path.join(OUT, file), JSON.stringify({ names: a.names, bbox, lines }));
    const kb = fs.statSync(path.join(OUT, file)).size / 1024;
    index.push({ file, names: a.names, bbox });
    console.log(`${a.names.join(', ')}: ${lines.length} coastline pieces, ${lines.reduce((s, l) => s + l.length, 0)} points (from ${raw}), ${kb.toFixed(0)} kB`);
    if (fetched) await sleep(5000); // be gentle with the shared Overpass service
  }
  fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify({ generated: new Date().toISOString().slice(0, 10), source: 'OpenStreetMap contributors (natural=coastline), ODbL', areas: index }));
  console.log(`Wrote ${index.length} areas to public/data/coast/${missing.length ? `; not yet available: ${missing.join('; ')}` : ''}`);
}

if (require.main === module) build().catch((e) => { console.error(e); process.exit(1); });
module.exports = { build };
