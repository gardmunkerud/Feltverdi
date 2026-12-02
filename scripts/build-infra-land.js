// Builds public/data/land/: the land fill for the Infrastruktur map, from OpenStreetMap's simplified land polygons
// (osmdata.openstreetmap.de, © OpenStreetMap contributors, ODbL). The site's base map (Natural Earth 1:50m) is too coarse
// for the gas plants and terminals – it puts Kollsnes, Sture, Melkøya and Dunkerque in the sea, since they sit on islands
// or right at the shore. Two levels: overview.json (about 1.5 km detail, islands under 20 km² dropped; full detail kept within 6 km of each terminal)
// for the zoomed-out map, and detail-*.json (about 80 m, 4° × 2° tiles; full detail within 2 km of a terminal) loaded when the map is zoomed in.
// Input: data/raw/osm-land/simplified-land-polygons-complete-3857/simplified_land_polygons.shp (download the zip from
// https://osmdata.openstreetmap.de/data/land-polygons.html – "Simplified, Mercator" – and unpack it there).
// Not part of the regular build: run npm run build:infra-land when the terminals or the map area change.
const fs = require('fs');
const path = require('path');

const SHP = path.join(__dirname, '..', 'data', 'raw', 'osm-land', 'simplified-land-polygons-complete-3857', 'simplified_land_polygons.shp');
const OUT = path.join(__dirname, '..', 'public', 'data', 'land');
const BOX = { w: -30, e: 50, s: 46, n: 83 }; // the Infrastruktur map's bounds
// Detail tiles: 4° × 2°, one file per tile with land in it.
const TILE_W = 4, TILE_H = 2;
const R = 6378137;
const toLonLat = (x, y) => [(x / R) * (180 / Math.PI), (2 * Math.atan(Math.exp(y / R)) - Math.PI / 2) * (180 / Math.PI)];

