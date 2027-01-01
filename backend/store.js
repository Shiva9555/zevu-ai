// Simple JSON memory store (swap for Postgres/Supabase in production).
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const FILE = process.env.ZEVU_DATA_FILE || path.join(__dirname, 'data.json');
let db = { users: [], sessions: {}, chats: [], approvals: [], payments: [] };
try { db = { ...db, ...JSON.parse(fs.readFileSync(FILE, 'utf8')) }; } catch {}
const save = () => { try { fs.writeFileSync(FILE, JSON.stringify(db, null, 2)); } catch {} };
const id = () => crypto.randomUUID();
const hash = (pw, salt) => crypto.scryptSync(pw, salt, 64).toString('hex');
function register(name, email, password) {
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email || '')) throw new Error('valid email required');
  if (!password || password.length < 6) throw new Error('password must be at least 6 characters');
  if (db.users.some(u => u.email === email)) throw new Error('email already registered');
  const salt = crypto.randomBytes(16).toString('hex');
  const user = { id: id(), name, email, salt, pw: hash(password, salt), plan: 'free', createdAt: Date.now() };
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
  return { token, user: { id: user.id, name: user.name, email: user.email, plan: user.plan } };
}
const userFor = token => db.users.find(u => u.id === db.sessions[token]) || null;
function addChat(userId, role, text) { const c = { id: id(), userId, role, text, at: Date.now() }; db.chats.push(c); save(); return c; }
const chatsFor = userId => db.chats.filter(c => c.userId === userId).slice(-100);
function createApproval(userId, action, summary, payload = {}) {
  const a = { id: id(), userId, action, summary, payload, status: 'pending', createdAt: Date.now() };
  db.approvals.push(a); save(); return a;
}
function decideApproval(userId, approvalId, status) {
  const a = db.approvals.find(x => x.id === approvalId && x.userId === userId && x.status === 'pending');
  if (!a) return null; a.status = status; a.decidedAt = Date.now(); save(); return a;
}
const approvalsFor = userId => db.approvals.filter(a => a.userId === userId).slice(-50).reverse();
function recordPayment(p) { db.payments.push({ id: id(), at: Date.now(), ...p }); save(); }
module.exports = { register, login, userFor, addChat, chatsFor, createApproval, decideApproval, approvalsFor, recordPayment };
