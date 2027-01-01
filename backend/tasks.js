// Zevu task loop (Srinivas architecture): parser -> tiers -> model router
// with ordered fallback + telemetry -> draft-first approval gate.
// No fake Muse API: only real configured providers (Gemini/Claude/ChatGPT
// via env keys) plus an honestly-labelled local template draft fallback.
const crypto = require('crypto');

const TASKS = new Map();
const COMMITTED = new Set();

const CONNECTORS = {
  gmail: 'https://mail.google.com/', linkedin: 'https://www.linkedin.com/',
  whatsapp: 'https://web.whatsapp.com/', instagram: 'https://www.instagram.com/',
  drive: 'https://drive.google.com/', calendar: 'https://calendar.google.com/',
  github: 'https://github.com/',
};

function classify(goal) {
  const g = String(goal || '').toLowerCase();
  // Tier 3 commit: external write, always approval-gated
  if (/\b(send|reply|email|mail)\b/.test(g)) return { tier: 3, risk_level: 'tier_3_commit', connector: 'gmail' };
  if (/linkedin/.test(g) && /\b(post|message|reply|connect)\b/.test(g)) return { tier: 3, risk_level: 'tier_3_commit', connector: 'linkedin' };
  if (/whatsapp/.test(g)) return { tier: 3, risk_level: 'tier_3_commit', connector: 'whatsapp' };
  if (/instagram/.test(g) && /\b(post|upload|message)\b/.test(g)) return { tier: 3, risk_level: 'tier_3_commit', connector: 'instagram' };
  if (/\bapply\b/.test(g)) return { tier: 3, risk_level: 'tier_3_commit', connector: 'gmail' };
  if (/\b(post|publish|submit)\b/.test(g)) return { tier: 3, risk_level: 'tier_3_commit', connector: 'linkedin' };
  // Tier 2 draft
  if (/\b(draft|write a post|cover letter)\b/.test(g)) return { tier: 2, risk_level: 'tier_2_draft', connector: /linkedin/.test(g) ? 'linkedin' : 'gmail' };
  // Tier 1 read
  if (/\b(read|find|search|check|drive|calendar|jobs?)\b/.test(g)) return { tier: 1, risk_level: 'tier_1_read', connector: /drive/.test(g) ? 'drive' : /calendar/.test(g) ? 'calendar' : null };
  // Tier 0 local
  return { tier: 0, risk_level: 'tier_0_local', connector: null };
}

// Ordered route chain. Providers without env keys are attempted as
// "skipped:not_configured" in telemetry, never faked.
function routeChain(req) {
  const g = String(req.user_goal || '').toLowerCase();
  if (req.privacy_mode === 'local_private')
    return [{ provider: 'local', model: 'zevu-local-draft', reason: 'local_private_only' }];
  if (req.has_attachment || /\b(pdf|image|drive|summarize)\b/.test(g))
    return [
      { provider: 'gemini', reason: 'multimodal_long_context' },
      { provider: 'chatgpt', reason: 'fallback_general' },
      { provider: 'claude', reason: 'fallback_guardrails' },
      { provider: 'local', model: 'zevu-local-draft', reason: 'template_fallback' }];
  if (/\b(sql|java|python|code|bug|fix|refactor)\b/.test(g))
    return [
      { provider: 'claude', reason: 'coding_specialist' },
      { provider: 'gemini', reason: 'fallback_fast_live' },
      { provider: 'chatgpt', reason: 'fallback_general' },
      { provider: 'local', model: 'zevu-local-draft', reason: 'template_fallback' }];
  return [
    { provider: 'gemini', reason: 'agentic_default_live' },
    { provider: 'claude', reason: 'fallback_guardrails' },
    { provider: 'chatgpt', reason: 'fallback_general' },
    { provider: 'local', model: 'zevu-local-draft', reason: 'template_fallback' }];
}

function localDraft(goal) {
  return `Draft for: ${goal}\n\nHello, I am Kuruva Siva, an AI/ML Engineer and Data Scientist, and an immediate joiner. ` +
    `Portfolio: https://shiva9555.github.io/kuruva-siva/ · LinkedIn: https://www.linkedin.com/in/kuruva-siva/\n\n` +
    `(Local template draft — connect Gemini/Claude/ChatGPT keys for AI-written text. Review before sending.)`;
}

async function executeWithFallback(chain, goal, adapters, simulateFail = []) {
  const attempts = [];
  for (let i = 0; i < chain.length; i++) {
    const t = chain[i];
    const adapter = adapters[t.provider];
    const model = t.model || adapter?.model || t.provider;
    if (simulateFail.includes(t.provider)) {
      attempts.push({ provider: t.provider, model, status: 'failed', error: 'simulated failure' });
      continue;
    }
    if (t.provider === 'local') {
      attempts.push({ provider: 'local', model, status: 'ok' });
      return { provider: 'local', model, content: localDraft(goal), attempts, fallback_used: i > 0 };
    }
    if (!adapter || !adapter.configured) {
      attempts.push({ provider: t.provider, model, status: 'skipped', error: 'not_configured (env key pending)' });
      continue;
    }
    try {
      const content = await adapter.generate(goal);
      attempts.push({ provider: t.provider, model, status: 'ok' });
      return { provider: t.provider, model, content, attempts, fallback_used: i > 0 };
    } catch (e) {
      attempts.push({ provider: t.provider, model, status: 'failed', error: String(e.message || e).slice(0, 160) });
    }
  }
  const err = new Error('All routed providers failed');
  err.attempts = attempts;
  throw err;
}

