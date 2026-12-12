// Збір даних для фільтра: poe.ninja (ліги, курси, топ класів), poe2scout (унікалки й решта цін),
// maxroll.gg (гайди: які унікалки рекомендують під клас).
// Працює в Node (lib/collect.js дає fetch і кеш на диску) і в застосунку-артефакті
// (запити через curl на компʼютері гравця). Спосіб завантаження передається ззовні:
//   PoeCollector.create({ getJson(url), getText(url), cache: { get(key, maxAgeMs), set(key, text) } })
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PoeCollector = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const UA = 'p2-auto-creator-filter (filter generator)';
  const NINJA = 'https://poe.ninja/poe2/api';
  const SCOUT = 'https://api.poe2scout.com/poe2';
  const MAXROLL = 'https://maxroll.gg/poe2/build-guides';
  const POE2DB = 'https://poe2db.tw';
  const GUIDE_TTL_MS = 12 * 3600 * 1000;
  const noCache = { get: async () => null, set: async () => {} };

  function create({ getJson, getText, cache = noCache }) {
  // Типи exchange на poe.ninja, які ми беремо
  const NINJA_TYPES = [
    'Currency', 'Fragments', 'Runes', 'Essences', 'SoulCores', 'Idols', 'Expedition',
    'Ritual', 'Breach', 'Abyss', 'UncutGems', 'LineageSupportGems', 'Delirium', 'Verisium', 'Forgemarks'
  ];
  const UNIQUE_CATS = ['armour', 'weapon', 'accessory', 'jewel', 'flask', 'map', 'sanctum', 'relic'];

  async function pool(items, size, fn) {
    const out = new Array(items.length);
    let i = 0;
    const workers = Array.from({ length: size }, async () => {
      while (i < items.length) {
        const k = i++;
        out[k] = await fn(items[k], k);
      }
    });
    await Promise.all(workers);
    return out;
  }

  async function fetchLeagues() {
    const d = await getJson(`${NINJA}/data/index-state`);
    const map = l => ({ name: l.name, url: l.url, hardcore: !!l.hardcore, indexed: !!l.indexed });
    const current = (d.economyLeagues || []).filter(l => !l.isPrivate).map(map);
    const old = (d.oldEconomyLeagues || []).filter(l => !l.isPrivate).map(l => ({ ...map(l), old: true }));
    return [...current, ...old];
  }

  function latestLeague(leagues) {
    return leagues.find(l => !l.old && l.indexed && !l.hardcore)
      || leagues.find(l => !l.old && !l.hardcore && !/standard|early access/i.test(l.name))
      || leagues[0];
  }

  async function fetchClasses(leagueName) {
    const d = await getJson(`${NINJA}/data/build-index-state`);
    const lb = (d.leagueBuilds || []).find(l => l.leagueName === leagueName);
    if (!lb) return { total: 0, classes: [] };
    return {
      total: lb.total || 0,
      classes: (lb.statistics || []).map(s => ({ name: s.class, pct: s.percentage, trend: s.trend }))
    };
  }

  async function fetchEconomy(leagueName, log) {
    const rows = [];
    let divineInEx = null;
    for (const type of NINJA_TYPES) {
      try {
        const d = await getJson(`${NINJA}/economy/exchange/current/overview?league=${encodeURIComponent(leagueName)}&type=${type}`);
        const core = d.core || {};
        if (core.primary === 'divine' && core.rates?.exalted) divineInEx = core.rates.exalted;
        const toDiv = core.primary === 'divine' ? 1 : null;
        const meta = Object.fromEntries((d.items || []).map(i => [i.id, i]));
        let n = 0;
        for (const line of d.lines || []) {
          const it = meta[line.id];
          if (!it || toDiv == null) continue;
          rows.push({
            name: it.name,
            group: type,
            sub: it.category,
            priceDiv: line.primaryValue,
            volume: line.volumePrimaryValue ?? null,
            src: 'poe.ninja'
          });
          n++;
        }
        log(`poe.ninja ${type}: ${n}`);
      } catch (e) {
        log(`⚠ poe.ninja ${type}: ${e.message}`);
      }
    }
    return { rows, divineInEx };
  }

  async function fetchScout(leagueName, log) {
    try {
      const all = await getJson(`${SCOUT}/Leagues/${encodeURIComponent(leagueName)}/Items`);
      log(`poe2scout: ${all.length} предметів`);
      return all;
    } catch (e) {
      log(`⚠ poe2scout: ${e.message}`);
      return [];
    }
  }

  function escapeRe(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function htmlToText(h) {
    return h
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&#x27;|&#39;|&apos;/g, "'")
      .replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"')
      .replace(/\s+/g, ' ');
  }

  async function fetchGuides(uniqueNames, log) {
    let listHtml;
    try {
      listHtml = await getText(MAXROLL);
    } catch (e) {
      log(`⚠ maxroll: ${e.message}`);
      return [];
    }
    const slugs = [...new Set([...listHtml.matchAll(/href="\/poe2\/build-guides\/([a-z0-9-]+)"/g)].map(m => m[1]))];
    log(`maxroll: ${slugs.length} гайдів`);
    // довші назви першими, щоб «Heart of the Well» не плутався з коротшими
    const names = [...new Set(uniqueNames)].filter(n => n && n.length >= 5).sort((a, b) => b.length - a.length);
    const res = names.map(n => [n, new RegExp(`(^|[^A-Za-z'])${escapeRe(n)}($|[^A-Za-z'])`)]);

    return (await pool(slugs, 4, async slug => {
      const key = `maxroll/${slug}.html`;
      let html = await cache.get(key, GUIDE_TTL_MS).catch(() => null);
      if (!html) {
        try {
          html = await getText(`${MAXROLL}/${slug}`);
          await cache.set(key, html).catch(() => {});
        } catch (e) {
          log(`⚠ maxroll ${slug}: ${e.message}`);
          return null;
        }
      }
      const title = (html.match(/<title>([^<]*)<\/title>/i)?.[1] || slug).replace(/\s*[-|]\s*Maxroll.*$/i, '').trim();
      const text = htmlToText(html);
      const found = res.filter(([, re]) => re.test(text)).map(([n]) => n);
      // предмети, які автор гайда розмітив як «item» (бази, унікалки, геми) — з них беремо бази спорядження
      const items = [...new Set([...html.matchAll(/"text":"((?:[^"\\]|\\.)*)","embedType":"poe2-(?:base-)?item"/g)]
        .map(m => { try { return JSON.parse('"' + m[1] + '"'); } catch { return null; } }).filter(Boolean))];
      return { slug, title, uniques: found, items };
    })).filter(Boolean);
  }

  // poe2db.tw — дані прямо з файлів гри:
  //   /us/Unique_item — актуальна база кожної унікалки (у poe2scout частина баз застаріла);
  //   /cn/Unique_item — китайські назви, щоб розпізнавати предмети в китайських гайдах (bilibili, NGA, 17173…)
  function poe2dbLinks(html, lang) {
    const out = [];
    const re = new RegExp(`<a[^>]+href="/${lang}/([A-Za-z0-9_%'-]+)"[^>]*>([\\s\\S]*?)</a>`, 'g');
    for (const m of html.matchAll(re)) {
      const parts = m[2].split(/<[^>]+>/).map(x => x.replace(/&#0?39;|&apos;/g, "'").replace(/&amp;/g, '&').trim()).filter(Boolean);
      if (parts.length) out.push({ slug: decodeURIComponent(m[1]), parts });
    }
    return out;
  }

  async function fetchPoe2db(log) {
    const res = { bases: {}, cn: {} };
    try {
      const us = poe2dbLinks(await getText(POE2DB + '/us/Unique_item'), 'us');
      const bySlug = {};
      for (const { slug, parts } of us) {
        if (parts.length === 2 && !bySlug[slug]) { bySlug[slug] = parts[0]; res.bases[parts[0]] = parts[1]; }
      }
      log(`poe2db: ${Object.keys(res.bases).length} унікалок з актуальними базами`);
      try {
        const cn = poe2dbLinks(await getText(POE2DB + '/cn/Unique_item'), 'cn');
        for (const { slug, parts } of cn) {
          const c = parts[0].split(/\s+/)[0];
          if (/[\u4e00-\u9fff]/.test(c) && c.length >= 2 && bySlug[slug] && !res.cn[c]) res.cn[c] = bySlug[slug];
        }
        log(`poe2db (cn): ${Object.keys(res.cn).length} китайських назв`);
      } catch (e) { log(`⚠ poe2db (cn): ${e.message}`); }
    } catch (e) {
      log(`⚠ poe2db: ${e.message}`);
    }
    return res;
  }

  async function collect({ league, log = console.log } = {}) {
    const leagues = await fetchLeagues();
    const chosen = (league && leagues.find(l => l.name === league || l.url === league)) || latestLeague(leagues);
    if (!chosen) throw new Error('Не вдалося визначити лігу');
    log(`Ліга: ${chosen.name}`);

    const [{ rows, divineInEx }, scout, classInfo] = await Promise.all([
      fetchEconomy(chosen.name, log),
      fetchScout(chosen.name, log),
      fetchClasses(chosen.name).catch(e => { log(`⚠ класи: ${e.message}`); return { total: 0, classes: [] }; })
    ]);

    const divEx = divineInEx || null;
    const have = new Set(rows.map(r => r.name));
    const uniques = [];
    const extra = [];
    for (const it of scout) {
      const price = typeof it.CurrentPrice === 'number' && it.CurrentPrice > 0 ? it.CurrentPrice : null;
      const priceDiv = price != null && divEx ? price / divEx : null;
      if (UNIQUE_CATS.includes(it.CategoryApiId)) {
        if (it.Name && it.Type) uniques.push({ name: it.Name, base: it.Type, cat: it.CategoryApiId, priceDiv });
      } else if (!have.has(it.Text)) {
        extra.push({ name: it.Text, group: `scout:${it.CategoryApiId}`, sub: it.CategoryApiId, priceDiv, volume: null, src: 'poe2scout' });
      }
    }
    log(`Унікалок: ${uniques.length}, додатково з poe2scout: ${extra.length}`);

    const db = await fetchPoe2db(log);
    // бази з poe2db (гра) замість застарілих із poe2scout; унікалки, яких немає в poe2scout, — без ціни
    let fixed = 0;
    const haveU = new Set(uniques.map(u => u.name));
    const tradedBases = new Set();
    for (const u of uniques) {
      if (!db.bases[u.name]) continue;
      if (db.bases[u.name] !== u.base) { u.base = db.bases[u.name]; fixed++; }
      tradedBases.add(u.base); // унікалка є і в грі (poe2db), і на ринку (poe2scout) — база точно існує
    }
    for (const [name, base] of Object.entries(db.bases)) if (!haveU.has(name)) uniques.push({ name, base, cat: 'poe2db', priceDiv: null });
    if (fixed) log(`poe2db: виправлено баз унікалок: ${fixed}`);
    const guides = await fetchGuides(uniques.map(u => u.name), log);

    return {
      version: 1,
      generatedAt: new Date().toISOString(),
      league: chosen,
      leagues,
      divineInEx: divEx,
      economy: [...rows, ...extra],
      uniques,
      classes: classInfo.classes,
      buildsTotal: classInfo.total,
      guides,
      cnUniques: db.cn,
      gameBases: [...tradedBases].sort(),
      sources: {
        'poe.ninja': 'https://poe.ninja/poe2',
        poe2scout: 'https://poe2scout.com',
        maxroll: 'https://maxroll.gg/poe2/build-guides',
      poe2db: 'https://poe2db.tw/cn/Unique_item'
      }
    };
  }

  return { collect, fetchLeagues, latestLeague };
  }

  // Текст сторінки без розмітки (для гайдів за посиланням у застосунку)
  function pageText(h) {
    return String(h)
      .replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ').replace(/&#x27;|&#39;|&apos;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"')
      .replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
  }

  return { create, UA, pageText };
});
