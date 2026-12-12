// Покупки під білд: предмети з Path of Building → пошук на офіційному трейді PoE2
// (зважена сума статів, як робить сам Path of Building, з лімітом ціни).
// Працює і в браузері (window.PoeTrade), і в Node (require).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PoeTrade = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const TRADE = 'https://www.pathofexile.com';
  const SLOTS = ['Weapon 1', 'Weapon 2', 'Helmet', 'Body Armour', 'Gloves', 'Boots', 'Amulet', 'Ring 1', 'Ring 2', 'Ring 3', 'Belt'];
  const SLOT_UA = { 'Weapon 1': 'Зброя', 'Weapon 2': 'Друга рука', Helmet: 'Шолом', 'Body Armour': 'Нагрудник', Gloves: 'Рукавиці', Boots: 'Чоботи', Amulet: 'Амулет', 'Ring 1': 'Кільце 1', 'Ring 2': 'Кільце 2', 'Ring 3': 'Кільце 3', Belt: 'Пояс' };
  const SLOT_CAT = { Helmet: 'armour.helmet', 'Body Armour': 'armour.chest', Gloves: 'armour.gloves', Boots: 'armour.boots', Amulet: 'accessory.amulet', 'Ring 1': 'accessory.ring', 'Ring 2': 'accessory.ring', 'Ring 3': 'accessory.ring', Belt: 'accessory.belt' };
  const CLASS_CAT = {
    Amulets: 'accessory.amulet', Rings: 'accessory.ring', Belts: 'accessory.belt',
    'Body Armours': 'armour.chest', Helmets: 'armour.helmet', Gloves: 'armour.gloves', Boots: 'armour.boots',
    Shields: 'armour.shield', Bucklers: 'armour.buckler', Foci: 'armour.focus', Quivers: 'armour.quiver',
    Bows: 'weapon.bow', Crossbows: 'weapon.crossbow', Wands: 'weapon.wand', Sceptres: 'weapon.sceptre', Staves: 'weapon.staff',
    Quarterstaves: 'weapon.warstaff', Spears: 'weapon.spear', Daggers: 'weapon.dagger', Claws: 'weapon.claw', Flails: 'weapon.flail',
    Talismans: 'weapon.talisman', Traps: 'weapon.trap', 'One Hand Maces': 'weapon.onemace', 'Two Hand Maces': 'weapon.twomace',
    'One Hand Swords': 'weapon.onesword', 'Two Hand Swords': 'weapon.twosword', 'One Hand Axes': 'weapon.oneaxe', 'Two Hand Axes': 'weapon.twoaxe'
  };
  // Валюти бюджету; ціна на трейді — «еквівалент у Exalted», тож платити можна будь-якою
  const CURRENCIES = [
    { id: 'exalted', name: 'Exalted Orb' },
    { id: 'divine', name: 'Divine Orb' },
    { id: 'chaos', name: 'Chaos Orb' }
  ];
  const STATUS = [
    { id: 'available', ua: 'Викуп і особисто (онлайн)' },
    { id: 'securable', ua: 'Лише миттєвий викуп' },
    { id: 'online', ua: 'Лише особисто (онлайн)' },
    { id: 'any', ua: 'Усі' }
  ];
  const MAX_STATS = 14;
  // Точність пошуку рідкісних: кожен стат — окремий фільтр з мінімумом від значення на твоєму предметі
  const MIN_PCT = [
    { v: '100', ua: 'Усі стати, не менше за мої' },
    { v: '80', ua: 'Усі стати, ≥ 80% моїх' },
    { v: '60', ua: 'Усі стати, ≥ 60% моїх' },
    { v: '80-1', ua: '≥ 80% моїх, один стат може бракувати' }
  ];

  const unXml = t => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&amp;/g, '&');

  // Значення з рядка PoB: «+(80-89) to maximum Life» з {range:0.5} → 84.5
  function resolveRanges(line, range) {
    const r = range == null ? 0.5 : range;
    return line.replace(/\((-?[\d.]+)-(-?[\d.]+)\)/g, (_, a, b) => {
      const v = +a + (+b - +a) * r;
      return String(Number.isInteger(+a) && Number.isInteger(+b) ? Math.round(v) : Math.round(v * 100) / 100);
    });
  }

  function parseMod(raw) {
    let line = raw, range = null;
    const tags = [];
    let m;
    while ((m = /^\{([^}]*)\}/.exec(line))) {
      const t = m[1];
      if (/^range:/.test(t)) range = +t.split(':')[1];
      else if (!/^(tags|corruptedRange|variant):/.test(t)) tags.push(t.toLowerCase());
      line = line.slice(m[0].length);
    }
    if (tags.includes('disabled')) return null;
    const text = resolveRanges(line.trim(), range);
    const kind = tags.includes('rune') ? 'rune' : tags.includes('enchant') ? 'enchant' : tags.includes('desecrated') ? 'desecrated'
      : tags.includes('fractured') ? 'fractured' : tags.includes('crafted') ? 'crafted' : 'explicit';
    return { text, kind };
  }

  const FLAGS = /^(Corrupted|Mirrored|Sanctified|Unidentified|Foulborn|Split|Shaper Item|Elder Item)$/i;
  const SPEC = /^(Unique ID|Item Level|LevelReq|Level Req|Quality|Sockets|Rune|Spirit|Armour|Evasion|Evasion Rating|Energy Shield|Runic Ward|Base Type Id|League|Radius|Limited to|Charm Slots|Catalyst|CatalystQuality|Prefix|Suffix|Crafted|Selected Variant|Has Alt Variant.*|Variant.*|Talisman Tier|Unreleased|Requires.*|Item Class|Quiver.*|Cluster.*|Implicits|Source|Upgrade)\s*:/i;

  // Текст одного предмета PoB → опис
  function parseItemText(text, baseClasses) {
    // PoB кладе в предмет службові теги (<ModRange id="1" range="0.5"/>) — це не моди
    const lines = unXml(String(text).replace(/<[^>]*>/g, '\n')).split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const r = lines.findIndex(l => /^Rarity:/i.test(l));
    if (r < 0) return null;
    const rarity = lines[r].split(':')[1].trim().toUpperCase();
    const map = baseClasses || {};
    const baseIn = s => {
      const t = s.replace(/^Superior\s+/, '');
      if (map[t]) return t;
      let best = '';
      for (const k of Object.keys(map)) if (k.length > best.length && (t.endsWith(' ' + k) || t.startsWith(k + ' ') || t.includes(' ' + k + ' '))) best = k;
      return best || t;
    };
    let i = r + 1, name = '', base = '';
    if (rarity === 'RARE' || rarity === 'UNIQUE' || rarity === 'RELIC') {
      name = lines[i++] || ''; base = baseIn(lines[i++] || '');
    } else { name = lines[i++] || ''; base = baseIn(name); }
    const props = {}, implicits = [], mods = [];
    let corrupted = false, nImpl = null;
    for (; i < lines.length; i++) {
      const l = lines[i];
      if (FLAGS.test(l)) { if (/corrupted/i.test(l)) corrupted = true; continue; }
      const im = /^Implicits:\s*(\d+)/i.exec(l);
      if (im) { nImpl = +im[1]; continue; }
      if (nImpl == null && SPEC.test(l)) {
        const [k, ...v] = l.split(':');
        props[k.trim()] = v.join(':').trim();
        continue;
      }
      const mod = parseMod(l);
      if (!mod) continue;
      if (nImpl > 0) { implicits.push({ text: mod.text, kind: mod.kind === 'explicit' ? 'implicit' : mod.kind }); nImpl--; }
      else mods.push(mod);
    }
    return { rarity, name, base, cls: map[base] || '', props, implicits, mods, corrupted, ilvl: +props['Item Level'] || null };
  }

  // XML білда → предмети в слотах активного набору
  function parsePobItems(xml, baseClasses) {
    const items = {};
    for (const m of xml.matchAll(/<Item\b([^>]*)>([\s\S]*?)<\/Item>/g)) {
      const id = /\bid="(\d+)"/.exec(m[1]);
      if (id) items[id[1]] = m[2];
    }
    const active = /<Items\b[^>]*\bactiveItemSet="(\d+)"/.exec(xml)?.[1];
    let scope = xml;
    if (active) {
      const set = new RegExp(`<ItemSet\\b[^>]*\\bid="${active}"[^>]*>([\\s\\S]*?)</ItemSet>`).exec(xml);
      if (set) scope = set[1];
    }
    const out = [];
    for (const m of scope.matchAll(/<Slot\b([^>]*)\/?>/g)) {
      const slot = unXml(/\bname="([^"]*)"/.exec(m[1])?.[1] || '');
      const itemId = /\bitemId="(\d+)"/.exec(m[1])?.[1];
      if (!SLOTS.includes(slot) || !itemId || itemId === '0' || !items[itemId] || out.some(x => x.slot === slot)) continue;
      const it = parseItemText(items[itemId], baseClasses);
      if (!it) continue;
      it.slot = slot;
      it.slotUa = SLOT_UA[slot] || slot;
      it.category = CLASS_CAT[it.cls] || SLOT_CAT[slot] || null;
      out.push(it);
    }
    out.sort((a, b) => SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot));
    const attr = (tag, name) => unXml(new RegExp(`<${tag}\\b[^>]*\\b${name}="([^"]*)"`).exec(xml)?.[1] || '');
    let asc = attr('Build', 'ascendClassName');
    if (asc === 'None') asc = '';
    return { className: attr('Build', 'className'), ascendancy: asc, level: +attr('Build', 'level') || null, items: out };
  }

  // Мод → стат трейду. Опори, життя, мана й атрибути — через «pseudo» (рахує й імпліцити, і руни).
  const PSEUDO = [
    [/^# to maximum Life$/, [['pseudo_total_life', 1]], 'Життя'],
    [/^# to maximum Mana$/, [['pseudo_total_mana', 1]], 'Мана'],
    [/^#% to (Fire|Cold|Lightning) Resistance$/, [['pseudo_total_elemental_resistance', 1]], 'Опір стихіям (сумарно)'],
    [/^#% to all Elemental Resistances$/, [['pseudo_total_elemental_resistance', 3]], 'Опір стихіям (сумарно)'],
    [/^#% to (Fire|Cold|Lightning) and (Fire|Cold|Lightning) Resistances$/, [['pseudo_total_elemental_resistance', 2]], 'Опір стихіям (сумарно)'],
    [/^#% to Chaos Resistance$/, [['pseudo_total_chaos_resistance', 1]], 'Опір хаосу'],
    [/^# to Strength$/, [['pseudo_total_strength', 1]], 'Сила'],
    [/^# to Dexterity$/, [['pseudo_total_dexterity', 1]], 'Спритність'],
    [/^# to Intelligence$/, [['pseudo_total_intelligence', 1]], 'Інтелект'],
    [/^# to all Attributes$/, [['pseudo_total_strength', 1], ['pseudo_total_dexterity', 1], ['pseudo_total_intelligence', 1]], 'Атрибути'],
    [/^# to (Strength|Dexterity|Intelligence) and (Strength|Dexterity|Intelligence)$/, null, null]
  ];
  const PSEUDO_UA = { pseudo_total_life: 'Життя', pseudo_total_mana: 'Мана', pseudo_total_elemental_resistance: 'Опір стихіям (сумарно)', pseudo_total_chaos_resistance: 'Опір хаосу', pseudo_total_strength: 'Сила', pseudo_total_dexterity: 'Спритність', pseudo_total_intelligence: 'Інтелект' };
  const ATTR = { Strength: 'pseudo_total_strength', Dexterity: 'pseudo_total_dexterity', Intelligence: 'pseudo_total_intelligence' };

  function modKey(text) {
    const nums = [];
    const key = text.replace(/[+-]?\d+(?:\.\d+)?/g, n => { nums.push(Math.abs(+n)); return '#'; }).replace(/\s+/g, ' ').trim();
    const value = nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : 1;
    return { key, value };
  }

  // Ваги статів під цей предмет: кожен мод поточного предмета дає ~100 балів,
  // тож предмет «як твій» набере ~100 × кількість модів, а кращі — більше.
  function itemWeights(item, tradeStats) {
    const ts = tradeStats || {};
    const local = /^(armour|weapon)\./.test(item.category || '') && !/quiver|focus/.test(item.category || '');
    const pseudo = new Map(), plain = new Map(), skipped = [];
    const all = [...item.implicits, ...item.mods];
    for (const m of all) {
      if (m.kind === 'rune' || m.kind === 'enchant') continue; // руни/зачарування міняються, у вагу не йдуть
      const { key, value } = modKey(m.text);
      const two = /^# to (Strength|Dexterity|Intelligence) and (Strength|Dexterity|Intelligence)$/.exec(key);
      if (two) { for (const a of [two[1], two[2]]) pseudo.set(ATTR[a], (pseudo.get(ATTR[a]) || 0) + value); continue; }
      const p = PSEUDO.find(([re, ids]) => ids && re.test(key));
      if (p) { for (const [id, mul] of p[1]) pseudo.set(id, (pseudo.get(id) || 0) + value * mul); continue; }
      let st = ts[key];
      if (st && !Array.isArray(st)) st = (local ? st.l : st.g) || st.g || st.l;
      if (!st) { skipped.push(m.text); continue; }
      const [num, kinds, neg] = st;
      const kind = m.kind === 'implicit' ? 'implicit' : 'explicit';
      if (!kinds.includes(kind[0])) { skipped.push(m.text); continue; }
      const id = `${kind}.${num}`;
      const v = (neg ? -1 : 1) * value;
      const prev = plain.get(id);
      plain.set(id, { id, label: m.text.replace(/[+-]?\d+(?:\.\d+)?/g, '#'), value: (prev ? prev.value : 0) + v });
    }
    const out = [];
    for (const [id, v] of pseudo) if (v > 0) out.push({ id: 'pseudo.' + id, label: PSEUDO_UA[id], value: Math.round(v * 10) / 10 });
    for (const p of plain.values()) if (p.value) out.push(p);
    for (const w of out) w.weight = Math.round(1000 / Math.abs(w.value)) / 10 * Math.sign(w.value);
    return { weights: out.slice(0, MAX_STATS), skipped, cut: Math.max(0, out.length - MAX_STATS) };
  }

  // Бюджет → Exalted за курсами poe.ninja зі знімка
  function toExalted(amount, currency, snapshot) {
    const p = n => (snapshot && snapshot.economy || []).find(e => e.name === n)?.priceDiv;
    const ex = p('Exalted Orb');
    const cur = (CURRENCIES.find(c => c.id === currency) || CURRENCIES[0]).name;
    if (cur === 'Exalted Orb' || !ex) return amount;
    const v = p(cur);
    return v ? amount * v / ex : amount;
  }

  // Запит для трейду. opts: { maxEx, status, sameBase, tradeStats }
  function itemQuery(item, opts) {
    const o = opts || {};
    const filters = { trade_filters: { filters: { price: { max: Math.max(1, Math.floor(o.maxEx || 0)) } } } };
    const unique = item.rarity === 'UNIQUE' || item.rarity === 'RELIC';
    // Унікалка: без ліміту ціни — сайт сортує від найдешевших, тож одразу видно, скільки вона коштує
    if (!o.maxEx || unique) delete filters.trade_filters;
    const query = { status: { option: o.status || 'available' }, stats: [{ type: 'and', filters: [] }], filters };
    if (item.rarity === 'UNIQUE' || item.rarity === 'RELIC') {
      query.name = item.name.replace(/^Foulborn\s+/, '');
      query.type = item.base;
      filters.type_filters = { filters: { rarity: { option: 'unique' } } };
      return { query: { query, sort: { price: 'asc' } }, weights: [], skipped: [], mode: 'unique' };
    }
    const w = itemWeights(item, o.tradeStats);
    filters.type_filters = { filters: { rarity: { option: 'nonunique' } } };
    if (item.category) filters.type_filters.filters.category = { option: item.category };
    // Зброя: шкода залежить від бази, тож шукаємо ту саму базу завжди; решта — за галочкою
    if ((o.sameBase || /^weapon\./.test(item.category || '')) && item.base) query.type = item.base;
    // Від'ємні стати («30% reduced Attribute Requirements») у пошук не беремо — це не те, за що платять
    const stats = w.weights.filter(x => x.value > 0);
    if (stats.length) {
      const mode = String(o.minPct == null ? '80' : o.minPct);
      const pct = parseInt(mode, 10) / 100;
      const minOf = v => { const m = v * pct; return m >= 10 ? Math.floor(m) : Number.isInteger(v) ? Math.max(1, Math.ceil(m)) : Math.round(m * 10) / 10; };
      for (const x of stats) x.min = minOf(x.value);
      const filters = stats.map(x => ({ id: x.id, value: { min: x.min } }));
      query.stats = /-1$/.test(mode) && stats.length > 1
        ? [{ type: 'count', value: { min: stats.length - 1 }, filters }]
        : [{ type: 'and', filters }];
      return { query: { query, sort: { price: 'asc' } }, ...w, weights: stats, mode: 'exact' };
    }
    return { query: { query, sort: { price: 'asc' } }, ...w, mode: 'plain' };
  }

  const leaguePath = league => encodeURIComponent(league || 'Standard');
  // Посилання як у самого сайту трейду і Path of Building: фільтри (лише query, без сортування)
  // стиснуті gzip і закодовані base64url прямо в адресі. Сайт сам їх розгортає й одразу шукає.
  const SITE = 'https://pathofexile2.com/trade/search/poe2';
  async function gzipB64(text) {
    let bytes;
    if (typeof CompressionStream === 'function') {
      const stream = new Blob([new TextEncoder().encode(text)]).stream().pipeThrough(new CompressionStream('gzip'));
      bytes = new Uint8Array(await new Response(stream).arrayBuffer());
    } else bytes = require('zlib').gzipSync(Buffer.from(text, 'utf8'));
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    const b64 = typeof btoa === 'function' ? btoa(bin) : Buffer.from(bin, 'binary').toString('base64');
    return b64.replace(/\+/g, '-').replace(/\//g, '_');
  }
  // body — { query, sort } з itemQuery; у посилання йде лише query
  async function searchUrl(league, body) {
    return `${SITE}/${leaguePath(league)}/${await gzipB64(JSON.stringify(body.query || body))}`;
  }
  const apiSearchUrl = league => `${TRADE}/api/trade2/search/poe2/${leaguePath(league)}`;
  const apiFetchUrl = (ids, queryId) => `${TRADE}/api/trade2/fetch/${ids.join(',')}?query=${queryId}&realm=poe2`;

  // Текст з розміткою трейду: «[Armour|Броня]» → «Броня», «[Life]» → «Life»
  const clean = s => String(s == null ? '' : s).replace(/\[([^\]|]*)\|([^\]]*)\]/g, '$2').replace(/\[([^\]]*)\]/g, '$1');

  // Відповідь /api/trade2/fetch → прості описи для показу
  function listingView(r) {
    const it = r.item || {}, l = r.listing || {};
    const prop = p => {
      const vals = (p.values || []).map(v => v[0]);
      let n = clean(p.name);
      if (p.displayMode === 3) { let k = 0; n = n.replace(/\{(\d+)\}/g, () => vals[k++] || ''); return n; }
      return vals.length ? `${n}: ${vals.join(', ')}` : n;
    };
    return {
      id: r.id,
      name: it.name || '', type: it.typeLine || it.baseType || '', rarity: it.rarity || (it.frameType === 3 ? 'Unique' : ''),
      ilvl: it.ilvl || null, corrupted: !!it.corrupted, icon: it.icon || '',
      props: (it.properties || []).map(prop),
      reqs: (it.requirements || []).map(prop),
      mods: [
        ...(it.enchantMods || []).map(t => ({ t: clean(t), k: 'enchant' })),
        ...(it.runeMods || []).map(t => ({ t: clean(t), k: 'rune' })),
        ...(it.implicitMods || []).map(t => ({ t: clean(t), k: 'implicit' })),
        ...(it.fracturedMods || []).map(t => ({ t: clean(t), k: 'fractured' })),
        ...(it.explicitMods || []).map(t => ({ t: clean(t), k: 'explicit' })),
        ...(it.desecratedMods || []).map(t => ({ t: clean(t), k: 'desecrated' })),
        ...(it.craftedMods || []).map(t => ({ t: clean(t), k: 'crafted' }))
      ],
      price: l.price ? { amount: l.price.amount, currency: l.price.currency } : null,
      seller: l.account ? (l.account.lastCharacterName || l.account.name || '') : '',
      whisper: l.whisper || '',
      indexed: l.indexed || ''
    };
  }

  return { TRADE, MIN_PCT, SLOTS, SLOT_UA, CURRENCIES, STATUS, CLASS_CAT, parseItemText, parsePobItems, itemWeights, itemQuery, toExalted, searchUrl, apiSearchUrl, apiFetchUrl, listingView, modKey };
});
