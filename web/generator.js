// Генератор фільтра PoE2. Працює і в браузері (window.FilterGen), і в Node (require).
// Логіка тирів, стилів і suppression — з оригінального index.js / core/*.js,
// стилі та звуки беруться з config/config.json.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FilterGen = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const TIERS = ['T0', 'T1', 'T2', 'T3', 'T4', 'T5', 'T6'];
  const THRESHOLDS = [
    { name: 'T0', min: 100 }, { name: 'T1', min: 10 }, { name: 'T2', min: 1 },
    { name: 'T3', min: 0.5 }, { name: 'T4', min: 0.1 }, { name: 'T5', min: 0.01 }, { name: 'T6', min: 0 }
  ];
  const TIER_LABEL = {
    T0: 'T0 100+ div',
    T1: 'T1 10-100 div',
    T2: 'T2 1-10 div',
    T3: 'T3 0.5-1 div',
    T4: 'T4 0.1-0.5 div',
    T5: 'T5 0.01-0.1 div',
    T6: 'T6 <0.01 div'
  };

  // Звідки (тип poe.ninja / категорія poe2scout) → яка секція конфігу
  const GROUP_TO_CATEGORY = {
    Currency: 'General Currency', Fragments: 'Fragments', Runes: 'Socketables',
    Essences: 'Essences', SoulCores: 'Soul Cores', Idols: 'Idols',
    Expedition: 'Campaign & Exotics Currencies', Ritual: 'Omens', Breach: 'Catalyst',
    Abyss: 'Abyssal Bones', UncutGems: 'Uncut Gems', LineageSupportGems: 'Lineage Support Gems',
    Delirium: 'Gold Liquids', Verisium: 'Verisium', Forgemarks: 'Forgemarks', 'scout:forgemarks': 'Forgemarks',
    'scout:currency': 'General Currency', 'scout:fragments': 'Fragments', 'scout:runes': 'Socketables',
    'scout:essences': 'Essences', 'scout:ultimatum': 'Soul Cores',
    'scout:vaal': 'Soul Cores', 'scout:expedition': 'Campaign & Exotics Currencies',
    'scout:ritual': 'Omens', 'scout:vaultkeys': 'Reliquary Keys', 'scout:breach': 'Catalyst',
    'scout:abyss': 'Abyssal Bones', 'scout:lineagesupportgems': 'Lineage Support Gems',
    'scout:delirium': 'Gold Liquids', 'scout:uncutgems': 'Uncut Gems', 'scout:verisium': 'Verisium',
    'scout:idol': 'Idols', 'scout:incursion': 'Campaign & Exotics Currencies',
    'scout:forgemarks': 'Campaign & Exotics Currencies'
  };

  // Рівні строгості (як у NeverSink: 0 toosoft … 6 uberplus)
  //  junkEx        — валюта/руни/есенції… дешевші за стільки Exalted (за живими цінами) — сміття,
  //                  ховається на картах (AreaLevel ≥ 65); можна змінити в config.json → junk.maxExByLevel
  //  junkCampaign  — показувати сміття в кампанії (дрібним стилем suppression)
  //  rareIlvl      — мін. ItemLevel рідкісних речей класу на картах
  //  otherRares    — показувати рідкісні НЕ свого класу на картах
  //  magic/normal  — 'all' | 'class' | 'none' (на картах)
  //  campaignHide  — що ховати ще в кампанії: '' | 'normal' | 'normal+magic'
  //  uniqueHideFrom — з якого тиру ховати дешеві унікалки на картах
  const LEVELS = [
    { id: 0, key: '0-SOFT', rec: { char: '1-60', content: 'campaign, league start, SSF', ua: '1–60 · кампанія, старт ліги, SSF' }, name: 'Дуже мʼякий', hint: 'Показує все: уся валюта й усі речі. Для проходження кампанії, старту ліги та SSF.',
      junkEx: 0, junkCampaign: true, rareIlvl: 0, otherRares: true, magic: 'all', normal: 'all', campaignHide: '', uniqueHideFrom: null },
    { id: 1, key: '1-REGULAR', rec: { char: '1-70', content: 'campaign, waystones T1-T5', ua: '1–70 · кампанія, вейстоуни T1–T5' }, name: 'Звичайний', hint: 'Ховає на картах лише зовсім дешеве сміття і білі речі не свого класу.',
      junkEx: 0.1, junkCampaign: true, rareIlvl: 0, otherRares: true, magic: 'all', normal: 'class', campaignHide: '', uniqueHideFrom: null },
    { id: 2, key: '2-SEMI-STRICT', rec: { char: '1-85', content: 'campaign, waystones T1-T10', ua: '1–85 · кампанія, вейстоуни T1–T10 (рекомендований)' }, name: 'Напівстрогий', hint: 'Найпопулярніший. Ховає на картах дешеву валюту та сміттєві magic.',
      junkEx: 0.3, junkCampaign: true, rareIlvl: 0, otherRares: true, magic: 'class', normal: 'none', campaignHide: '', uniqueHideFrom: null },
    { id: 3, key: '3-STRICT', rec: { char: '70-90', content: 'waystones T6-T15', ua: '70–90 · вейстоуни T6–T15' }, name: 'Строгий', hint: 'Рідкісні — тільки свого класу та біжутерія. Magic не видно на картах.',
      junkEx: 0.7, junkCampaign: true, rareIlvl: 0, otherRares: false, magic: 'none', normal: 'none', campaignHide: '', uniqueHideFrom: null },
    { id: 4, key: '4-VERY-STRICT', rec: { char: '85+', content: 'waystones T13+, not for leveling', ua: '85+ · вейстоуни T13+, не для прокачки' }, name: 'Дуже строгий', hint: 'Рідкісні класу з ilvl 75+. У кампанії ховає білі речі не свого класу.',
      junkEx: 1.5, junkCampaign: true, rareIlvl: 75, otherRares: false, magic: 'none', normal: 'none', campaignHide: 'normal', uniqueHideFrom: null },
    { id: 5, key: '5-UBER-STRICT', rec: { char: '90+', content: 'waystones T15+, juiced maps', ua: '90+ · вейстоуни T15+, «соковиті» карти' }, name: 'Убер-строгий', hint: 'Сміття сховане й у кампанії. Рідкісні класу з ilvl 81+, дешеві унікалки T6 сховані.',
      junkEx: 4, junkCampaign: false, rareIlvl: 81, otherRares: false, magic: 'none', normal: 'none', campaignHide: 'normal+magic', uniqueHideFrom: 'T6' },
    { id: 6, key: '6-UBER-PLUS-STRICT', rec: { char: '95+', content: 'T16, pinnacle farming', ua: '95+ · T16, фарм пінаклів' }, name: 'Убер+', hint: 'Тільки цінне: рідкісні класу ilvl 82+, унікалки від T4.',
      junkEx: 10, junkCampaign: false, rareIlvl: 82, otherRares: false, magic: 'none', normal: 'none', campaignHide: 'normal+magic', uniqueHideFrom: 'T5' }
  ];

  // Класи й асцендансі PoE2 (poe2db.tw/us/Ascendancy_class)
  const ASCENDANCIES = {
    Ranger: ['Deadeye', 'Pathfinder'],
    Huntress: ['Amazon', 'Spirit Walker', 'Ritualist'],
    Shadow: ['Assassin', 'Infiltrator'],
    Monk: ['Martial Artist', 'Invoker', 'Acolyte of Chayula'],
    Witch: ['Infernalist', 'Blood Mage', 'Abyssal Lich', 'Lich'],
    Sorceress: ['Stormweaver', 'Chronomancer', 'Disciple of Varashta'],
    Warrior: ['Titan', 'Warbringer', 'Smith of Kitava'],
    Duelist: ['Master at Arms', 'Knight'],
    Mercenary: ['Tactician', 'Witchhunter', 'Gemling Legionnaire'],
    Druid: ['Oracle', 'Shaman'],
    Marauder: [],
    Templar: []
  };

  // Класи предметів у фільтрі — точно як у фільтрі NeverSink для PoE2 1.0
  const WEAPONS = [
    'Bows', 'Quivers', 'Crossbows', 'Spears', 'Bucklers', 'Quarterstaves', 'Wands', 'Staves',
    'Sceptres', 'Foci', 'Talismans', 'Daggers', 'One Hand Swords', 'Two Hand Swords',
    'One Hand Maces', 'Two Hand Maces', 'Targes', 'Crest Shields', 'Tower Shields', 'Traps'
  ];
  const ARMOUR_CLASSES = ['Body Armours', 'Helmets', 'Gloves', 'Boots'];
  const RELICS = ['Amphora Relic', 'Coffer Relic', 'Incense Relic', 'Seal Relic', 'Tapestry Relic', 'Urn Relic', 'Vase Relic'];
  const TABLETS = ['Abyss Tablet', 'Breach Tablet', 'Delirium Tablet', 'Expedition Tablet', 'Irradiated Tablet', 'Overseer Tablet', 'Ritual Tablet', 'Temple Tablet'];
  const TRIAL_KEYS = ['Djinn Barya', 'Inscribed Ultimatum', 'Test of Cunning Barya', 'Test of Strength Barya', 'Test of Time Barya', 'Test of Will Barya'];
  const JEWELLERY = ['Rings', 'Amulets', 'Belts'];
  // Профілі захисту броні: ar = Armour (Str), ev = Evasion (Dex), es = Energy Shield (Int)
  const DEFENCES = {
    ar: 'Броня (Str)', ev: 'Ухилення (Dex)', es: 'Енергощит (Int)',
    ar_ev: 'Броня+Ухил. (Str/Dex)', ar_es: 'Броня+ЕЩ (Str/Int)', ev_es: 'Ухил.+ЕЩ (Dex/Int)'
  };

  // Типова зброя/броня базового класу (можна змінити в інтерфейсі)
  const CLASS_GEAR = {
    Ranger: { w: ['Bows', 'Quivers'], d: ['ev'] },
    Huntress: { w: ['Spears', 'Bucklers'], d: ['ev', 'ar_ev'] },
    Shadow: { w: ['Daggers', 'Traps'], d: ['ev_es', 'ev'] },
    Monk: { w: ['Quarterstaves'], d: ['ev_es', 'ev'] },
    Witch: { w: ['Wands', 'Staves', 'Sceptres', 'Foci'], d: ['es'] },
    Sorceress: { w: ['Wands', 'Staves', 'Foci'], d: ['es'] },
    Warrior: { w: ['One Hand Maces', 'Two Hand Maces', 'Tower Shields'], d: ['ar'] },
    Duelist: { w: ['One Hand Swords', 'Two Hand Swords', 'Targes'], d: ['ar_ev', 'ar'] },
    Mercenary: { w: ['Crossbows'], d: ['ar_ev', 'ev'] },
    Druid: { w: ['Talismans', 'Staves'], d: ['ar_es', 'es'] },
    Marauder: { w: ['Two Hand Maces', 'Tower Shields'], d: ['ar'] },
    Templar: { w: ['Sceptres', 'One Hand Maces', 'Crest Shields'], d: ['ar_es'] }
  };

  const slugify = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  function baseClassOf(name) {
    if (ASCENDANCIES[name]) return name;
    for (const [base, ascs] of Object.entries(ASCENDANCIES)) if (ascs.includes(name)) return base;
    return null;
  }

  // До яких класів/асцендансі відноситься гайд maxroll (за slug)
  function guideTargets(slug) {
    let s = `-${slug}-`;
    const hits = [];
    const all = [];
    for (const [base, ascs] of Object.entries(ASCENDANCIES)) for (const a of ascs) all.push([a, base]);
    all.sort((x, y) => y[0].length - x[0].length);
    for (const [a] of all) {
      const k = `-${slugify(a)}-`;
      if (s.includes(k)) { hits.push(a); s = s.replace(k, '-'); }
    }
    for (const base of Object.keys(ASCENDANCIES)) if (s.includes(`-${slugify(base)}-`)) hits.push(base);
    return hits;
  }

  function guidesFor(snapshot, className) {
    const base = baseClassOf(className);
    const isBase = base === className;
    return (snapshot.guides || []).filter(g => {
      const t = guideTargets(g.slug);
      if (t.includes(className)) return true;
      if (isBase) return t.some(x => baseClassOf(x) === base);
      return t.includes(base); // гайди на прокачку базового класу
    });
  }

  // «Загальні» унікалки, які згадуються в ≥ 30% усіх гайдів (Mageblood, Headhunter…)
  function genericUniques(snapshot) {
    const guides = snapshot.guides || [];
    const n = guides.length || 1;
    const cnt = {};
    for (const g of guides) for (const u of new Set(g.uniques)) cnt[u] = (cnt[u] || 0) + 1;
    return new Set(Object.keys(cnt).filter(k => cnt[k] / n >= 0.3));
  }

  function uniqueIndex(snapshot) {
    const m = {};
    for (const u of snapshot.uniques || []) if (!m[u.name]) m[u.name] = u;
    return m;
  }

  // Топ-унікалки для класу: з гайдів maxroll, без «загальних»
  // Бази спорядження, які радять гайди maxroll для класів (baseClasses — web/base-classes.json).
  // Із гайдів на прокачку — окремо: вони підсвічуються лише в кампанії.
  function guideBasesFor(snapshot, classNames, baseClasses) {
    const map = baseClasses || {};
    const end = new Map(), lvl = new Map();
    for (const c of classNames || []) for (const g of guidesFor(snapshot, c)) {
      const target = /leveling/.test(g.slug) ? lvl : end;
      for (const n of g.items || []) if (map[n]) target.set(n, (target.get(n) || 0) + 1);
    }
    for (const n of end.keys()) lvl.delete(n);
    const list = m => [...m.entries()].map(([name, guides]) => ({ name, cls: map[name], guides })).sort((a, b) => a.cls.localeCompare(b.cls) || a.name.localeCompare(b.name));
    return { endgame: list(end), leveling: list(lvl) };
  }

  function buildUniquesFor(snapshot, classNames) {
    const generic = genericUniques(snapshot);
    const idx = uniqueIndex(snapshot);
    const score = {};
    const guidesUsed = new Set();
    for (const c of classNames) {
      for (const g of guidesFor(snapshot, c)) {
        guidesUsed.add(g.slug);
        for (const u of new Set(g.uniques)) {
          if (generic.has(u) || !idx[u]) continue;
          score[u] = (score[u] || 0) + 1;
        }
      }
    }
    const list = Object.entries(score)
      .map(([name, n]) => ({ name, guides: n, base: idx[name].base, priceDiv: idx[name].priceDiv }))
      .sort((a, b) => b.guides - a.guides || (b.priceDiv || 0) - (a.priceDiv || 0));
    return { list, guides: [...guidesUsed], generic: [...generic] };
  }

  function gearFor(classNames) {
    const w = new Set();
    const d = new Set();
    for (const c of classNames) {
      const g = CLASS_GEAR[baseClassOf(c)];
      if (!g) continue;
      g.w.forEach(x => w.add(x));
      g.d.forEach(x => d.add(x));
    }
    return { weapons: [...w], defences: [...d] };
  }

  // Розміри купок, для яких сміття ще показується (ціна купки ≥ порогу строгості)
  const STACKS = [2, 3, 5, 10, 20];
  function junkExFor(config, levelId) {
    const arr = config?.junk?.maxExByLevel;
    const v = Array.isArray(arr) ? arr[levelId] : undefined;
    return typeof v === 'number' ? v : (LEVELS[levelId] || LEVELS[2]).junkEx;
  }

  const tierOf = div => (THRESHOLDS.find(t => div >= t.min) || { name: 'T6' }).name;
  const tierIdx = t => TIERS.indexOf(t);
  const q = s => `"${String(s).replace(/"/g, '')}"`;
  const qList = arr => arr.map(q).join(' ');

  function styleOf(config, category, tier) {
    const cat = config.categories[category];
    if (!cat) return null;
    let tiers = cat.tiers;
    if (typeof tiers === 'string' && tiers.startsWith('@')) tiers = config.categories[tiers.slice(1)]?.tiers;
    return tiers?.[tier] || null;
  }

  function styleLines(st) {
    const out = [];
    if (!st) return out;
    if (st.fontSize) out.push(`    SetFontSize ${st.fontSize}`);
    if (st.textColor) out.push(`    SetTextColor ${st.textColor}`);
    if (st.borderColor) out.push(`    SetBorderColor ${st.borderColor}`);
    if (st.backgroundColor) out.push(`    SetBackgroundColor ${st.backgroundColor}`);
    if (st.alertSound) out.push(`    PlayAlertSound ${st.alertSound}`);
    if (st.effect) out.push(`    PlayEffect ${st.effect}`);
    if (st.minimapIcon) out.push(`    MinimapIcon ${st.minimapIcon}`);
    return out;
  }

  // «Uncut Skill Gem (Level 19)» → { base: 'Uncut Skill Gem', level: 19 } (у грі це GemLevel).
  // Інші «(Level N)», напр. Thaumaturgic Flux, — у грі це повна назва BaseType, не розбиваємо.
  function splitLevel(name) {
    const m = /^(Uncut .*) \(Level (\d+)\)$/.exec(name);
    return m ? { base: m[1], level: +m[2] } : { base: name, level: null };
  }

  function block(action, comment, conds, st) {
    const b = [];
    if (comment) b.push(`# ${comment}`);
    b.push(action);
    conds.forEach(c => b.push(`    ${c}`));
    if (action === 'Show') b.push(...styleLines(st));
    b.push('');
    return b.join('\n');
  }

  // Назва як у NeverSink: «NeverSink's filter 2 - 2-SEMI-STRICT (aura)» → «ZaXaR's filter 2 - 2-SEMI-STRICT (Shadow)»
  const FILTER_AUTHOR = "ZaXaR's filter 2";
  function filterName(level, classes) {
    const L = typeof level === 'object' ? level : (LEVELS[level] || LEVELS[2]);
    const who = (classes || []).length ? ` (${classes.join(', ')})` : '';
    return `${FILTER_AUTHOR} - ${L.key}${who}`;
  }

  function section(n, title) {
    return ['###############################################', `## ${n}. ${title}`, '###############################################'].join('\n');
  }

  // Профіль захисту → умови BaseArmour/BaseEvasion/BaseEnergyShield
  function defenceConds(key) {
    const parts = key.split('_');
    const c = [];
    c.push(parts.includes('ar') ? 'BaseArmour > 0' : 'BaseArmour 0');
    c.push(parts.includes('ev') ? 'BaseEvasion > 0' : 'BaseEvasion 0');
    c.push(parts.includes('es') ? 'BaseEnergyShield > 0' : 'BaseEnergyShield 0');
    return c;
  }

  /**
   * opts: { level: 0..6, mode: 'all'|'class', classes: [names], weapons: [...], defences: [...],
   *         buildUniques: [names], filterName, known: [назви BaseType, що існують у грі] }
   */
  function generate(snapshot, config, opts) {
    const L = LEVELS[opts.level] || LEVELS[2];
    const classMode = opts.mode === 'class' && (opts.classes || []).length > 0;
    const divEx = snapshot.divineInEx || 0;
    const overrides = config.overrides || {};
    // список назв BaseType, які точно є в грі (web/known-basetypes.json); без нього — без перевірки
    // лише назви, перевірені за фільтром NeverSink (web/known-basetypes.json); бази з poe2db, яких там
    // немає (snapshot.gameBases), не беремо: невідома грі назва BaseType зламала б увесь фільтр
    const known = opts.known ? new Set(opts.known) : null;
    const order = config.order || Object.keys(config.categories);
    const out = [];
    const stats = { sections: [], shown: 0, hidden: 0 };
    const warnings = [];
    const tiered = {};
    TIERS.forEach(t => { tiered[t] = {}; });

    const dt = new Date(snapshot.generatedAt || Date.now());
    out.push(
      `# ${opts.filterName || filterName(L)}`,
      `# Game: Path of Exile 2 ${config.gameVersion || ''}`.trimEnd(),
      `# League: ${snapshot.league?.name || '?'}`,
      `# Strictness: ${L.key}`,
      `# Recommended: character level ${L.rec.char}, ${L.rec.content}`,
      `# Mode: ${classMode ? 'class (' + opts.classes.join(', ') + ')' : 'all classes'}`,
      `# Date: ${dt.toISOString().slice(0, 16).replace('T', ' ')} UTC`,
      ''
    );
    const headerLen = out.length;

    // ---------- 1. Економіка: розкладаємо по секціях і тирах ----------
    const byCat = {};
    const seen = new Set();
    // extraItems — предмети, яких ще немає на poe.ninja/poe2scout (тир задає overrides)
    const extra = (config.extraItems || []).map(e => ({ name: e.name, cat: e.category, priceDiv: null, src: 'config' }));
    for (const it of [...(snapshot.economy || []), ...extra]) {
      const category = it.cat || GROUP_TO_CATEGORY[it.group];
      if (!category || !config.categories[category]) continue;
      if (seen.has(it.name)) continue;
      // poe2scout тримає й застарілі назви з минулих версій гри (напр. «Distilled …», «… Precursor Tablet»).
      // Без ціни й без ручного override такі не беремо: невідома грі назва BaseType може зламати фільтр.
      if (it.src === 'poe2scout' && it.priceDiv == null && !overrides[it.name]) continue;
      if (known && it.src !== 'poe.ninja' && !known.has(it.name) && !overrides[it.name]) continue;
      seen.add(it.name);
      let tier;
      if (overrides[it.name]) tier = overrides[it.name];
      else if (it.priceDiv == null) tier = config.unpricedTier || 'T5';
      else tier = tierOf(it.priceDiv);
      (byCat[category] = byCat[category] || []).push({ ...it, tier });
    }

    // ---------- Сміття (suppression) за поточними цінами ліги ----------
    // Є ціна → вирішує тільки ціна: дешевше за maxEx — сміття, дорожче — у звичайні тири
    //          (навіть якщо колись стояло у твоєму списку baseTypes).
    // Ціни немає → довіряємо старому списку з config.json.
    // Поріг (junkEx) залежить від строгості; never — ніколи не сміття (ключова валюта, сплінтери).
    const junkCfg = config.junk || {};
    const junk = [];
    const never = new Set(junkCfg.never || []);
    function junkFor(category, cat, items) {
      const list = new Set(cat.suppression?.baseTypes || []);
      const auto = true;
      const maxEx = junkEx;
      const rep = { category, maxEx, auto: [], fromList: [], rescued: [] };
      const res = [];
      const seenNames = new Set();
      for (const i of items) {
        seenNames.add(i.name);
        if (overrides[i.name] || never.has(i.name) || splitLevel(i.name).level != null) continue;
        // 0.995 ex і більше = мінімальна ціна біржі (1 ex), не сміття
        const ex = i.priceDiv != null && divEx ? +(i.priceDiv * divEx).toFixed(2) : null;
        if (ex == null) { if (list.has(i.name)) { res.push(i.name); rep.fromList.push(i.name); } continue; }
        if (ex < maxEx && (auto || list.has(i.name))) { res.push(i.name); (list.has(i.name) ? rep.fromList : rep.auto).push(i.name); }
        else if (list.has(i.name)) rep.rescued.push({ name: i.name, ex: +ex.toFixed(1) });
      }
      // зі старого списку, але даних по ньому немає зовсім — лишаємо сміттям (якщо назва відома грі)
      for (const nm of list) if (!seenNames.has(nm) && !never.has(nm) && (!known || known.has(nm))) { res.push(nm); rep.fromList.push(nm); }
      rep.rescued.sort((a, b) => b.ex - a.ex);
      junk.push(rep);
      return res.sort();
    }

    let n = 0;
    const junkEx = junkExFor(config, L.id);

    // Секція «Під білд» першою — щоб ці речі не перехопили інші блоки.
    // Джерела: гайди maxroll (у режимі під клас) і білди топ-гравців, вставлені кодом Path of Building.
    const buildUniques = classMode ? (opts.buildUniques || []) : [];
    const pob = opts.pobBuilds || [];
    const okBase = b => b && (!known || known.has(b));
    const idx = uniqueIndex(snapshot);
    const uBases = [...new Set([
      ...buildUniques.map(u => idx[u]?.base),
      ...pob.flatMap(b => b.uniques.map(u => u.base || idx[u.name]?.base))
    ].filter(okBase))].sort();
    const gBases = classMode ? (opts.guideBases || {}) : {};
    const gbn = a => (a || []).map(b => typeof b === 'string' ? b : b.name);
    const rBases = [...new Set([...pob.flatMap(b => b.rareBases), ...gbn(gBases.endgame)].filter(okBase))].sort();
    const lBases = gbn(gBases.leveling).filter(b => okBase(b) && !rBases.includes(b)).sort();
    if (uBases.length || rBases.length || lBases.length) {
      out.push(section(++n, 'Build items'));
      const gs = config.gear || {};
      if (uBases.length) out.push(block('Show', null, ['Rarity Unique', `BaseType == ${qList(uBases)}`], styleOf(config, 'Build Uniques', 'T1')));
      if (rBases.length) {
        out.push(block('Show', null, ['Rarity Rare', `BaseType == ${qList(rBases)}`], gs.buildBase || gs.rareClass));
        out.push(block('Show', null, ['Rarity Normal Magic', 'ItemLevel >= 80', `BaseType == ${qList(rBases)}`], gs.buildCraft || gs.normalClass));
      }
      if (lBases.length) out.push(block('Show', null, ['AreaLevel <= 64', 'Rarity Rare', `BaseType == ${qList(lBases)}`], gs.buildBase || gs.rareClass));
      const nu = new Set([...buildUniques, ...pob.flatMap(b => b.uniques.map(u => u.name))]).size;
      stats.sections.push({ name: 'Під білд', count: nu + rBases.length + lBases.length });
      stats.shown += nu + rBases.length + lBases.length;
    }

    for (const category of order) {
      if (['Uniques', 'Build Uniques'].includes(category)) continue;
      const items = byCat[category];
      if (!items?.length) continue;
      const cat = config.categories[category];
      const suppressed = junkEx > 0 ? junkFor(category, cat, items) : [];
      const blocks = [];
      let count = 0;

      for (const tier of TIERS) {
        const inTier = items.filter(i => i.tier === tier && !suppressed.includes(splitLevel(i.name).base));
        if (!inTier.length) continue;
        inTier.forEach(i => { (tiered[tier][category] = tiered[tier][category] || []).push(i.name); });
        const st = styleOf(config, category, tier);
        if (!st) continue;
        // предмети з рівнем (Uncut gems, Flux) — окремо, з ItemLevel
        const plain = inTier.filter(i => splitLevel(i.name).level == null).map(i => i.name).sort();
        const levelled = {};
        inTier.filter(i => splitLevel(i.name).level != null).forEach(i => {
          const { base, level } = splitLevel(i.name);
          levelled[base] = Math.min(levelled[base] ?? 999, level);
        });

        const groups = [];
        if (plain.length) groups.push({ conds: [`BaseType == ${qList(plain)}`], n: plain.length });
        for (const [base, lvl] of Object.entries(levelled)) {
          groups.push({ conds: [`BaseType == ${q(base)}`, `GemLevel >= ${lvl}`], n: 1 });
        }
        for (const g of groups) {
          blocks.push(block('Show', TIER_LABEL[tier], g.conds, st));
          count += g.n;
          stats.shown += g.n;
        }
      }

      // Сміття: купка, що разом варта порогу, лишається видимою (як стаки в NeverSink)
      if (suppressed.length) {
        const sup = cat.suppression || config.categories['General Currency'].suppression;
        const st = items.find(i => i.tier) ? styleOf(config, category, 'T6') || styleOf(config, category, 'T5') : null;
        const priceEx = Object.fromEntries(items.filter(i => i.priceDiv > 0).map(i => [i.name, i.priceDiv * divEx]));
        let prev = 1;
        for (const size of STACKS) {
          const names = suppressed.filter(nm => priceEx[nm] && Math.ceil(junkEx / priceEx[nm]) > prev && Math.ceil(junkEx / priceEx[nm]) <= size);
          if (names.length && st) blocks.push(block('Show', `Stack ${size}+`, [`StackSize >= ${size}`, `BaseType == ${qList(names)}`], st));
          prev = size;
        }
        if (L.junkCampaign) {
          const showSt = { fontSize: sup.show.fontSize, textColor: sup.show.textColor, borderColor: sup.show.borderColor, backgroundColor: sup.show.backgroundColor };
          blocks.push(block('Show', 'Junk campaign', ['AreaLevel <= 64', `BaseType == ${qList(suppressed)}`], showSt));
          blocks.push(block('Hide', 'Junk maps', ['AreaLevel >= 65', `BaseType == ${qList(suppressed)}`]));
        } else {
          blocks.push(block('Hide', 'Junk', [`BaseType == ${qList(suppressed)}`]));
        }
        stats.hidden += suppressed.length;
      }

      if (blocks.length) {
        out.push(section(++n, category));
        out.push(...blocks);
        stats.sections.push({ name: category, count });
      }
    }

    // ---------- 2. Унікалки за ціною (тир бази = найдорожча унікалка на ній) ----------
    const baseTier = {};
    for (const u of snapshot.uniques || []) {
      // унікалки без ціни ловить загальний блок «Rarity Unique» нижче (там же й застарілі бази)
      if (u.priceDiv == null && !overrides[u.name]) continue;
      if (known && !known.has(u.base)) continue;
      const t = overrides[u.name] || tierOf(u.priceDiv);
      if (!baseTier[u.base] || tierIdx(t) < tierIdx(baseTier[u.base])) baseTier[u.base] = t;
    }
    const uHide = L.uniqueHideFrom ? tierIdx(L.uniqueHideFrom) : 99;
    const ublocks = [];
    let ucount = 0;
    for (const tier of TIERS) {
      const bases = Object.keys(baseTier).filter(b => baseTier[b] === tier).sort();
      if (!bases.length) continue;
      const st = styleOf(config, 'Uniques', tier);
      const conds = ['Rarity Unique', `BaseType == ${qList(bases)}`];
      if (tierIdx(tier) >= uHide) {
        ublocks.push(block('Show', `${tier} campaign`, ['AreaLevel <= 64', ...conds], st));
        ublocks.push(block('Hide', `${tier} maps`, ['AreaLevel >= 65', ...conds]));
        stats.hidden += bases.length;
      } else {
        ublocks.push(block('Show', TIER_LABEL[tier], conds, st));
        stats.shown += bases.length;
      }
      ucount += bases.length;
    }
    // невідомі/нові унікалки — завжди показувати (в режимі NeverSink їх обробляє його фільтр)
    if (!opts.layerOnly) ublocks.push(block('Show', 'Other uniques', ['Rarity Unique'], styleOf(config, 'Uniques', 'T5')));
    out.push(section(++n, 'Uniques'));
    out.push(...ublocks);
    stats.sections.push({ name: 'Унікалки (бази)', count: ucount });

    const topLayer = out.slice(headerLen).join('\n');

    // ---------- 3. Вейстоуни, таблетки, самоцвіти ----------
    const g = config.gear || {};
    out.push(section(++n, 'Waystones, keys, tablets, relics, gold'));
    out.push(block('Show', null, ['Class == "Waystones"', 'WaystoneTier >= 15'], g.waystoneHigh));
    out.push(block('Show', null, ['Class == "Waystones"'], g.waystone));
    out.push(block('Show', null, ['Class == "Jewels"', 'Rarity Rare'], g.rareJewellery));
    out.push(block('Show', null, ['Class == "Pinnacle Keys"'], styleOf(config, 'Fragments', 'T2')));
    out.push(block('Show', null, [`BaseType == ${qList(TABLETS)}`], g.tablet));
    out.push(block('Show', null, ['Class == "Expedition Logbook"'], g.tablet));
    out.push(block('Show', null, [`BaseType == ${qList(RELICS)}`], g.relic));
    out.push(block('Show', null, [`BaseType == ${qList(TRIAL_KEYS)}`], g.tablet));
    out.push(block('Show', null, ['BaseType == "Gold"', 'StackSize >= 2000'], g.goldBig));
    if (L.id >= 4) out.push(block('Hide', null, ['AreaLevel >= 65', 'BaseType == "Gold"', 'StackSize < 200']));

    // ---------- 4. Спорядження ----------
    const weapons = classMode ? (opts.weapons || []) : WEAPONS;
    const defences = classMode ? (opts.defences || []) : Object.keys(DEFENCES);
    const ilvl = L.rareIlvl ? [`ItemLevel >= ${L.rareIlvl}`] : [];
    const gb = [];

    if (weapons.length) {
      gb.push(block('Show', null, ['Rarity Rare', `Class == ${qList(weapons)}`, ...ilvl], g.rareClass));
    }
    for (const d of defences) {
      gb.push(block('Show', null, ['Rarity Rare', `Class == ${qList(ARMOUR_CLASSES)}`, ...defenceConds(d), ...ilvl], g.rareClass));
    }
    gb.push(block('Show', null, ['Rarity Rare', `Class == ${qList(JEWELLERY)}`, ...ilvl], g.rareJewellery));

    // magic / normal свого класу
    const classItemConds = [];
    if (weapons.length) classItemConds.push([`Class == ${qList(weapons)}`]);
    for (const d of defences) classItemConds.push([`Class == ${qList(ARMOUR_CLASSES)}`, ...defenceConds(d)]);
    if (L.magic === 'class' || L.magic === 'all') {
      classItemConds.forEach(c => gb.push(block('Show', null, ['Rarity Magic', ...c], g.magicClass)));
    }
    if (L.normal === 'class' || L.normal === 'all') {
      classItemConds.forEach(c => gb.push(block('Show', null, ['Rarity Normal', ...c], g.normalClass)));
    }

    // Приховування — порядок важливий: спершу показали потрібне, далі ховаємо решту
    const gearClasses = [...WEAPONS, ...ARMOUR_CLASSES, ...JEWELLERY];
    if (L.rareIlvl) {
      gb.push(block('Show', 'campaign', ['AreaLevel <= 64', 'Rarity Rare', `Class == ${qList(gearClasses)}`], g.rareOther));
      gb.push(block('Hide', 'maps', ['AreaLevel >= 65', 'Rarity Rare', `Class == ${qList(gearClasses)}`]));
    }
    if (!L.otherRares) {
      gb.push(block('Show', 'campaign', ['AreaLevel <= 64', 'Rarity Rare', `Class == ${qList(gearClasses)}`], g.rareOther));
      gb.push(block('Hide', 'maps', ['AreaLevel >= 65', 'Rarity Rare', `Class == ${qList(gearClasses)}`]));
    } else {
      gb.push(block('Show', null, ['Rarity Rare', `Class == ${qList(gearClasses)}`], g.rareOther));
    }
    if (L.magic !== 'all') gb.push(block('Hide', null, ['AreaLevel >= 65', 'Rarity Magic', `Class == ${qList(gearClasses)}`]));
    if (L.normal !== 'all') gb.push(block('Hide', null, ['AreaLevel >= 65', 'Rarity Normal', `Class == ${qList(gearClasses)}`]));
    if (L.campaignHide.includes('normal')) gb.push(block('Hide', null, ['Rarity Normal', `Class == ${qList(gearClasses)}`]));
    if (L.campaignHide.includes('magic')) gb.push(block('Hide', null, ['Rarity Magic', `Class == ${qList(gearClasses)}`]));

    out.push(section(++n, 'Gear'));
    out.push(...gb);

    // ---------- Шар «під клас» для злиття з NeverSink: тільки приховування чужого ----------
    // Ставиться ПІСЛЯ його цінних баз / UnidentifiedItemTier / крафтових баз, тож ті не зникнуть.
    const mg = [];
    if (classMode) {
      const otherWeapons = WEAPONS.filter(w => !weapons.includes(w));
      const otherDef = Object.keys(DEFENCES).filter(d => !defences.includes(d));
      const rar = [];
      if (!L.otherRares) rar.push('Rare');
      if (L.magic !== 'all') rar.push('Magic');
      if (L.normal !== 'all') rar.push('Normal');
      if (rar.length) {
        if (otherWeapons.length) mg.push(block('Hide', null, ['AreaLevel >= 65', `Rarity ${rar.join(' ')}`, `Class == ${qList(otherWeapons)}`]));
        for (const d of otherDef) mg.push(block('Hide', null, ['AreaLevel >= 65', `Rarity ${rar.join(' ')}`, `Class == ${qList(ARMOUR_CLASSES)}`, ...defenceConds(d)]));
      }
      if (L.rareIlvl) mg.push(block('Hide', null, ['AreaLevel >= 65', 'Rarity Rare', `Class == ${qList([...weapons, ...ARMOUR_CLASSES])}`, `ItemLevel < ${L.rareIlvl}`]));
    }

    return {
      text: out.join('\n'), stats, warnings, tiered, level: L, junk,
      parts: { header: out.slice(0, headerLen).join('\n'), top: topLayer, classHide: mg.join('\n') }
    };
  }

  // ================= Path of Building: спорядження топ-гравців =================
  // Код PoB = base64url(zlib(XML)). Розпаковка — ззовні (браузер: DecompressionStream, Node: zlib).
  function pobCodeToBytes(code) {
    const b64 = String(code).trim().replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
    const bin = typeof atob === 'function' ? atob(b64) : Buffer.from(b64, 'base64').toString('binary');
    return Uint8Array.from(bin, c => c.charCodeAt(0));
  }
  const unXml = t => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&amp;/g, '&');

  // XML білда → клас, асцендансі, рівень, унікалки (назва + база), бази рідкісних речей
  function parsePobXml(xml, knownNames) {
    const known = knownNames ? new Set(knownNames) : null;
    const attr = (tag, name) => new RegExp(`<${tag}\\b[^>]*\\b${name}="([^"]*)"`).exec(xml)?.[1] || '';
    const build = { className: unXml(attr('Build', 'className')), ascendancy: unXml(attr('Build', 'ascendClassName')), level: +attr('Build', 'level') || null, uniques: [], rareBases: [] };
    if (build.ascendancy === 'None') build.ascendancy = '';
    const baseOf = line => {
      const l = line.replace(/^Superior\s+/, '').trim();
      if (!known || known.has(l)) return l;
      let best = null;
      for (const k of known) if (l.endsWith(' ' + k) && (!best || k.length > best.length)) best = k;
      return best;
    };
    for (const m of xml.matchAll(/<Item\b[^>]*>([\s\S]*?)<\/Item>/g)) {
      const lines = unXml(m[1]).split(/\r?\n/).map(l => l.trim()).filter(Boolean);
      const r = lines.findIndex(l => /^Rarity:/i.test(l));
      if (r < 0) continue;
      const rarity = lines[r].split(':')[1].trim().toUpperCase();
      if (rarity === 'UNIQUE' && lines[r + 2]) {
        const base = baseOf(lines[r + 2]);
        if (base) build.uniques.push({ name: lines[r + 1], base });
      } else if (rarity === 'RARE' && lines[r + 2]) {
        const base = baseOf(lines[r + 2]);
        if (base) build.rareBases.push(base);
      }
    }
    build.uniques = build.uniques.filter((u, i, a) => a.findIndex(x => x.name === u.name) === i);
    build.rareBases = [...new Set(build.rareBases)];
    if (!build.className && !build.uniques.length && !build.rareBases.length) throw new Error('У коді немає білда Path of Building');
    return build;
  }

  // Текст гайда (англійський або китайський) → унікалки й асцендансі, які в ньому згадуються
  const norm = s => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
  function textToBuild(text, snapshot) {
    const t = String(text);
    const byNorm = {};
    for (const u of snapshot.uniques || []) if (!byNorm[norm(u.name)]) byNorm[norm(u.name)] = u;
    const found = new Map();
    const names = [...new Set((snapshot.uniques || []).map(u => u.name))].filter(n => n.length >= 5).sort((a, b) => b.length - a.length);
    for (const n of names) {
      const re = new RegExp(`(^|[^A-Za-z'])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^A-Za-z'])`);
      if (re.test(t)) found.set(n, byNorm[norm(n)]);
    }
    const cn = snapshot.cnUniques || {};
    if (/[\u4e00-\u9fff]/.test(t)) {
      for (const [c, en] of Object.entries(cn).sort((a, b) => b[0].length - a[0].length)) {
        if (!t.includes(c)) continue;
        const u = byNorm[norm(en)];
        if (u) found.set(u.name, u);
      }
    }
    const ascs = Object.entries(ASCENDANCIES).flatMap(([base, list]) => list.map(a => [a, base])).filter(([a]) => t.includes(a));
    const build = { source: 'text', className: ascs.length === 1 ? ascs[0][1] : '', ascendancy: ascs.length === 1 ? ascs[0][0] : '', level: null,
      uniques: [...found.values()].map(u => ({ name: u.name, base: u.base })), rareBases: [] };
    if (!build.uniques.length) throw new Error('У тексті не знайдено жодної унікалки');
    return build;
  }

  // Чи підходить білд під вибрані класи (асцендансі, базовий клас або асцендансі базового класу)
  function pobMatches(build, classes) {
    if (!classes?.length) return true;
    if (build.forClasses?.length && !build.ascendancy && !build.className) return build.forClasses.some(c => classes.includes(c));
    return classes.some(c => ASCENDANCIES[c]
      ? c === build.className
      : c === build.ascendancy || (!build.ascendancy && baseClassOf(c) === build.className));
  }

  // ================= Злиття з фільтром NeverSink =================
  // Фільтр NeverSink — основа (спорядження, цінні бази, UnidentifiedItemTier, прокачка).
  // Наш шар (живі ціни, твої кольори/звуки, унікалки під білд) іде першим — у PoE спрацьовує
  // перший блок, що підійшов. Правила «під клас» — перед його [[1200]] Hide Layer.
  function neverSinkInfo(text) {
    const t = String(text || '');
    const type = /^# TYPE:\s*(.+)$/m.exec(t)?.[1].trim() || null;
    const lvl = type ? +(/^(\d)/.exec(type)?.[1] ?? NaN) : NaN;
    return {
      isNeverSink: /NeverSink/i.test(t.slice(0, 3000)) && /# \[\[\d{4}\]\]/.test(t),
      type, version: /^# VERSION:\s*(.+)$/m.exec(t)?.[1].trim() || null,
      style: /^# STYLE:\s*(.+)$/m.exec(t)?.[1].trim() || null,
      level: Number.isFinite(lvl) ? lvl : null
    };
  }

  // Усі назви BaseType з фільтра — щоб розширити список відомих грі назв
  function namesFromFilter(text) {
    const names = new Set();
    for (const line of String(text || '').split(/\r?\n/)) {
      const t = line.replace(/^#/, '').trim();
      if (/^BaseType\b/.test(t)) for (const m of t.matchAll(/"([^"]+)"/g)) names.add(m[1]);
    }
    return [...names];
  }

  // Перефарбування блоків NeverSink у твою палітру за config.neverSinkStyles
  const STYLE_KEYS = /^(SetFontSize|SetTextColor|SetBorderColor|SetBackgroundColor|PlayAlertSound|PlayAlertSoundPositional|PlayEffect|MinimapIcon)\b/;
  function resolveStyle(config, ref) {
    if (!ref || typeof ref !== 'string') return null;
    const [a, b] = ref.split(':');
    if (a === 'gear') return config.gear?.[b] || null;
    return styleOf(config, a, b);
  }

  function restyleNeverSink(lines, config) {
    const map = config.neverSinkStyles || {};
    const out = [];
    const stat = { restyled: 0, kept: {}, byStyle: {} };
    let i = 0;
    while (i < lines.length) {
      const head = lines[i];
      if (!/^Show\b/.test(head)) { out.push(head); i++; continue; }
      let j = i + 1;
      while (j < lines.length && lines[j].trim() !== '' && !/^#?(Show|Hide)\b/.test(lines[j]) && !/^#={20,}/.test(lines[j])) j++;
      const body = lines.slice(i + 1, j);
      const styleName = /!(\S+)/.exec(head)?.[1] || null;
      const st = styleName && !body.some(l => /^\s*Continue\b/.test(l)) ? resolveStyle(config, map[styleName]) : null;
      if (st) {
        const conds = body.filter(l => !STYLE_KEYS.test(l.trim()));
        out.push(head, ...conds, ...styleLines(st).map(l => '\t' + l.trim()));
        stat.restyled++;
        stat.byStyle[styleName] = (stat.byStyle[styleName] || 0) + 1;
      } else {
        out.push(head, ...body);
        const k = styleName || '(без мітки)';
        stat.kept[k] = (stat.kept[k] || 0) + 1;
      }
      i = j;
    }
    return { lines: out, stat };
  }

  function mergeWithNeverSink(nsText, snapshot, config, opts) {
    const info = neverSinkInfo(nsText);
    let lines = String(nsText).replace(/^\uFEFF/, '').split(/\r?\n/);
    let restyle = null;
    if (opts.restyle !== false) { restyle = restyleNeverSink(lines, config); lines = restyle.lines; }
    const bar = l => /^#={20,}/.test(l);
    const heads = [];
    for (let i = 1; i < lines.length - 1; i++) {
      const m = /^# \[\[(\d{4})\]\]/.exec(lines[i]);
      if (m && bar(lines[i - 1]) && bar(lines[i + 1])) heads.push({ id: m[1], at: i - 1 });
    }
    if (!heads.length) throw new Error('Це не схоже на фільтр NeverSink: не знайдено розділів [[0100]]…');

    const r = generate(snapshot, config, { ...opts, layerOnly: true });
    const B = '#' + '='.repeat(111);
    const topLayer = [B, '# [[0050]] ZaXaR economy', B, '', r.parts.top, ''].join('\n');
    const classLayer = r.parts.classHide
      ? [B, '# [[1150]] ZaXaR class hide', B, '', r.parts.classHide, ''].join('\n')
      : '';
    const gearHead = heads.find(h => h.id === '1200') || heads.find(h => h.id === '1400');

    const inserts = [{ at: heads[0].at, text: topLayer }];
    if (classLayer) inserts.push({ at: gearHead ? gearHead.at : heads[0].at, text: classLayer });
    inserts.sort((a, b) => b.at - a.at);
    for (const ins of inserts) lines.splice(ins.at, 0, ins.text);

    // шапку NeverSink (посилання, інсталяція, зміст) замінюємо нашою короткою
    lines = lines.slice(heads[0].at);
    const header = r.parts.header;
    return { ...r, text: header + '\n' + lines.join('\n'), neverSink: info, classLayerAt: gearHead?.id || null, restyle: restyle?.stat || null };
  }

  // Порівняння з попередньою версією (з core/compareVersions.js)
  function compareVersions(tiered, lastData) {
    const changes = [];
    const where = {};
    for (const t of Object.keys(lastData || {})) for (const c of Object.keys(lastData[t] || {})) for (const b of lastData[t][c] || []) where[b] = t;
    const now = new Set();
    for (const t of Object.keys(tiered)) for (const c of Object.keys(tiered[t])) for (const b of tiered[t][c]) {
      now.add(b);
      if (!(b in where)) changes.push(`+ ${b} додано в ${t}`);
      else if (where[b] !== t) changes.push(`~ ${b}: ${where[b]} → ${t}`);
    }
    for (const b of Object.keys(where)) if (!now.has(b)) changes.push(`– ${b} прибрано`);
    return changes;
  }

  return {
    TIERS, THRESHOLDS, TIER_LABEL, LEVELS, ASCENDANCIES, WEAPONS, ARMOUR_CLASSES, JEWELLERY, DEFENCES, CLASS_GEAR,
    baseClassOf, guideTargets, guidesFor, buildUniquesFor, guideBasesFor, genericUniques, gearFor, tierOf, styleOf,
    generate, junkExFor, pobCodeToBytes, parsePobXml, pobMatches, textToBuild, compareVersions, mergeWithNeverSink, neverSinkInfo, namesFromFilter, filterName, FILTER_AUTHOR
  };
});
