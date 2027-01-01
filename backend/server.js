// Zevu AI backend — zero-dependency Node server (Render-ready).
// API keys are read ONLY from environment variables. Never put a real key
// in this file, in the app, in GitHub, or in chat. See backend/README.md.
const http = require('http');
const store = require('./store');
const connectors = require('./connectors');
const agent = require('./agent');
const payments = require('./payments');
const db = require('./db');
const tasks = require('./tasks');

const PORT = process.env.PORT || 3000;
// GEMINI_AI_KEY is accepted as an alias for GEMINI_API_KEY.
const geminiApiKey = () => process.env.GEMINI_API_KEY || process.env.GEMINI_AI_KEY;
const openaiApiKey = () => process.env.OPENAI_API_KEY || process.env.CHATGPT_API_KEY;
const modelStatus = () => ({ gemini: !!geminiApiKey(), claude: !!process.env.CLAUDE_API_KEY, chatgpt: !!openaiApiKey() });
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
    'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS',
  });
  res.end(JSON.stringify(obj));
}

// Retired model IDs 404 for new projects (live check 2027-01-01: chat and
// /v1/tasks both failed 'Gemini provider 404' with gemini-2.0/2.5/1.5-flash).
// Map stale GEMINI_MODEL env values to current replacements, same call for
// chat and tasks router.
const GEMINI_RETIRED = {
  'gemini-1.5-flash': 'gemini-3.5-flash-lite', 'gemini-2.0-flash': 'gemini-3.5-flash-lite',
  'gemini-2.5-flash': 'gemini-3.5-flash-lite', 'gemini-2.5-pro': 'gemini-3.8-flash',
};
function geminiModels(envModel = process.env.GEMINI_MODEL) {
  const wanted = GEMINI_RETIRED[String(envModel || '').trim()] || String(envModel || '').trim();
  return [...new Set([wanted, 'gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-flash-latest'].filter(Boolean))];
}
async function askGemini(message, history = []) {
  const key = geminiApiKey();
  let last = 'no model tried';
  for (const model of geminiModels()) {
    try {
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
          signal: AbortSignal.timeout(15000),
          body: JSON.stringify({ systemInstruction: { parts: [{ text: SYSTEM }] },
            contents: [...history.map(h => ({ role: h.role === 'user' ? 'user' : 'model', parts: [{ text: h.text }] })), { role: 'user', parts: [{ text: message }] }] }) },
      );
      if (r.ok) { const d = await r.json(); const text = d.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join(''); if (text) return text; last = model + ' empty reply'; continue; }
      last = model + ' HTTP ' + r.status;
      if (![404, 429, 500, 502, 503].includes(r.status)) break; // auth/bad-request won't heal on next model
    } catch (e) { last = model + ' ' + (e.name === 'TimeoutError' ? 'timeout 15s' : 'network error'); }
  }
  throw new Error('Gemini provider failed (' + last + ')');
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

async function askOpenAI(message, history = []) {
  const r = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + openaiApiKey() },
    body: JSON.stringify({ model: process.env.OPENAI_MODEL || 'gpt-4o-mini', messages: [
      { role: 'system', content: SYSTEM },
      ...history.map(h => ({ role: h.role === 'user' ? 'user' : 'assistant', content: h.text })),
      { role: 'user', content: message }] }),
  });
  if (!r.ok) throw new Error('ChatGPT provider ' + r.status);
  const d = await r.json();
  return d.choices?.[0]?.message?.content || 'No reply.';
}
async function chat(message, history = [], model = '') {
  const wanted = String(model || '').toLowerCase();
  if (wanted.includes('claude')) {
    if (!process.env.CLAUDE_API_KEY) throw new Error('Claude connect key needed: add CLAUDE_API_KEY in Render Environment (never paste keys in the app/chat).');
    return askClaude(message, history);
  }
  if (wanted.includes('chatgpt') || wanted.includes('openai')) {
    if (!openaiApiKey()) throw new Error('ChatGPT connect key needed: add OPENAI_API_KEY in Render Environment (never paste keys in the app/chat).');
    return askOpenAI(message, history);
  }
  if (geminiApiKey()) return askGemini(message, history);
  if (process.env.CLAUDE_API_KEY) return askClaude(message, history);
  if (openaiApiKey()) return askOpenAI(message, history);
  throw new Error('AI key not configured yet — add GEMINI_API_KEY (or alias GEMINI_AI_KEY) in Render > Environment');
}

