// Browser-agent worker queue with approval gate + proof log.
// Flow: plan -> job queued -> (risky) awaiting_approval -> user approves ->
// run: if BROWSER_WORKER_URL is set, the job is POSTed to that logged-in
// browser worker; otherwise it ends blocked_external_worker with an honest
// proof entry. It NEVER fakes a post/apply/send as done.
const store = require('./store');
const RISKY = ['post', 'apply', 'send', 'upload', 'delete', 'pay', 'submit', 'message', 'reply', 'connect'];
const SITES = [['linkedin', 'LinkedIn'], ['instagram', 'Instagram'], ['whatsapp', 'WhatsApp'],
  ['gmail', 'Gmail'], ['mail', 'Gmail'], ['drive', 'Google Drive'], ['calendar', 'Google Calendar'],
  ['github', 'GitHub'], ['job', 'Job site'], ['naukri', 'Naukri'], ['indeed', 'Indeed']];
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
    execution: process.env.BROWSER_WORKER_URL ? 'browser_worker_configured' : 'blocked_until_browser_worker_and_approval',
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
  const workerUrl = process.env.BROWSER_WORKER_URL;
  if (!workerUrl) {
    const blocked = store.updateJob(jobId, { status: 'blocked_external_worker',
      error: 'No logged-in browser worker configured (BROWSER_WORKER_URL). Draft/plan is ready; nothing was submitted.' });
    store.addProof(jobId, 'blocked_external_worker', blocked.error);
    return blocked;
  }
  try {
    const r = await fetchImpl(workerUrl.replace(/\/$/, '') + '/jobs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json',
        ...(process.env.BROWSER_WORKER_TOKEN ? { Authorization: `Bearer ${process.env.BROWSER_WORKER_TOKEN}` } : {}) },
      body: JSON.stringify({ jobId: job.id, task: job.task, plan: job.plan }),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error('browser worker ' + r.status);
    const done = store.updateJob(jobId, { status: data.status || 'done', result: data.result || data, error: null });
    store.addProof(jobId, 'proof', data.proof || 'Browser worker reported completion.', { proofUrl: data.proofUrl || null });
    return done;
  } catch (e) {
    const failed = store.updateJob(jobId, { status: 'failed', error: String(e.message || e) });
    store.addProof(jobId, 'failed', failed.error);
    return failed;
  }
}
module.exports = { plan, createJob, decideJob, runJob };
