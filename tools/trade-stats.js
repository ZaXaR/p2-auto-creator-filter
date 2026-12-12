// web/trade-stats.json: текст мода (числа → #) → id стату на трейді pathofexile.com
// Джерело: Exiled Exchange 2 (MIT), renderer/public/data/en/stats.ndjson
// Використання: node tools/trade-stats.js шлях/до/stats.ndjson
const fs = require('fs');
const src = process.argv[2];
if (!src) { console.error('вкажи шлях до stats.ndjson'); process.exit(1); }
const KIND = { explicit: 'e', implicit: 'i', rune: 'r', fractured: 'f', crafted: 'c', desecrated: 's', enchant: 'n' };
const stats = {};
let n = 0;
for (const line of fs.readFileSync(src, 'utf8').split('\n')) {
  if (!line.trim()) continue;
  const row = JSON.parse(line);
  // Групи: один текст — локальний стат (на самому предметі броні/зброї) або глобальний
  for (const e of row.stats || [row]) add(e, !!row.stats);
}
function add(e, grouped) {
  const ids = e.trade && e.trade.ids || {};
  const any = Object.values(ids).flat()[0];
  if (!any || ids.pseudo) return;
  const num = any.replace(/^[a-z]+\./, '');
  const kinds = Object.keys(ids).filter(k => ids[k].some(x => x.endsWith('.' + num))).map(k => KIND[k] || '').join('');
  const local = grouped && /^local_/.test(e.id || '');
  for (const m of e.matchers || []) {
    if (!m.string || m.value != null) continue;
    const v = m.negate ? [num, kinds, 1] : [num, kinds];
    const cur = stats[m.string];
    if (!cur) { stats[m.string] = local ? { l: v } : v; n++; }
    else if (!Array.isArray(cur)) { if (local) cur.l = cur.l || v; else cur.g = cur.g || v; }
    else if (local) stats[m.string] = { g: cur, l: v };
  }
}
fs.writeFileSync('web/trade-stats.json', JSON.stringify({ source: 'Exiled Exchange 2 (MIT), github.com/Kvan7/Exiled-Exchange-2', updated: new Date().toISOString().slice(0, 10), kinds: 'e=explicit i=implicit r=rune f=fractured c=crafted s=desecrated n=enchant; {l: локальний на броні/зброї, g: глобальний}', stats }));
console.log('trade-stats.json:', n, 'модів');
