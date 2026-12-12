// Локальний інтерфейс: node server.js → http://localhost:3777
// Сторінка та сама, що й в артефакті, але тут кнопка «Зібрати дані» працює наживо.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const { collect, fetchLeagues } = require('./lib/collect');

const PORT = +process.env.PORT || 3777;
const ROOT = __dirname;
const WEB = path.join(ROOT, 'web');
const SNAPSHOT = path.join(ROOT, 'data', 'snapshot.json');
const OUTPUT = path.join(ROOT, 'output');

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.css': 'text/css' };

function send(res, code, body, type = 'application/json; charset=utf-8') {
  res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let d = '';
    req.on('data', c => { d += c; if (d.length > 20e6) reject(new Error('too big')); });
    req.on('end', () => resolve(d));
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  try {
    if (url.pathname === '/api/ping') return send(res, 200, { ok: true, local: true });

    if (url.pathname === '/api/leagues') return send(res, 200, await fetchLeagues());

    if (url.pathname === '/api/collect') {
      const league = url.searchParams.get('league') || undefined;
      const log = [];
      const snap = await collect({ league, log: m => { log.push(m); console.log(m); } });
      fs.mkdirSync(path.dirname(SNAPSHOT), { recursive: true });
      fs.writeFileSync(SNAPSHOT, JSON.stringify(snap));
      return send(res, 200, { snapshot: snap, log });
    }

    if (url.pathname === '/api/save' && req.method === 'POST') {
      const { filename, text } = JSON.parse(await readBody(req));
      const safe = String(filename || 'filter.filter').replace(/[^A-Za-z0-9._ '(),+-]/g, '_').replace(/^\.+/, '');
      fs.mkdirSync(OUTPUT, { recursive: true });
      const file = path.join(OUTPUT, safe);
      fs.writeFileSync(file, text);
      return send(res, 200, { saved: file });
    }

    // Статика: config з config/, snapshot з data/ (або вбудований у web/)
    let file;
    if (url.pathname === '/config.json') file = path.join(ROOT, 'config', 'config.json');
    else if (url.pathname === '/snapshot.json' && fs.existsSync(SNAPSHOT)) file = SNAPSHOT;
    else {
      const rel = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname).replace(/^\/+/, '');
      file = path.join(WEB, rel);
      if (!file.startsWith(WEB)) return send(res, 403, { error: 'forbidden' });
    }
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) return send(res, 404, { error: 'not found' });
    send(res, 200, fs.readFileSync(file), TYPES[path.extname(file)] || 'application/octet-stream');
  } catch (e) {
    console.error(e);
    send(res, 500, { error: e.message });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  const link = `http://localhost:${PORT}`;
  console.log(`\n✅ Генератор фільтра: ${link}\n   (Ctrl+C — зупинити)\n`);
  if (!process.env.NO_OPEN) {
    const cmd = process.platform === 'win32' ? `start "" ${link}` : process.platform === 'darwin' ? `open ${link}` : `xdg-open ${link}`;
    exec(cmd, () => {});
  }
});
