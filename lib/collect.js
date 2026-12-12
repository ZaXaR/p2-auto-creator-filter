// Збирає всі дані для фільтра в один snapshot (Node 18+, вбудований fetch).
// Джерела:
//   poe.ninja      — список ліг, курси валют (exchange), топ класів ліги
//   poe2scout      — ціни унікальних предметів + те, чого немає на poe.ninja
//   maxroll.gg     — гайди білдів: які унікалки рекомендують під клас
const fs = require('fs');
const path = require('path');

const UA = 'p2-auto-creator-filter (local filter generator)';
const NINJA = 'https://poe.ninja/poe2/api';
const SCOUT = 'https://api.poe2scout.com/poe2';
const MAXROLL = 'https://maxroll.gg/poe2/build-guides';

// Типи exchange на poe.ninja, які ми беремо
const NINJA_TYPES = [
  'Currency', 'Fragments', 'Runes', 'Essences', 'SoulCores', 'Idols', 'Expedition',
  'Ritual', 'Breach', 'Abyss', 'UncutGems', 'LineageSupportGems', 'Delirium', 'Verisium', 'Forgemarks'
];
const UNIQUE_CATS = ['armour', 'weapon', 'accessory', 'jewel', 'flask', 'map', 'sanctum', 'relic'];

const CACHE_DIR = path.join(__dirname, '..', 'data', 'cache');
const GUIDE_TTL_MS = 12 * 3600 * 1000;

async function getJson(url) {
  const res = await fetch(url, { headers: { 'user-agent': UA, accept: 'application/json' } });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
  return res.json();
}

async function getText(url) {
  const res = await fetch(url, { headers: { 'user-agent': UA } });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
  return res.text();
}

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

function readCache(file) {
  try {
    const st = fs.statSync(file);
    if (Date.now() - st.mtimeMs < GUIDE_TTL_MS) return fs.readFileSync(file, 'utf8');
  } catch { /* немає кешу */ }
  return null;
}

function writeCache(file, text) {
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
  } catch { /* кеш не обовʼязковий */ }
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
    const file = path.join(CACHE_DIR, 'maxroll', `${slug}.html`);
    let html = readCache(file);
    if (!html) {
      try {
        html = await getText(`${MAXROLL}/${slug}`);
        writeCache(file, html);
      } catch (e) {
        log(`⚠ maxroll ${slug}: ${e.message}`);
        return null;
      }
    }
    const title = (html.match(/<title>([^<]*)<\/title>/i)?.[1] || slug).replace(/\s*[-|]\s*Maxroll.*$/i, '').trim();
    const text = htmlToText(html);
    const found = res.filter(([, re]) => re.test(text)).map(([n]) => n);
    return { slug, title, uniques: found };
  })).filter(Boolean);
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
    sources: {
      'poe.ninja': 'https://poe.ninja/poe2',
      poe2scout: 'https://poe2scout.com',
      maxroll: 'https://maxroll.gg/poe2/build-guides'
    }
  };
}

module.exports = { collect, fetchLeagues, latestLeague };
