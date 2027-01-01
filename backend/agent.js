// Browser-agent worker queue with approval gate + proof log.
// Flow: plan -> job queued -> (risky) awaiting_approval -> user approves ->
// run: approved jobs are POSTed to the live browser worker (default URL
// below; BROWSER_WORKER_URL overrides, 'off' disables). It NEVER fakes a
// post/apply/send as done.
const store = require('./store');
const RISKY = ['post', 'apply', 'send', 'upload', 'delete', 'pay', 'submit', 'message', 'reply', 'connect'];
const SITES = [['linkedin', 'LinkedIn'], ['instagram', 'Instagram'], ['whatsapp', 'WhatsApp'],
  ['gmail', 'Gmail'], ['mail', 'Gmail'], ['drive', 'Google Drive'], ['calendar', 'Google Calendar'],
  ['github', 'GitHub'], ['job', 'Job site'], ['naukri', 'Naukri'], ['indeed', 'Indeed']];
const DEFAULT_WORKER_URL = 'https://zevu-browser-worker.onrender.com';
const SITE_URLS = { LinkedIn:'https://www.linkedin.com/feed/', Instagram:'https://www.instagram.com/',
  WhatsApp:'https://web.whatsapp.com/', Gmail:'https://mail.google.com/', 'Google Drive':'https://drive.google.com/',
  'Google Calendar':'https://calendar.google.com/', GitHub:'https://github.com/', Naukri:'https://www.naukri.com/',
  Indeed:'https://www.indeed.com/', 'Job site':'https://www.linkedin.com/jobs/', Web:'https://www.google.com/' };
function workerUrl() {
  const v = String(process.env.BROWSER_WORKER_URL ?? '').trim();
  if (/^(off|none|disabled)$/i.test(v)) return '';
  return (v || DEFAULT_WORKER_URL).replace(/\/+$/, '');
}
function workerConfigured() { return !!workerUrl(); }
async function workerHealth(fetchImpl = fetch) {
  const url = workerUrl(); if (!url) return { configured:false, reachable:false, url:null };
  try {
    const r = await fetchImpl(url + '/health', { signal: AbortSignal.timeout(4000) });
    const d = await r.json().catch(() => ({}));
    return { configured:true, reachable:!!r.ok && d.ok !== false, url, tokenConfigured:!!process.env.BROWSER_WORKER_TOKEN };
  } catch { return { configured:true, reachable:false, url, tokenConfigured:!!process.env.BROWSER_WORKER_TOKEN }; }
}
function plan(task) {
  const t = String(task || '').toLowerCase();
  const site = (SITES.find(([k]) => t.includes(k)) || [null, 'Web'])[1];
  const needsApproval = RISKY.some(w => t.includes(w));
  return {
    site, task: String(task || ''),
    steps: [`Open ${site} in the user's logged-in browser`, 'Read the page and prepare the exact content/form',
      'Show the draft to the user', needsApproval ? 'Wait for user approval' : 'No external submit — safe to run',
      'Only then submit and save proof (link/screenshot)'],
    needsApproval,
    execution: workerConfigured() ? 'browser_worker_configured' : 'blocked_until_browser_worker_and_approval',
    workerUrl: workerUrl() || null, url: SITE_URLS[site] || SITE_URLS.Web,
  };
}
function createJob(userId, task) {
  const p = plan(task);
  const job = store.createJob(userId || 'guest', String(task || ''), p);
  if (p.needsApproval) {
    const approval = store.createApproval(userId || 'guest', 'browser_agent', String(task || ''), { jobId: job.id, plan: p });
    store.updateJob(job.id, { approvalId: approval.id });
    store.addProof(job.id, 'awaiting_approval', 'Risky action — waiting for user approval before anything is submitted.');
    return { job: store.jobById(job.id), approval };
  }
  return { job, approval: null };
}
function decideJob(userId, jobId, decision) {
  const job = store.jobById(jobId);
  if (!job || job.userId !== userId) return null;
  if (job.status !== 'awaiting_approval') return job;
  if (job.approvalId) store.decideApproval(userId, job.approvalId, decision === 'approve' ? 'approved' : 'rejected');
  const updated = store.updateJob(jobId, { status: decision === 'approve' ? 'queued' : 'rejected' });
  store.addProof(jobId, decision === 'approve' ? 'approved' : 'rejected',
    decision === 'approve' ? 'User approved. Job queued for browser worker.' : 'User rejected. Nothing was submitted.');
  return updated;
}
async function runJob(jobId, fetchImpl = fetch) {
  const job = store.jobById(jobId);
  if (!job) return null;
  if (job.status === 'awaiting_approval') {
    store.addProof(jobId, 'blocked', 'Cannot run: approval still pending.');
    return job;
  }
  if (job.status !== 'queued') return job;
  store.updateJob(jobId, { status: 'running' });
  store.addProof(jobId, 'running', `Worker started for ${job.plan.site}.`);
  const url = workerUrl();
  if (!url) {
    const blocked = store.updateJob(jobId, { status: 'blocked_external_worker',
      error: 'Browser worker disabled (BROWSER_WORKER_URL=off). Draft/plan is ready; nothing was submitted.' });
    store.addProof(jobId, 'blocked_external_worker', blocked.error);
    return blocked;
  }
  try {
    const r = await fetchImpl(url + '/jobs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json',
        ...(process.env.BROWSER_WORKER_TOKEN ? { Authorization: `Bearer ${process.env.BROWSER_WORKER_TOKEN}` } : {}) },
      body: JSON.stringify({ jobId: job.id, task: job.task, plan: job.plan, approved: true,
        url: job.plan.url || SITE_URLS[job.plan.site] || SITE_URLS.Web, draft: job.task }),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error('browser worker ' + r.status + (data.error ? ': ' + data.error : ''));
    const { proofPngBase64, ...safe } = data;
    const status = data.status === 'blocked' ? 'blocked_external_worker' : (data.status || 'done');
    const done = store.updateJob(jobId, { status, result: data.result || safe,
      error: status === 'blocked_external_worker' ? ('Browser worker blocked: ' + (data.reason || 'not ready') + '. Nothing was submitted.') : null });
    store.addProof(jobId, status === 'blocked_external_worker' ? 'blocked_external_worker' : 'proof',
      data.proof || done.error || 'Browser worker reported completion.', { proofUrl: data.proofUrl || data.url || null });
    return done;
  } catch (e) {
    const failed = store.updateJob(jobId, { status: 'failed', error: String(e.message || e) });
    store.addProof(jobId, 'failed', failed.error);
    return failed;
  }
}
module.exports = { plan, createJob, decideJob, runJob, workerUrl, workerConfigured, workerHealth, DEFAULT_WORKER_URL };
