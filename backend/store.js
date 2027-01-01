// Simple JSON memory store (swap for Postgres/Supabase in production).
// Passwords scrypt-hashed; connector tokens stored ONLY AES-256-GCM
// encrypted when TOKEN_ENCRYPTION_KEY is set (never plaintext).
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const FILE = process.env.ZEVU_DATA_FILE || path.join(__dirname, 'data.json');
let db = { users: [], sessions: {}, chats: [], approvals: [], payments: [], jobs: [], proof: [], connectorAccounts: [] };
try { db = { ...db, ...JSON.parse(fs.readFileSync(FILE, 'utf8')) }; } catch {}
for (const k of ['users','chats','approvals','payments','jobs','proof','connectorAccounts']) if (!Array.isArray(db[k])) db[k] = [];
if (!db.sessions || typeof db.sessions !== 'object') db.sessions = {};
const save = () => { try { fs.mkdirSync(path.dirname(FILE), { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(db, null, 2)); } catch {} };
const id = () => crypto.randomUUID();
const hash = (pw, salt) => crypto.scryptSync(pw, salt, 64).toString('hex');
const publicUser = u => ({ id: u.id, name: u.name, email: u.email, plan: u.plan || 'free', planUntil: u.planUntil || null });
function register(name, email, password) {
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email || '')) throw new Error('valid email required');
  if (!password || password.length < 6) throw new Error('password must be at least 6 characters');
  if (db.users.some(u => u.email === email)) throw new Error('email already registered');
  const salt = crypto.randomBytes(16).toString('hex');
  const user = { id: id(), name: name || 'User', email, salt, pw: hash(password, salt), plan: 'free', createdAt: Date.now() };
  db.users.push(user); save(); return session(user);
}
function login(email, password) {
  const u = db.users.find(x => x.email === email);
  if (!u) throw new Error('invalid email or password');
  const a = Buffer.from(hash(password || '', u.salt)), b = Buffer.from(u.pw);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) throw new Error('invalid email or password');
  return session(u);
}
function session(user) {
  const token = crypto.randomBytes(32).toString('hex');
  db.sessions[token] = user.id; save();
  return { token, user: publicUser(user) };
}
const userFor = token => db.users.find(u => u.id === db.sessions[token]) || null;
function logout(token) { if (db.sessions[token]) { delete db.sessions[token]; save(); return true; } return false; }
function setPlan(userId, plan, months) {
  const u = db.users.find(x => x.id === userId); if (!u) return null;
  u.plan = plan; u.planUntil = Date.now() + months * 30 * 24 * 3600 * 1000; save(); return publicUser(u);
}
function addChat(userId, role, text) { const c = { id: id(), userId, role, text, at: Date.now() }; db.chats.push(c); save(); return c; }
const chatsFor = userId => db.chats.filter(c => c.userId === userId).slice(-100);
const searchChats = (userId, q) => chatsFor(userId).filter(c => c.text.toLowerCase().includes(String(q || '').toLowerCase()));
function createApproval(userId, action, summary, payload = {}) {
  const a = { id: id(), userId, action, summary, payload, status: 'pending', createdAt: Date.now() };
  db.approvals.push(a); save(); return a;
}
function decideApproval(userId, approvalId, status) {
  const a = db.approvals.find(x => x.id === approvalId && x.userId === userId && x.status === 'pending');
  if (!a) return null; a.status = status; a.decidedAt = Date.now(); save(); return a;
}
const approvalsFor = userId => db.approvals.filter(a => a.userId === userId).slice(-50).reverse();
const approvalById = approvalId => db.approvals.find(a => a.id === approvalId) || null;
function createJob(userId, task, plan) {
  const job = { id: id(), userId, task, plan, status: plan.needsApproval ? 'awaiting_approval' : 'queued',
    approvalId: null, result: null, error: null, createdAt: Date.now(), updatedAt: Date.now() };
  db.jobs.push(job); save(); addProof(job.id, 'created', `Job queued: ${task}`); return job;
}
const jobById = jobId => db.jobs.find(j => j.id === jobId) || null;
const jobsFor = userId => db.jobs.filter(j => j.userId === userId).slice(-50).reverse();
function updateJob(jobId, patch) {
  const j = jobById(jobId); if (!j) return null;
  Object.assign(j, patch, { updatedAt: Date.now() }); save(); return j;
}
function addProof(jobId, event, detail, extra = {}) {
  const p = { id: id(), jobId, event, detail: String(detail || '').slice(0, 1000), ...extra, at: Date.now() };
  db.proof.push(p); if (db.proof.length > 1000) db.proof = db.proof.slice(-1000); save(); return p;
}
const proofFor = jobId => db.proof.filter(p => p.jobId === jobId);
function encryptionKey() {
  const raw = process.env.TOKEN_ENCRYPTION_KEY || '';
  if (!raw) return null;
  return crypto.createHash('sha256').update(raw).digest();
}
function encryptToken(plain) {
  const key = encryptionKey(); if (!key) return null;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()]);
  return { iv: iv.toString('base64'), tag: cipher.getAuthTag().toString('base64'), data: enc.toString('base64') };
}
function decryptToken(blob) {
  const key = encryptionKey(); if (!key || !blob) return null;
  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(blob.iv, 'base64'));
    decipher.setAuthTag(Buffer.from(blob.tag, 'base64'));
    return Buffer.concat([decipher.update(Buffer.from(blob.data, 'base64')), decipher.final()]).toString('utf8');
  } catch { return null; }
}
function saveConnectorAccount(userId, connectorId, tokenData, profile = {}) {
  const existing = db.connectorAccounts.find(a => a.userId === userId && a.connectorId === connectorId);
  const encrypted = tokenData && tokenData.access_token ? encryptToken(JSON.stringify(tokenData)) : null;
  const record = { id: existing?.id || id(), userId, connectorId,
    status: encrypted ? 'connected' : 'authorized_no_token_store',
    tokenStored: !!encrypted, encryptedToken: encrypted,
    profile: { id: profile.id || null, name: profile.name || null, email: profile.email || null },
    scopes: tokenData?.scope || null, expiresAt: tokenData?.expires_in ? Date.now() + tokenData.expires_in * 1000 : null,
    connectedAt: Date.now() };
  if (existing) Object.assign(existing, record); else db.connectorAccounts.push(record);
  save(); return publicConnectorAccount(record);
}
const publicConnectorAccount = a => a && ({ id: a.id, connectorId: a.connectorId, status: a.status,
  tokenStored: a.tokenStored, profile: a.profile, scopes: a.scopes, expiresAt: a.expiresAt, connectedAt: a.connectedAt });
