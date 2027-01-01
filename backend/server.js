// Zevu AI backend — zero-dependency Node server (Render-ready).
// API keys are read ONLY from environment variables. Never put a real key
// in this file, in the app, in GitHub, or in chat. See backend/README.md.
const http = require('http');
const store = require('./store');
const connectors = require('./connectors');
const agent = require('./agent');
const payments = require('./payments');

const PORT = process.env.PORT || 3000;
const SYSTEM = 'You are Zevu, a helpful AI assistant by KURUVA SIVA. Jaddo is your mascot. Reply simply and helpfully.';

const ALLOWED_ORIGINS = ['https://shiva9555.github.io'];
let currentReq = null;
function corsOrigin(req) {
  const o = ((req || currentReq) && (req || currentReq).headers.origin) || '';
  if (ALLOWED_ORIGINS.includes(o) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o)) return o;
  return ALLOWED_ORIGINS[0];
}
function json(res, code, obj, req) {
  res.writeHead(code, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': corsOrigin(req),
    'Vary': 'Origin',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  });
  res.end(JSON.stringify(obj));
}

async function askGemini(message, history = []) {
  const key = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
  const r = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM }] },
        contents: [...history.map(h => ({ role: h.role === 'user' ? 'user' : 'model', parts: [{ text: h.text }] })), { role: 'user', parts: [{ text: message }] }],
      }),
    },
  );
  if (!r.ok) throw new Error('Gemini provider ' + r.status);
  const d = await r.json();
  return d.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || 'No reply.';
}

async function askClaude(message, history = []) {
  const key = process.env.CLAUDE_API_KEY;
  const model = process.env.CLAUDE_MODEL || 'claude-sonnet-4-5';
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': key,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model,
      max_tokens: 1024,
      system: SYSTEM,
      messages: [...history.map(h => ({ role: h.role === 'user' ? 'user' : 'assistant', content: h.text })), { role: 'user', content: message }],
    }),
  });
  if (!r.ok) throw new Error('Claude provider ' + r.status);
  const d = await r.json();
  return d.content?.map((c) => c.text || '').join('') || 'No reply.';
}

async function chat(message, history = []) {
  if (process.env.GEMINI_API_KEY) return askGemini(message, history);
  if (process.env.CLAUDE_API_KEY) return askClaude(message, history);
  throw new Error('AI key not configured yet (aiConfigured: false) — add GEMINI_API_KEY in Render > Environment');
}

