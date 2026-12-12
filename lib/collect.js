// Node-обгортка над web/collector.js: вбудований fetch (Node 18+) і кеш гайдів у data/cache.
const fs = require('fs');
const path = require('path');
const { create, UA } = require('../web/collector');

const CACHE_DIR = path.join(__dirname, '..', 'data', 'cache');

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

const cache = {
  async get(key, maxAgeMs) {
    const file = path.join(CACHE_DIR, key);
    try {
      if (Date.now() - fs.statSync(file).mtimeMs < maxAgeMs) return fs.readFileSync(file, 'utf8');
    } catch { /* немає кешу */ }
    return null;
  },
  async set(key, text) {
    const file = path.join(CACHE_DIR, key);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
  }
};

module.exports = create({ getJson, getText, cache });