const server = http.createServer(async (req, res) => {
  currentReq = req;
  const u = new URL(req.url, 'http://x');
  if (req.method === 'OPTIONS') return json(res, 204, {});
  if (u.pathname === '/health' || u.pathname === '/api/health') {
    const worker = await agent.workerHealth();
    return json(res, 200, {
      ok: true,
      app: 'zevu-backend',
      aiConfigured: !!(geminiApiKey() || process.env.CLAUDE_API_KEY || openaiApiKey()), models: modelStatus(),
      provider: geminiApiKey() ? 'gemini' : process.env.CLAUDE_API_KEY ? 'claude' : openaiApiKey() ? 'chatgpt' : null,
      time: new Date().toISOString(), connectors: connectors.list().map(c => ({ id: c.id, status: c.status })), paymentsConfigured: payments.configured(), browserWorkerConfigured: worker.configured && worker.reachable, browserWorker: worker, databaseConfigured: db.configured(), codeComplete: true,
    });
  }
  if ((u.pathname === '/chat' || u.pathname === '/api/chat') && req.method === 'POST') {
    let body = '';
    req.on('data', (c) => { body += c; if (body.length > 1e6) req.destroy(); });
    req.on('end', async () => {
      try {
        const parsed = JSON.parse(body || '{}'); const m = (parsed.message || '').trim(); const user = store.userFor((req.headers.authorization||'').replace('Bearer ','')); const history = user ? store.chatsFor(user.id).slice(-10) : (Array.isArray(parsed.history) ? parsed.history.slice(-10).map(h=>({role:h.role==='user'?'user':'model',text:String(h.text||'').slice(0,2000)})).filter(h=>h.text) : []); if (user) store.addChat(user.id, 'user', m);
        if (!m) return json(res, 400, { error: 'message required' });
        const reply = await chat(m, history, parsed.model); if (user) store.addChat(user.id, 'assistant', reply); json(res, 200, { reply, model: parsed.model || 'Zevu Spark' });
      } catch (e) {
        json(res, 502, { error: String(e.message || e) });
      }
    });
    return;
  }

  const authUser = () => store.userFor((req.headers.authorization || '').replace('Bearer ', ''));
  const readBody = cb => { let b=''; req.on('data',c=>{b+=c; if(b.length>1e6)req.destroy();}); req.on('end',()=>{try{cb(JSON.parse(b||'{}'))}catch{json(res,400,{error:'bad json'})}}); };
  // Srinivas task loop: tiers + router fallback telemetry + draft-first approval
  const taskAdapters = () => ({
    gemini: { configured: !!geminiApiKey(), model: geminiModels()[0], generate: g => askGemini(g, []) },
    claude: { configured: !!process.env.CLAUDE_API_KEY, model: process.env.CLAUDE_MODEL || 'claude-sonnet-4-5', generate: g => askClaude(g, []) },
    chatgpt: { configured: !!openaiApiKey(), model: process.env.OPENAI_MODEL || 'gpt-4o-mini', generate: g => askOpenAI(g, []) },
  });
  if (req.method === 'POST' && u.pathname === '/v1/tasks') return readBody(async b => {
    try { const user = authUser(); json(res, 200, await tasks.createTask({ ...b, user_id: b.user_id || user?.id || 'guest' }, taskAdapters())); }
    catch (e) { json(res, e.status || 503, { error: e.message, attempts: e.attempts }); } });
  const taskApprove = u.pathname.match(/^\/v1\/tasks\/([^/]+)\/approve$/);
  if (req.method === 'POST' && taskApprove) return readBody(async b => {
    try { json(res, 200, tasks.approveTask(taskApprove[1], b)); }
    catch (e) { json(res, e.status || 400, { error: e.message }); } });
  const taskGet = u.pathname.match(/^\/v1\/tasks\/([^/]+)$/);
  if (req.method === 'GET' && taskGet) {
    const t = tasks.getTask(taskGet[1]);
    return t ? json(res, 200, t) : json(res, 404, { error: 'Task not found' }); }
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
    if (a?.payload?.jobId) agent.decideJob(user.id, a.payload.jobId, decision);
    return a ? json(res, 200, { approval: a }) : json(res, 404, { error: 'approval not found or decided' }); }
  if (req.method === 'POST' && u.pathname === '/api/payments/order') return readBody(async b => {
    try { const user = authUser(); const order = await payments.createOrder(b.plan, user?.id);
      store.recordPayment({ userId: user?.id || 'guest', ...order }); json(res, 200, order); }
    catch(e){ json(res, 400, { error: e.message }); } });
  if (req.method === 'POST' && u.pathname === '/api/payments/verify') return readBody(async b => {
    const ok = payments.verifySignature(b.orderId, b.paymentId, b.signature);
    let user = null;
    if (ok) { const rec = store.updatePayment(b.orderId, { status: 'paid', paymentId: b.paymentId });
      const auth = authUser(); const months = payments.PLAN_DETAILS[rec?.plan || b.plan]?.months || 1;
      if (auth) user = store.setPlan(auth.id, 'plus', months); }
    json(res, ok ? 200 : 400, { verified: ok, user }); });
  if (req.method === 'POST' && u.pathname === '/api/image') return readBody(async b => {
    const prompt = encodeURIComponent(b.prompt || 'a cute pink AI mascot');
    json(res, 200, { imageUrl: `https://image.pollinations.ai/prompt/${prompt}?width=1024&height=1024&nologo=true` }); });

  const baseUrl = () => (process.env.PUBLIC_BASE_URL || `https://${req.headers.host || 'zevu-ai.onrender.com'}`).replace(/\/$/,'');
  if (req.method === 'GET' && u.pathname === '/api/me') {
    const user = authUser(); if (!user) return json(res, 401, { error: 'login required' });
    return json(res, 200, { user: store.publicUser(user), payments: store.paymentsFor(user.id) }); }
  if (req.method === 'DELETE' && u.pathname === '/api/me') {
    const user = authUser(); if (!user) return json(res, 401, { error: 'login required' });
    return json(res, 200, { deleted: store.deleteAccount(user.id) }); }
  if (req.method === 'POST' && u.pathname === '/api/auth/logout') {
    store.logout((req.headers.authorization || '').replace('Bearer ', ''));
    return json(res, 200, { ok: true }); }
  // Connectors OAuth: start -> provider consent -> callback (code exchange)
  const connStart = u.pathname.match(/^\/api\/connectors\/([a-z]+)\/start$/);
  if (req.method === 'GET' && connStart) {
    const user = authUser();
    const redirectUri = `${baseUrl()}${connectors.callbackPath(connStart[1])}`;
    const result = connectors.authLink(connStart[1], redirectUri, user?.id || 'guest');
    return json(res, result.status === 'ready' || result.status === 'configured_token_based' ? 200 : 501,
      { connector: connStart[1], redirectUri, ...result }); }
  const connCallback = u.pathname.match(/^\/api\/connectors\/([a-z]+)\/callback$/);
  if (req.method === 'GET' && connCallback) {
    const cid = connCallback[1];
    const state = connectors.verifyState(u.searchParams.get('state'), cid);
    if (!state) return json(res, 400, { error: 'invalid or expired OAuth state' });
    if (u.searchParams.get('error')) return json(res, 400, { error: 'provider denied: ' + u.searchParams.get('error') });
    const code = u.searchParams.get('code');
    if (!code) return json(res, 400, { error: 'code required' });
    connectors.exchangeCode(cid, code, `${baseUrl()}${connectors.callbackPath(cid)}`)
      .then(tokenData => {
        const account = store.saveConnectorAccount(state.u, cid, tokenData);
        json(res, 200, { ok: true, connector: cid, account,
          note: account.tokenStored ? 'Connected. Token stored encrypted.' : 'Authorized, but set TOKEN_ENCRYPTION_KEY to store the token.' });
      })
      .catch(e => json(res, 502, { error: String(e.message || e) }));
    return; }
  if (req.method === 'GET' && u.pathname === '/api/connectors/accounts') {
    const user = authUser(); if (!user) return json(res, 401, { error: 'login required' });
    return json(res, 200, { connectors: connectors.list(store.connectorAccountsFor(user.id)) }); }
  const connDelete = u.pathname.match(/^\/api\/connectors\/([a-z]+)$/);
  if (req.method === 'DELETE' && connDelete) {
    const user = authUser(); if (!user) return json(res, 401, { error: 'login required' });
    return json(res, 200, { disconnected: store.disconnectConnector(user.id, connDelete[1]) }); }
  // Browser-agent queue
  if (req.method === 'POST' && u.pathname === '/api/agent/jobs') return readBody(async b => {
    if (!String(b.task || '').trim()) return json(res, 400, { error: 'task required' });
    const user = authUser();
    const { job, approval } = agent.createJob(user?.id || 'guest', b.task);
    json(res, 200, { job, approval, proof: store.proofFor(job.id) }); });
  if (req.method === 'GET' && u.pathname === '/api/agent/jobs') {
    const user = authUser(); if (!user) return json(res, 401, { error: 'login required' });
    return json(res, 200, { jobs: store.jobsFor(user.id) }); }
  const jobRoute = u.pathname.match(/^\/api\/agent\/jobs\/([^/]+)(\/(approve|reject|run|proof))?$/);
  if (jobRoute) {
    const user = authUser(); const job = store.jobById(jobRoute[1]);
    if (!job || (user && job.userId !== user.id) || (!user && job.userId !== 'guest'))
      return json(res, 404, { error: 'job not found' });
    const action = jobRoute[3];
    if (req.method === 'GET' && !action) return json(res, 200, { job, proof: store.proofFor(job.id) });
    if (req.method === 'GET' && action === 'proof') return json(res, 200, { proof: store.proofFor(job.id) });
    if (req.method === 'POST' && (action === 'approve' || action === 'reject')) {
      const updated = agent.decideJob(job.userId, job.id, action);
      return json(res, 200, { job: updated, proof: store.proofFor(job.id) }); }
    if (req.method === 'POST' && action === 'run') {
      const updated = await agent.runJob(job.id);
      return json(res, 200, { job: updated, proof: store.proofFor(job.id) }); }
  }
  // Razorpay checkout config + webhook (raw body signature)
  if (req.method === 'GET' && u.pathname === '/api/payments/config') {
    try { return json(res, 200, payments.checkoutConfig(u.searchParams.get('plan') || 'monthly')); }
    catch (e) { return json(res, 400, { error: e.message }); } }
  if (req.method === 'POST' && u.pathname === '/api/payments/webhook') {
    let raw = ''; req.on('data', c => { raw += c; if (raw.length > 1e6) req.destroy(); });
    req.on('end', () => {
      if (!payments.verifyWebhook(raw, req.headers['x-razorpay-signature']))
        return json(res, 400, { error: 'invalid webhook signature' });
      try {
        const event = JSON.parse(raw || '{}');
        const entity = event.payload?.payment?.entity || {};
        if (entity.order_id) store.updatePayment(entity.order_id,
          { status: event.event === 'payment.captured' ? 'paid' : event.event, paymentId: entity.id });
        json(res, 200, { ok: true });
      } catch { json(res, 400, { error: 'bad webhook json' }); }
    });
    return; }
  json(res, 404, { error: 'not found', routes: ['GET /api/health','POST /api/chat','POST /api/auth/register','POST /api/auth/login','GET /api/memory','GET /api/connectors','POST /api/agent/plan','GET /api/approvals','POST /api/payments/order','POST /api/image','GET /api/connectors/:id/start','GET /api/connectors/:id/callback','POST /api/agent/jobs','GET /api/agent/jobs/:id/proof','GET /api/payments/config','POST /api/payments/webhook','GET /api/me','POST /v1/tasks','POST /v1/tasks/:id/approve'] });
});

if (require.main === module) server.listen(PORT, () => console.log('Zevu backend listening on ' + PORT));
server.geminiModels = geminiModels;
module.exports = server;
