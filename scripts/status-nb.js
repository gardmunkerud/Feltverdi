// Norwegian status texts for the field pages. Sodir publishes the "Status" section only in English (the other
// sections exist in Norwegian), so data/status-nb.json holds a Norwegian translation of each English text,
// together with the English text it was translated from. A translation is used only while that source still
// matches Sodir's current text; when Sodir rewrites a status, the page shows the English original until the
// translation is updated (`node scripts/status-nb.js` lists those that need it).
const fs = require('fs');
const path = require('path');

const FILE = path.join(__dirname, '..', 'data', 'status-nb.json');
const norm = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

function load() {
  try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { return {}; }
}

// Adds statusTextNb to each field (empty when no up-to-date translation exists). Returns the fields lacking one.
function applyStatusNb(fields) {
  const T = load();
  const missing = [];
  for (const f of fields) {
    const t = T[String(f.id)];
    f.statusTextNb = f.statusText && t && norm(t.en) === norm(f.statusText) ? t.nb : '';
    if (f.statusText && !f.statusTextNb) missing.push(f.name);
  }
  return missing;
}

module.exports = { applyStatusNb };

// Run directly: add the translations to public/data/fields.json and list texts that need translating.
if (require.main === module) {
  const file = path.join(__dirname, '..', 'public', 'data', 'fields.json');
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const fields = data.fields || data;
  const missing = applyStatusNb(fields);
  fs.writeFileSync(file, JSON.stringify(data));
  console.log(`Norwegian status texts: ${fields.filter((f) => f.statusTextNb).length} of ${fields.filter((f) => f.statusText).length}`);
  if (missing.length) console.log(`Needs translation (Sodir changed or added the text): ${missing.join(', ')}`);
}