// Reads the polygon records of a shapefile (type 5): each record is a list of rings.
function readShp(file) {
  const b = fs.readFileSync(file); const out = [];
  let o = 100;
  while (o < b.length) {
    const len = b.readInt32BE(o + 4) * 2; const rec = o + 8; o = rec + len;
    if (b.readInt32LE(rec) !== 5) continue;
    const [xmin, ymin, xmax, ymax] = [0, 1, 2, 3].map((i) => b.readDoubleLE(rec + 4 + i * 8));
    const [w, s] = toLonLat(xmin, ymin); const [e, n] = toLonLat(xmax, ymax);
    if (e < BOX.w || w > BOX.e || n < BOX.s || s > BOX.n) continue;
    const np = b.readInt32LE(rec + 36); const nPts = b.readInt32LE(rec + 40);
    const parts = []; for (let i = 0; i < np; i++) parts.push(b.readInt32LE(rec + 44 + i * 4));
    const p0 = rec + 44 + np * 4; const rings = [];
    for (let i = 0; i < np; i++) {
      const a = parts[i], z = i + 1 < np ? parts[i + 1] : nPts; const ring = [];
      for (let k = a; k < z; k++) ring.push(toLonLat(b.readDoubleLE(p0 + k * 16), b.readDoubleLE(p0 + k * 16 + 8)));
      rings.push(ring);
    }
    out.push(rings);
  }
  return out;
}
// Clips a ring to a rectangle (Sutherland–Hodgman). Fine for a fill without an outline: the cut edges run along the box.
function clipRing(ring, w, s, e, n) {
  const edges = [
    [(p) => p[0] >= w, (a, b) => [w, a[1] + ((b[1] - a[1]) * (w - a[0])) / (b[0] - a[0])]],
    [(p) => p[0] <= e, (a, b) => [e, a[1] + ((b[1] - a[1]) * (e - a[0])) / (b[0] - a[0])]],
    [(p) => p[1] >= s, (a, b) => [a[0] + ((b[0] - a[0]) * (s - a[1])) / (b[1] - a[1]), s]],
    [(p) => p[1] <= n, (a, b) => [a[0] + ((b[0] - a[0]) * (n - a[1])) / (b[1] - a[1]), n]],
  ];
  let pts = ring;
  for (const [inside, cut] of edges) {
    if (!pts.length) break;
    const res = [];
    for (let i = 0; i < pts.length; i++) {
      const cur = pts[i], prev = pts[(i + pts.length - 1) % pts.length];
      if (inside(cur)) { if (!inside(prev)) res.push(cut(prev, cur)); res.push(cur); } else if (inside(prev)) res.push(cut(prev, cur));
    }
    pts = res;
  }
  return pts;
}
// Douglas–Peucker on a closed ring, tolerance in metres. Points within nearKm of a terminal are always kept, so a plant on
// the shore or on a small island stays on land however coarse the rest of the outline is.
function simplify(pts, tol, near = [], nearKm = 0) {
  if (pts.length < 5) return pts;
  const lat0 = pts[0][1]; const kx = Math.cos((lat0 * Math.PI) / 180) * 111320, ky = 110540;
  const P = pts.map(([x, y]) => [x * kx, y * ky]);
  let far = 1, fd = -1;
  for (let i = 1; i < P.length; i++) { const d = Math.hypot(P[i][0] - P[0][0], P[i][1] - P[0][1]); if (d > fd) { fd = d; far = i; } }
  const keep = new Uint8Array(pts.length); keep[0] = keep[far] = keep[pts.length - 1] = 1;
  const N = near.map(([x, y]) => [x * kx, y * ky]); const r2 = (nearKm * 1000) ** 2;
  if (r2) for (let i = 0; i < P.length; i++) if (N.some(([x, y]) => (P[i][0] - x) ** 2 + (P[i][1] - y) ** 2 < r2)) keep[i] = 1;
  const fixed = []; keep.forEach((k, i) => { if (k) fixed.push(i); });
  const stack = []; for (let j = 1; j < fixed.length; j++) stack.push([fixed[j - 1], fixed[j]]);
  while (stack.length) {
    const [a, b] = stack.pop(); if (b - a < 2) continue;
    const [x1, y1] = P[a]; const [x2, y2] = P[b]; const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1;
    let md = 0, mi = -1;
    for (let i = a + 1; i < b; i++) { const d = Math.abs(dy * P[i][0] - dx * P[i][1] + x2 * y1 - y2 * x1) / L; if (d > md) { md = d; mi = i; } }
    if (md > tol) { keep[mi] = 1; stack.push([a, mi], [mi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
const areaKm2 = (r) => { let s = 0; const k = Math.cos((r[0][1] * Math.PI) / 180) * 111.32; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += (r[j][0] * k) * (r[i][1] * 110.54) - (r[i][0] * k) * (r[j][1] * 110.54); return Math.abs(s / 2); };
const inRing = (r, x, y) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
const round = (r, d) => { const f = 10 ** d; const out = []; for (const [x, y] of r) { const p = [Math.round(x * f) / f, Math.round(y * f) / f]; const q = out[out.length - 1]; if (!q || q[0] !== p[0] || q[1] !== p[1]) out.push(p); } return out; };

// One level: clip every polygon to the box, simplify, drop small islands (except ones with a terminal), round.
function level(polys, { w, s, e, n }, tol, minKm2, digits, keepAt, nearKm) {
  const out = [];
  for (const rings of polys) {
    const kept = [];
    for (const ring of rings) {
      let r = clipRing(ring, w, s, e, n); if (r.length < 4) continue;
      const a = areaKm2(r);
      if (a < minKm2 && !keepAt.some(([x, y]) => inRing(r, x, y))) continue;
      r = round(simplify(r, tol, keepAt, nearKm), digits);
      if (r.length >= 4) kept.push(r);
    }
    if (kept.length) out.push(kept);
  }
  return out;
}
const write = (file, polys) => {
  fs.writeFileSync(path.join(OUT, file), JSON.stringify({ type: 'Feature', properties: {}, geometry: { type: 'MultiPolygon', coordinates: polys } }));
  return fs.statSync(path.join(OUT, file)).size / 1024;
};

function build() {
  if (!fs.existsSync(SHP)) throw new Error('Missing ' + SHP + ' – see the note at the top of this script');
  const P = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'public', 'data', 'pipelines.json'), 'utf8'));
  const terms = P.terminals.map((t) => [t.lon, t.lat]);
  const polys = readShp(SHP);
  fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
  const overview = level(polys, BOX, 1500, 20, 3, terms, 6);
  console.log(`overview.json: ${write('overview.json', overview).toFixed(0)} kB`);
  // Detail tiles: every 4° × 2° tile with land in it; the page loads only the ones in view.
  const tiles = [];
  for (let w = BOX.w; w < BOX.e; w += TILE_W) {
    for (let s = BOX.s; s < BOX.n; s += TILE_H) {
      const box = { w, s, e: w + TILE_W, n: s + TILE_H };
            const d = level(polys, box, 80, 0.02, 4, terms, 2);
      if (!d.length) continue;
      const file = `detail-${w}-${s}.json`;
      tiles.push({ file, bbox: [s, w, box.n, box.e], kb: +write(file, d).toFixed(0) });
    }
  }
  fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify({ generated: new Date().toISOString().slice(0, 10), source: 'OpenStreetMap contributors (simplified land polygons, osmdata.openstreetmap.de), ODbL', tiles: tiles.map(({ file, bbox }) => ({ file, bbox })) }));
  console.log(`${tiles.length} detail tiles, ${tiles.reduce((x, t) => x + t.kb, 0)} kB in all, largest ${Math.max(...tiles.map((t) => t.kb))} kB`);
  // Check: every terminal on land in both levels.
  const onLand = (ps, [x, y]) => ps.some((rings) => rings.filter((r) => inRing(r, x, y)).length % 2 === 1);
  for (const t of P.terminals) {
    const tile = tiles.find((z) => t.lat >= z.bbox[0] && t.lat < z.bbox[2] && t.lon >= z.bbox[1] && t.lon < z.bbox[3]);
    const det = tile ? JSON.parse(fs.readFileSync(path.join(OUT, tile.file), 'utf8')).geometry.coordinates : [];
    const a = onLand(overview, [t.lon, t.lat]), b = onLand(det, [t.lon, t.lat]);
    if (!a || !b) console.warn(`  ${t.name}: ${a ? '' : 'in the sea on the overview '}${b ? '' : 'in the sea on the detail'}`);
  }
}

if (require.main === module) build();
module.exports = { build };