const canonical = (o) => JSON.stringify(o, Object.keys(o).sort());
function confirmationHash(taskId, userId, connector, payload) {
  const body = JSON.stringify({ task_id: taskId, user_id: userId, connector, payload },
    (k, v) => (v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b))) : v));
  return 'sha256:' + crypto.createHash('sha256').update(body).digest('hex');
}

async function createTask(req, adapters) {
  const goal = String(req.user_goal || '').trim();
  if (!goal) { const e = new Error('user_goal required'); e.status = 400; throw e; }
  const userId = String(req.user_id || 'guest');
  const { tier, risk_level, connector } = classify(goal);
  const connected = Array.isArray(req.connected_apps) ? req.connected_apps : [];
  const needsConnector = tier >= 2 && connector && !connected.includes(connector);

  const res = await executeWithFallback(routeChain(req), goal, adapters, req.simulate_fail_providers || []);
  const task_id = 'tsk_' + crypto.randomUUID().replace(/-/g, '').slice(0, 12);
  const steps = [
    { step: 1, action: 'task.parse', mode: 'auto', status: 'done' },
    { step: 2, action: 'memory.lookup', mode: 'auto_read', status: 'done' },
    { step: 3, action: 'model.route', mode: 'auto', status: 'done' },
    { step: 4, action: connector ? `${connector}.draft` : 'local.generate', mode: tier >= 2 ? 'draft_only' : 'auto', status: 'done' },
    ...(tier === 3 ? [{ step: 5, action: `${connector}.commit`, mode: 'requires_approval', status: 'blocked' }] : []),
  ];
  const record = {
    task_id, user_id: userId, user_goal: goal, tier, risk_level,
    status: tier === 3 ? (needsConnector ? 'needs_connector' : 'awaiting_approval') : 'completed',
    provider_used: res.provider, model_used: res.model, fallback_used: res.fallback_used,
    attempts: res.attempts, steps, output_text: res.content,
    draft_preview: null, idempotency_key: null, commit_result: null,
    created_at: new Date().toISOString(),
  };
  if (tier >= 2 && connector) {
    const payload = connector === 'gmail'
      ? { to: req.to || '', subject: req.subject || `Re: ${goal.slice(0, 80)}`, body: res.content }
      : { body: res.content };
    record.draft_preview = {
      connector, payload,
      confirmation_hash: confirmationHash(task_id, userId, connector, payload),
      open_url: CONNECTORS[connector] || null,
    };
    if (needsConnector) record.output_text = `Connect ${connector} to send directly — draft is ready to copy below.\n\n${res.content}`;
  }
  TASKS.set(task_id, record);
  return record;
}

function approveTask(taskId, req) {
  const record = TASKS.get(taskId);
  if (!record) { const e = new Error('Task not found'); e.status = 404; throw e; }
  if (String(req.user_id || 'guest') !== record.user_id) { const e = new Error('Unauthorized task access'); e.status = 403; throw e; }
  // Idempotent replay: same approval again returns the committed record, never re-sends.
  if (record.status === 'completed' && record.idempotency_key &&
      req.confirmation_hash === record.idempotency_key && req.decision !== 'cancel')
    return { ...record, idempotent_replay: true };
  if (record.status === 'needs_connector') {
    const e = new Error(`Connect ${record.draft_preview?.connector} first — draft kept ready to copy`);
    e.status = 409; throw e;
  }
  if (record.status !== 'awaiting_approval' || !record.draft_preview) {
    const e = new Error(`Task is in '${record.status}' state`); e.status = 409; throw e;
  }
  if (req.decision === 'cancel') { record.status = 'cancelled'; return record; }
  const expected = confirmationHash(record.task_id, record.user_id,
    record.draft_preview.connector, record.draft_preview.payload);
  if (req.confirmation_hash !== expected) { const e = new Error('Invalid or stale confirmation_hash'); e.status = 400; throw e; }
  if (COMMITTED.has(expected)) return { ...record, idempotent_replay: true };
  COMMITTED.add(expected);
  record.status = 'completed';
  record.idempotency_key = expected;
  record.steps = record.steps.map(s => s.mode === 'requires_approval' ? { ...s, status: 'approved' } : s);
  // Honest commit: approval recorded; actual send happens on the official
  // site / connected connector — Zevu never fakes a submitted post/email.
  record.commit_result = {
    approved: true, submitted: false,
    connector: record.draft_preview.connector,
    open_url: record.draft_preview.open_url,
    note: 'Approved and recorded (idempotent). Open the official site to send/post the approved draft, or connect the connector for direct send.',
  };
  return record;
}

module.exports = { classify, routeChain, confirmationHash, createTask, approveTask, getTask: id => TASKS.get(id) || null, _tasks: TASKS };