const server = http.createServer((req, res) => {
  currentReq = req;
  const u = new URL(req.url, 'http://x');
  if (req.method === 'OPTIONS') return json(res, 204, {});
  if (u.pathname === '/health' || u.pathname === '/api/health') {
    return json(res, 200, {
      ok: true,
      app: 'zevu-backend',
      aiConfigured: !!(process.env.GEMINI_API_KEY || process.env.CLAUDE_API_KEY),
      provider: process.env.GEMINI_API_KEY ? 'gemini' : process.env.CLAUDE_API_KEY ? 'claude' : null,
      time: new Date().toISOString(),
    });
  }
  if ((u.pathname === '/chat' || u.pathname === '/api/chat') && req.method === 'POST') {
    let body = '';
    req.on('data', (c) => { body += c; if (body.length > 1e6) req.destroy(); });
    req.on('end', async () => {
      try {
        const parsed = JSON.parse(body || '{}'); const m = (parsed.message || '').trim(); const user = store.userFor((req.headers.authorization||'').replace('Bearer ','')); const history = user ? store.chatsFor(user.id).slice(-10) : (Array.isArray(parsed.history) ? parsed.history.slice(-10).map(h=>({role:h.role==='user'?'user':'model',text:String(h.text||'').slice(0,2000)})).filter(h=>h.text) : []); if (user) store.addChat(user.id, 'user', m);
        if (!m) return json(res, 400, { error: 'message required' });
        const reply = await chat(m, history); if (user) store.addChat(user.id, 'assistant', reply); json(res, 200, { reply });
      } catch (e) {
        json(res, 502, { error: String(e.message || e) });
      }
    });
    return;
  }

  const authUser = () => store.userFor((req.headers.authorization || '').replace('Bearer ', ''));
  const readBody = cb => { let b=''; req.on('data',c=>{b+=c; if(b.length>1e6)req.destroy();}); req.on('end',()=>{try{cb(JSON.parse(b||'{}'))}catch{json(res,400,{error:'bad json'})}}); };
  if (u.pathname === '/api/connectors') return json(res, 200, { connectors: connectors.list() });
  if (u.pathname === '/api/plans') return json(res, 200, { plans: payments.PLANS, currency: 'INR' });
  if (req.method === 'POST' && u.pathname === '/api/auth/register') return readBody(async b => {
    try { json(res, 200, store.register(b.name||'User', (b.email||'').toLowerCase(), b.password||'')); }
    catch(e){ json(res, 400, { error: e.message }); } });
  if (req.method === 'POST' && u.pathname === '/api/auth/login') return readBody(async b => {
    try { json(res, 200, store.login((b.email||'').toLowerCase(), b.password||'')); }
    catch(e){ json(res, 401, { error: e.message }); } });
  if (req.method === 'GET' && u.pathname === '/api/memory') {
    const user = authUser(); if (!user) return json(res, 401, { error: 'login required' });
    return json(res, 200, { chats: store.chatsFor(user.id) }); }
  if (req.method === 'POST' && u.pathname === '/api/agent/plan') return readBody(async b => {
    const user = authUser(); const plan = agent.plan(b.task || '');
    const approval = plan.needsApproval ? store.createApproval(user?.id || 'guest', 'browser_agent', b.task || '', plan) : null;
    json(res, 200, { plan, approval }); });
  if (req.method === 'GET' && u.pathname === '/api/approvals') {
    const user = authUser(); if (!user) return json(res, 401, { error: 'login required' });
    return json(res, 200, { approvals: store.approvalsFor(user.id) }); }
  if (req.method === 'POST' && /^\/api\/approvals\/[^/]+\/(approve|reject)$/.test(u.pathname)) {
    const user = authUser(); if (!user) return json(res, 401, { error: 'login required' });
    const [, , , aid, decision] = u.pathname.split('/');
    const a = store.decideApproval(user.id, aid, decision === 'approve' ? 'approved' : 'rejected');
    return a ? json(res, 200, { approval: a }) : json(res, 404, { error: 'approval not found or decided' }); }
  if (req.method === 'POST' && u.pathname === '/api/payments/order') return readBody(async b => {
    try { const user = authUser(); const order = await payments.createOrder(b.plan, user?.id);
      store.recordPayment({ userId: user?.id || 'guest', ...order }); json(res, 200, order); }
    catch(e){ json(res, 400, { error: e.message }); } });
  if (req.method === 'POST' && u.pathname === '/api/payments/verify') return readBody(async b => {
    const ok = payments.verifySignature(b.orderId, b.paymentId, b.signature);
    json(res, ok ? 200 : 400, { verified: ok }); });
  if (req.method === 'POST' && u.pathname === '/api/image') return readBody(async b => {
    const prompt = encodeURIComponent(b.prompt || 'a cute pink AI mascot');
    json(res, 200, { imageUrl: `https://image.pollinations.ai/prompt/${prompt}?width=1024&height=1024&nologo=true` }); });
  json(res, 404, { error: 'not found', routes: ['GET /api/health','POST /api/chat','POST /api/auth/register','POST /api/auth/login','GET /api/memory','GET /api/connectors','POST /api/agent/plan','GET /api/approvals','POST /api/payments/order','POST /api/image'] });
});

if (require.main === module) server.listen(PORT, () => console.log('Zevu backend listening on ' + PORT));
module.exports = server;
