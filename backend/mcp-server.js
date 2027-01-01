#!/usr/bin/env node
// Zevu MCP server (stdio, JSON-RPC). Tools may REQUEST approval; only the
// user can approve in the app. Run: node backend/mcp-server.js
const readline = require('readline');
const store = require('./store');
const agent = require('./agent');
const TOOLS = [
  { name: 'zevu_plan_task', description: 'Plan a browser-agent task (post/apply/send) with approval gate', inputSchema: { type: 'object', properties: { task: { type: 'string' } }, required: ['task'] } },
  { name: 'zevu_request_approval', description: 'Create a pending approval for a risky action', inputSchema: { type: 'object', properties: { action: { type: 'string' }, summary: { type: 'string' } }, required: ['action', 'summary'] } },
  { name: 'zevu_list_connectors', description: 'List connector configuration status', inputSchema: { type: 'object', properties: {} } },
];
function call(name, args = {}) {
  if (name === 'zevu_plan_task') return agent.plan(args.task);
  if (name === 'zevu_request_approval') return store.createApproval('mcp', args.action, args.summary);
  if (name === 'zevu_list_connectors') return require('./connectors').list();
  throw new Error('unknown tool ' + name);
}
const rl = readline.createInterface({ input: process.stdin });
rl.on('line', line => {
  let msg; try { msg = JSON.parse(line); } catch { return; }
  const reply = result => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: msg.id, result }) + '\n');
  try {
    if (msg.method === 'initialize') reply({ protocolVersion: '2024-11-05', capabilities: { tools: {} }, serverInfo: { name: 'zevu-ai', version: '1.0.0' } });
    else if (msg.method === 'tools/list') reply({ tools: TOOLS });
    else if (msg.method === 'tools/call') reply({ content: [{ type: 'text', text: JSON.stringify(call(msg.params.name, msg.params.arguments)) }] });
    else if (msg.id !== undefined) reply({});
  } catch (e) {
    process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: msg.id, error: { code: -32000, message: String(e.message || e) } }) + '\n');
  }
});
