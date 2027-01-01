// Razorpay skeleton — keys ONLY from env (RAZORPAY_KEY_ID / _KEY_SECRET).
const crypto = require('crypto');
const PLANS = { monthly: 19900, '3months': 49900, '6months': 89900, yearly: 149900 }; // paise
async function createOrder(plan, userId) {
  const amount = PLANS[plan];
  if (!amount) throw new Error('unknown plan');
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET)
    return { status: 'not_configured', plan, amount, currency: 'INR', needsEnv: ['RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET'] };
  const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64');
  const r = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST', headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ amount, currency: 'INR', receipt: `zevu_${userId || 'guest'}_${Date.now()}` }),
  });
  if (!r.ok) throw new Error('Razorpay ' + r.status);
  const order = await r.json();
  return { status: 'created', plan, amount, currency: 'INR', orderId: order.id, keyId: process.env.RAZORPAY_KEY_ID };
}
function verifySignature(orderId, paymentId, signature) {
  if (!process.env.RAZORPAY_KEY_SECRET) return false;
  const expected = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(`${orderId}|${paymentId}`).digest('hex');
  return expected === signature;
}
module.exports = { PLANS, createOrder, verifySignature };
