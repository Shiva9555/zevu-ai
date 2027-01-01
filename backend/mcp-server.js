#!/usr/bin/env node
// Zevu MCP server (stdio, JSON-RPC). Tools may REQUEST approval / queue jobs;
// only the user can approve in the app, and risky jobs never auto-submit.
// Run: node backend/mcp-server.js
const store = require('./store');
const agent = require('./agent');
const connectors = require('./connectors');
const payments = require('./payments');
// GEMINI_AI_KEY is accepted as an alias for GEMINI_API_KEY.
const geminiApiKey = () => process.env.GEMINI_API_KEY || process.env.GEMINI_AI_KEY;
const tool = (name, description, properties = {}, required = []) =>
  ({ name, description, inputSchema: { type: 'object', properties, required } });
const str = { type: 'string' };
const TOOLS = [
  tool('zevu_plan_task', 'Plan a browser-agent task (post/apply/send) with approval gate', { task: str }, ['task']),
  tool('zevu_create_job', 'Queue a browser-agent job; risky tasks wait for user approval', { task: str }, ['task']),
  tool('zevu_list_jobs', 'List queued browser-agent jobs for a user', { userId: str }),
  tool('zevu_job_proof', 'Read the proof log for a job', { jobId: str }, ['jobId']),
  tool('zevu_request_approval', 'Create a pending approval for a risky action', { action: str, summary: str }, ['action', 'summary']),
  tool('zevu_list_approvals', 'List approvals for a user', { userId: str }),
  tool('zevu_list_connectors', 'List connector configuration status (Gmail/Drive/Calendar/Instagram/LinkedIn/WhatsApp/GitHub)'),
  tool('zevu_connector_start', 'Get OAuth start info for a connector (not_configured until provider keys are set)', { connector: str }, ['connector']),
  tool('zevu_plans', 'List Zevu Plus plans and Razorpay configured status'),
  tool('zevu_memory_search', 'Search saved chat memory for a user', { userId: str, query: str }, ['query']),
  tool('zevu_image_url', 'Build an image generation URL from a prompt', { prompt: str }, ['prompt']),
  tool('zevu_linkedin_reply_draft', 'Draft a short LinkedIn reply for Kuruva Siva to review (never sends)', { context: str }),
  tool('zevu_job_apply_draft', 'Draft a job application cover note for review (never submits)', { role: str, company: str }, ['role', 'company']),
  tool('zevu_health', 'Backend configuration health (AI/connectors/payments/worker)'),
];
async function call(name, args = {}) {
  switch (name) {
    case 'zevu_plan_task': return agent.plan(args.task);
    case 'zevu_create_job': return agent.createJob(args.userId || 'mcp', args.task);
    case 'zevu_list_jobs': return store.jobsFor(args.userId || 'mcp');
    case 'zevu_job_proof': return store.proofFor(args.jobId);
    case 'zevu_request_approval': return store.createApproval(args.userId || 'mcp', args.action, args.summary);
    case 'zevu_list_approvals': return store.approvalsFor(args.userId || 'mcp');
    case 'zevu_list_connectors': return connectors.list();
    case 'zevu_connector_start': {
      const base = (process.env.PUBLIC_BASE_URL || 'https://zevu-ai.onrender.com').replace(/\/$/, '');
      return connectors.authLink(args.connector, `${base}${connectors.callbackPath(args.connector)}`, args.userId || 'mcp');
    }
    case 'zevu_plans': return { plans: payments.PLAN_DETAILS, currency: 'INR', razorpayConfigured: payments.configured() };
    case 'zevu_memory_search': return store.searchChats(args.userId || 'mcp', args.query);
    case 'zevu_image_url': return { imageUrl: `https://image.pollinations.ai/prompt/${encodeURIComponent(args.prompt || 'pink AI mascot')}?width=1024&height=1024&nologo=true` };
    case 'zevu_linkedin_reply_draft': return { draft:
      `Hi, thank you for connecting! I'm Kuruva Siva, AI/ML Engineer (B.Tech Data Science, M.Tech CSE pursuing). ` +
      `${args.context ? 'Regarding ' + args.context + ': ' : ''}I would love to discuss this opportunity. ` +
      `Portfolio: https://shiva9555.github.io/kuruva-siva/ — happy to share my resume. Looking forward to your reply!`,
      note: 'Draft only — user reviews and sends.' };
    case 'zevu_job_apply_draft': return { draft:
      `Dear Hiring Team, I am Kuruva Siva, applying for ${args.role} at ${args.company}. ` +
      `AI/ML Engineer with B.Tech Data Science, NASSCOM Gold (Data Science 98%, AI Engineer 85%), 8 internships, ` +
      `published IJIRT research, and creator of Twiggy Genie. Immediate joiner, open to relocate. ` +
      `Portfolio: https://shiva9555.github.io/kuruva-siva/`,
      note: 'Draft only — approval required before any submit.' };
    case 'zevu_health': return { aiConfigured: !!(geminiApiKey() || process.env.CLAUDE_API_KEY),
      connectors: connectors.list().map(c => ({ id: c.id, status: c.status })),
      paymentsConfigured: payments.configured(), browserWorkerConfigured: agent.workerConfigured(), browserWorkerUrl: agent.workerUrl() || null };
    default: throw new Error('unknown tool ' + name);
  }
}
if (require.main === module) {
  const readline = require('readline');
  const rl = readline.createInterface({ input: process.stdin });
  rl.on('line', async line => {
    let msg; try { msg = JSON.parse(line); } catch { return; }
    const reply = result => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: msg.id, result }) + '\n');
    try {
      if (msg.method === 'initialize') reply({ protocolVersion: '2024-11-05', capabilities: { tools: {} }, serverInfo: { name: 'zevu-ai', version: '2.0.0' } });
      else if (msg.method === 'tools/list') reply({ tools: TOOLS });
      else if (msg.method === 'tools/call') reply({ content: [{ type: 'text', text: JSON.stringify(await call(msg.params.name, msg.params.arguments)) }] });
      else if (msg.id !== undefined) reply({});
    } catch (e) {
      process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: msg.id, error: { code: -32000, message: String(e.message || e) } }) + '\n');
    }
  });
}
module.exports = { TOOLS, call };
