// Razorpay — keys ONLY from env (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET /
// RAZORPAY_WEBHOOK_SECRET). Without keys every call returns not_configured;
// no money moves and no fake order id is invented.
const crypto = require('crypto');
const PLAN_DETAILS = {
  monthly: { amount: 19900, label: '₹199 / 1 month', months: 1 },
  '3months': { amount: 49900, label: '₹499 / 3 months', months: 3 },
  '6months': { amount: 89900, label: '₹899 / 6 months', months: 6 },
  yearly: { amount: 149900, label: '₹1,499 / 1 year', months: 12 },
};
const PLANS = Object.fromEntries(Object.entries(PLAN_DETAILS).map(([k, v]) => [k, v.amount])); // paise
const configured = () => !!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
function checkoutConfig(plan) {
  const detail = PLAN_DETAILS[plan];
  if (!detail) throw new Error('unknown plan');
  return { status: configured() ? 'ready' : 'not_configured', plan, ...detail, currency: 'INR',
    // keyId is the public Razorpay key id (safe for checkout.js); secret never leaves backend.
    keyId: configured() ? process.env.RAZORPAY_KEY_ID : null,
    needsEnv: configured() ? [] : ['RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET'] };
}
async function createOrder(plan, userId, fetchImpl = fetch) {
  const detail = PLAN_DETAILS[plan];
  if (!detail) throw new Error('unknown plan');
  if (!configured())
    return { status: 'not_configured', plan, amount: detail.amount, label: detail.label, currency: 'INR',
      needsEnv: ['RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET'] };
  const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64');
  const r = await fetchImpl('https://api.razorpay.com/v1/orders', {
    method: 'POST', headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ amount: detail.amount, currency: 'INR',
      receipt: `zevu_${userId || 'guest'}_${Date.now()}`, notes: { plan, userId: userId || 'guest' } }),
  });
  if (!r.ok) throw new Error('Razorpay ' + r.status);
  const order = await r.json();
  return { status: 'created', plan, amount: detail.amount, label: detail.label, currency: 'INR',
    orderId: order.id, keyId: process.env.RAZORPAY_KEY_ID };
}
const safeEqualHex = (a, b) => {
  const x = Buffer.from(String(a || '')), y = Buffer.from(String(b || ''));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};
function verifySignature(orderId, paymentId, signature) {
  if (!process.env.RAZORPAY_KEY_SECRET || !orderId || !paymentId || !signature) return false;
  const expected = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(`${orderId}|${paymentId}`).digest('hex');
  return safeEqualHex(expected, signature);
}
function verifyWebhook(rawBody, signature) {
  if (!process.env.RAZORPAY_WEBHOOK_SECRET || !signature) return false;
  const expected = crypto.createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
    .update(rawBody).digest('hex');
  return safeEqualHex(expected, signature);
}
module.exports = { PLANS, PLAN_DETAILS, configured, checkoutConfig, createOrder, verifySignature, verifyWebhook };
