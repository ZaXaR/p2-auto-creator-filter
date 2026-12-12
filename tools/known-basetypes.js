// Оновлює web/known-basetypes.json — список назв BaseType, які точно існують у грі.
// Джерело — будь-який свіжий фільтр NeverSink для PoE2 (FilterBlade / GitHub):
//   node tools/known-basetypes.js "шлях/до/NeverSink.filter"
// Генератор бере у фільтр лише назви з цього списку або ті, що зараз торгуються на poe.ninja.
const fs = require('fs');
const path = require('path');
const src = process.argv[2];
if (!src) { console.error('Вкажи шлях до .filter'); process.exit(1); }
const names = new Set();
for (const line of fs.readFileSync(src, 'utf8').split(/\r?\n/)) {
  const t = line.replace(/^#/, '').trim();
  if (/^BaseType\b/.test(t)) for (const m of t.matchAll(/"([^"]+)"/g)) names.add(m[1]);
}
const out = path.join(__dirname, '..', 'web', 'known-basetypes.json');
let old = [];
try { old = JSON.parse(fs.readFileSync(out, 'utf8')).names || []; } catch {}
old.forEach(n => names.add(n)); // список лише росте: старі назви не губимо
fs.writeFileSync(out, JSON.stringify({ source: path.basename(src), updated: new Date().toISOString().slice(0, 10), names: [...names].sort() }, null, 0));
console.log(`✅ ${names.size} назв → ${out}`);
