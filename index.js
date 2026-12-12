// CLI без інтерфейсу:
//   node index.js                                   — остання ліга, строгість 2, універсальний
//   node index.js --level 3 --class Deadeye         — під клас
//   node index.js --league "Conquerors of Wraeclast" --level 4 --class "Infernalist,Lich"
//   node index.js --offline                         — без запитів, з data/snapshot.json
//   node index.js --neversink "NeverSink.filter" --level 0 --class Deadeye — обʼєднати з фільтром NeverSink
//     (+ --ns-colors — лишити його оригінальні кольори замість твоєї палітри)
//   node index.js --pob builds.txt --class Duelist  — спорядження топ-гравців: файл з кодами Path of Building (по одному в рядку)
//   node index.js --levels                          — таблиця строгостей і рекомендованих рівнів
const fs = require('fs');
const path = require('path');
const { collect } = require('./lib/collect');
const G = require('./web/generator');
const config = require('./config/config.json');

function arg(name, def) {
  const i = process.argv.indexOf(`--${name}`);
  if (i === -1) return def;
  const v = process.argv[i + 1];
  return v && !v.startsWith('--') ? v : true;
}

(async () => {
  if (arg('levels', false)) {
    console.log('Строгість              Рівень персонажа / контент');
    G.LEVELS.forEach(l => console.log(`  ${l.id}  ${l.key.padEnd(20)} ${l.rec.ua}`));
    return;
  }
  const snapPath = path.join(__dirname, 'data', 'snapshot.json');
  let snapshot;
  if (arg('offline', false)) {
    snapshot = JSON.parse(fs.readFileSync(snapPath, 'utf8'));
  } else {
    snapshot = await collect({ league: arg('league'), log: m => console.log(m) });
    fs.mkdirSync(path.dirname(snapPath), { recursive: true });
    fs.writeFileSync(snapPath, JSON.stringify(snapshot));
  }

  const level = Math.max(0, Math.min(6, +arg('level', 2)));
  const classes = arg('class') ? String(arg('class')).split(',').map(s => s.trim()).filter(Boolean) : [];
  const mode = classes.length ? 'class' : 'all';
  const gear = G.gearFor(classes);
  const bu = G.buildUniquesFor(snapshot, classes).list.map(u => u.name);
  const L = G.LEVELS[level];
  const filterName = G.filterName(L, classes);

  let known = null;
  try { known = require('./web/known-basetypes.json').names; } catch { /* без перевірки назв */ }
  const nsPath = arg('neversink');
  const nsText = typeof nsPath === 'string' ? fs.readFileSync(nsPath, 'utf8') : null;
  if (nsText) known = [...new Set([...(known || []), ...G.namesFromFilter(nsText)])];
  const pobBuilds = [];
  const pobPath = arg('pob');
  if (typeof pobPath === 'string') {
    const zlib = require('zlib');
    for (const code of fs.readFileSync(pobPath, 'utf8').split(/\r?\n/).map(l => l.trim()).filter(Boolean)) {
      try {
        const b = G.parsePobXml(zlib.inflateSync(Buffer.from(G.pobCodeToBytes(code))).toString('utf8'), known);
        if (G.pobMatches(b, classes)) pobBuilds.push(b);
        console.log(`🧙 PoB: ${b.ascendancy || b.className} — ${b.uniques.length} унікалок, ${b.rareBases.length} баз` + (G.pobMatches(b, classes) ? '' : ' (не для вибраних класів)'));
      } catch (e) { console.log('⚠ PoB: не вдалося прочитати код — ' + e.message); }
    }
  }
  let guideBases = null;
  if (classes.length) {
    try {
      const g = G.guideBasesFor(snapshot, classes, require('./web/base-classes.json').bases);
      guideBases = { endgame: g.endgame.map(b => b.name), leveling: g.leveling.map(b => b.name) };
      console.log(`📚 Бази з гайдів maxroll: ${g.endgame.length} ендгейм, ${g.leveling.length} прокачка`);
    } catch { /* немає base-classes.json */ }
  }
  const o = { pobBuilds, guideBases, level, mode, classes, weapons: gear.weapons, defences: gear.defences, buildUniques: bu, filterName, known, restyle: !arg('ns-colors', false) };
  const r = nsText ? G.mergeWithNeverSink(nsText, snapshot, config, o) : G.generate(snapshot, config, o);
  console.log(`🎚 Строгість ${L.key} — рекомендований рівень персонажа: ${L.rec.ua}`);
  if (nsText) console.log(`🧩 Основа NeverSink ${r.neverSink.version} · ${r.neverSink.type}` + (r.restyle ? ` · перефарбовано ${r.restyle.restyled} блоків` : ' · кольори NeverSink'));

  fs.mkdirSync(path.join(__dirname, 'output'), { recursive: true });
  const out = path.join(__dirname, 'output', `${o.filterName}.filter`);
  fs.writeFileSync(out, r.text);

  const lastPath = path.join(__dirname, 'data', 'last-filter.json');
  if (fs.existsSync(lastPath)) {
    const changes = G.compareVersions(r.tiered, JSON.parse(fs.readFileSync(lastPath, 'utf8')));
    console.log(`\n🔄 Змін порівняно з минулим запуском: ${changes.length}`);
    changes.slice(0, 40).forEach(c => console.log('  ' + c));
  }
  fs.writeFileSync(lastPath, JSON.stringify(r.tiered, null, 2));

  if (r.junk?.length) {
    const rescued = r.junk.flatMap(j => j.rescued);
    console.log(`\n🗑 Сміття за цінами ліги: ${r.junk.reduce((a, j) => a + j.auto.length + j.fromList.length, 0)} предметів`);
    if (rescued.length) console.log('  Повернуто зі старого списку (подорожчало): ' + rescued.map(x => `${x.name} ${x.ex} ex`).join(', '));
  }
  if (r.warnings.length) {
    console.log('\n🚨 Увага:');
    r.warnings.forEach(w => console.log('  – ' + w));
  }
  console.log(`\n💰 1 Divine ≈ ${snapshot.divineInEx?.toFixed(2)} Exalted · ліга ${snapshot.league.name}`);
  r.stats.sections.forEach((s, i) => console.log(`  ${i + 1}. ${s.name}: ${s.count}`));
  console.log(`\n✅ Фільтр: ${out}`);
})().catch(e => { console.error('❌', e.message); process.exit(1); });