const connectorAccountsFor = userId => db.connectorAccounts.filter(a => a.userId === userId).map(publicConnectorAccount);
function disconnectConnector(userId, connectorId) {
  const before = db.connectorAccounts.length;
  db.connectorAccounts = db.connectorAccounts.filter(a => !(a.userId === userId && a.connectorId === connectorId));
  if (db.connectorAccounts.length !== before) { save(); return true; } return false;
}
function recordPayment(p) { const r = { id: id(), at: Date.now(), ...p }; db.payments.push(r); save(); return r; }
function updatePayment(orderId, patch) {
  const p = db.payments.find(x => x.orderId === orderId); if (!p) return null;
  Object.assign(p, patch); save(); return p;
}
const paymentsFor = userId => db.payments.filter(p => p.userId === userId).slice(-20).reverse();
function deleteAccount(userId) {
  const before = db.users.length;
  db.users = db.users.filter(u => u.id !== userId);
  if (db.users.length === before) return false;
  db.chats = db.chats.filter(c => c.userId !== userId);
  db.approvals = db.approvals.filter(a => a.userId !== userId);
  db.jobs = db.jobs.filter(j => j.userId !== userId);
  db.connectorAccounts = db.connectorAccounts.filter(a => a.userId !== userId);
  for (const t of Object.keys(db.sessions)) if (db.sessions[t] === userId) delete db.sessions[t];
  save(); return true;
}
module.exports = { register, deleteAccount, login, logout, userFor, publicUser, setPlan, addChat, chatsFor, searchChats,
  createApproval, decideApproval, approvalsFor, approvalById,
  createJob, jobById, jobsFor, updateJob, addProof, proofFor,
  encryptToken, decryptToken, saveConnectorAccount, connectorAccountsFor, disconnectConnector,
  recordPayment, updatePayment, paymentsFor, _db: () => db };
