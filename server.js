// Zevu root server: static app + backend API (backend/server.js).
// Env only for keys: GEMINI_API_KEY (alias GEMINI_AI_KEY) / CLAUDE_API_KEY / RAZORPAY_* / OAuth ids.
const http = require('http'), fs = require('fs'), path = require('path');
const api = require('./backend/server');
const PORT = process.env.PORT || 3000, ROOT = __dirname;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.ico': 'image/x-icon', '.md': 'text/markdown' };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname.startsWith('/api/') || u.pathname === '/health' || u.pathname === '/chat')
    return api.emit('request', req, res);
  let file = path.join(ROOT, u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname));
  if (!file.startsWith(ROOT) || file.includes(path.sep + 'backend' + path.sep)) { res.writeHead(403); return res.end('forbidden'); }
  fs.readFile(file, (err, data) => {
    if (err) return fs.readFile(path.join(ROOT, 'index.html'), (e2, d2) => {
      if (e2) { res.writeHead(404); return res.end('not found'); }
      res.writeHead(200, { 'Content-Type': TYPES['.html'] }); res.end(d2);
    });
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
});
server.listen(PORT, () => console.log('Zevu listening on ' + PORT));
