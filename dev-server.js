/* Local test server: serves public/ and runs the REAL api/progress.js against an in-memory fake Upstash. SYNC_KEY=test.
   Usage: node dev-server.js [port]   (default 3005) */
const http = require('http'), fs = require('fs'), path = require('path');
const PORT = +process.argv[2] || 3005, PUB = path.join(__dirname, 'public');
const mem = new Map();
process.env.SYNC_KEY = process.env.SYNC_KEY || 'test';
process.env.UPSTASH_REDIS_REST_URL = `http://127.0.0.1:${PORT}/__redis`;
process.env.UPSTASH_REDIS_REST_TOKEN = 'dev';
const api = require('./api/progress.js');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/__redis' && req.method === 'POST') { /* fake Upstash REST */
    let b = ''; req.on('data', c => b += c); req.on('end', () => {
      const [cmd, k, v] = JSON.parse(b); let result = null;
      if (cmd === 'GET') result = mem.has(k) ? mem.get(k) : null; else if (cmd === 'SET') { mem.set(k, v); result = 'OK'; }
      res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify({ result }));
    }); return;
  }
  if (u.pathname === '/api/progress') return api(req, res);
  let p = u.pathname === '/' ? '/index.html' : u.pathname;
  const f = path.join(PUB, path.normalize(p));
  if (!f.startsWith(PUB) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.statusCode = 404; return res.end('not found'); }
  res.setHeader('Content-Type', TYPES[path.extname(f)] || 'application/octet-stream');
  if (p === '/sw.js') res.setHeader('Cache-Control', 'no-cache');
  fs.createReadStream(f).pipe(res);
/* Serves on http://localhost:<PORT> (default 3005). Nothing is logged on start:
   the passphrase doubles as the bearer token, so this process never prints SYNC_KEY. */
}).listen(PORT);
