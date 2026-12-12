// Оновлює web/base-classes.json — до якого класу (Bows, Body Armours…) належить кожна база спорядження.
// Джерело — poe2db.tw (дані гри); беруться лише назви, які є у web/known-basetypes.json (перевірені за NeverSink).
//   NODE_USE_ENV_PROXY=1 node tools/base-classes.js
const fs = require('fs');
const path = require('path');
const G = require('../web/generator');

const CLASSES = [...G.WEAPONS, ...G.ARMOUR_CLASSES, ...G.JEWELLERY];
const known = new Set(require('../web/known-basetypes.json').names);

(async () => {
  const map = {};
  for (const cls of CLASSES) {
    const url = `https://poe2db.tw/us/${cls.replace(/ /g, '_')}`;
    try {
      const res = await fetch(url, { headers: { 'user-agent': 'p2-auto-creator-filter (filter generator)' } });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const html = await res.text();
      let n = 0;
      for (const m of html.matchAll(/<a class="whiteitem[^"]*"[^>]*>([^<]+)<\/a>/g)) {
        const name = m[1].replace(/&#0?39;|&apos;/g, "'").replace(/&amp;/g, '&').trim();
        if (known.has(name) && !map[name]) { map[name] = cls; n++; }
      }
      console.log(`${cls}: ${n}`);
    } catch (e) { console.log(`⚠ ${cls}: ${e.message}`); }
  }
  const out = path.join(__dirname, '..', 'web', 'base-classes.json');
  fs.writeFileSync(out, JSON.stringify({ source: 'poe2db.tw', updated: new Date().toISOString().slice(0, 10), bases: map }));
  console.log(`✅ ${Object.keys(map).length} баз → ${out}`);
})();
