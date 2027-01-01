// Zevu steps 4/6/8/9 hooks: voice-out, image, approval gate, Razorpay order.
// Works on GitHub Pages too: API calls fail soft with a clear message.
(function () {
  const api = (localStorage.getItem('zevu_api') || 'https://zevu-ai.onrender.com').replace(/\/$/, '');
  const toast = m => { const d = document.createElement('div'); d.textContent = m;
    d.style.cssText = 'position:fixed;left:50%;bottom:84px;transform:translateX(-50%);background:#2f2f2f;color:#fff;border:1px solid #444;padding:11px 16px;border-radius:999px;z-index:99;font-size:13.5px;max-width:92vw;text-align:center';
    document.body.appendChild(d); setTimeout(() => d.remove(), 4200); };
  async function post(path, body) {
    const r = await fetch(api + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return r.json();
  }
  // Step 9: approval first -> backend order -> Razorpay Checkout -> verify.
  // Without Razorpay keys backend returns not_configured and no payment opens.
  const planIds = ['monthly', '3months', '6months', 'yearly'];
  const loadCheckout = () => new Promise((resolve, reject) => {
    if (window.Razorpay) return resolve();
    const sc = document.createElement('script');
    sc.src = 'https://checkout.razorpay.com/v1/checkout.js';
    sc.onload = resolve; sc.onerror = reject; document.head.appendChild(sc);
  });
  window.zevuCheckout = async plan => {
    const order = await post('/api/payments/order', { plan });
    if (order.status === 'not_configured') {
      toast('Approved ✓ Razorpay keys not set on backend yet — no money taken.');
      return order;
    }
    await loadCheckout();
    return new Promise(resolve => {
      const rzp = new window.Razorpay({
        key: order.keyId, amount: order.amount, currency: order.currency,
        name: 'Zevu AI', description: 'Zevu Plus ' + (order.label || plan),
        order_id: order.orderId, theme: { color: '#7c3aed' },
        handler: async resp => {
          const v = await post('/api/payments/verify', { plan,
            orderId: resp.razorpay_order_id, paymentId: resp.razorpay_payment_id,
            signature: resp.razorpay_signature });
          toast(v.verified ? 'Payment verified ✓ Zevu Plus active.' : 'Payment verification failed — contact support.');
          resolve(v);
        },
        modal: { ondismiss: () => { toast('Payment cancelled — nothing charged.'); resolve({ verified: false }); } },
      });
      rzp.open();
    });
  };
  document.querySelectorAll('.plan').forEach((el, i) => {
    el.style.cursor = 'pointer'; el.title = 'Tap to subscribe';
    el.onclick = async () => {
      const label = el.textContent.trim().replace(/\s+/g, ' ');
      if (!confirm(`Approve Zevu Plus ${label}? Payment opens only after your approval.`)) return;
      try { await window.zevuCheckout(planIds[i]); }
      catch { toast('Backend not connected yet — try again in a minute.'); }
    };
  });
  // Step 6: connectors — ask backend for OAuth start; honest not_configured.
  window.zevuConnect = async id => {
    try {
      const r = await fetch(`${api}/api/connectors/${id}/start`);
      const data = await r.json();
      if (data.authUrl) { window.open(data.authUrl, '_blank'); toast('Opening official sign-in…'); }
      else toast(`${id}: not configured yet — provider app keys pending.`);
      return data;
    } catch { toast('Backend not reachable for connector status.'); }
  };
  document.querySelectorAll('.connectrow span').forEach(el => {
    el.style.cursor = 'pointer';
    el.onclick = () => window.zevuConnect(el.textContent.replace('✓', '').trim().toLowerCase().replace(/\s+/g, ''));
  });
  // Step 4: image generation + voice-out via plus menu
  const menu = document.getElementById('plusMenu');
  if (menu) {
    const img = document.createElement('button'); img.textContent = '🎨 Create image';
    img.onclick = () => {
      const promptText = prompt('Describe the picture'); if (!promptText) return;
      const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(promptText)}?width=1024&height=1024&nologo=true&seed=${Date.now()}`;
      const box = document.createElement('div');
      box.style.cssText = 'position:fixed;inset:0;background:#000c;z-index:100;display:grid;place-items:center;padding:18px';
      box.innerHTML = `<div style="background:#242424;border:1px solid #444;border-radius:20px;padding:16px;max-width:560px;width:100%;color:#fff"><b>🎨 Zevu image</b><p style="color:#bbb">${promptText.replace(/[<>&]/g,'')}</p><img src="${url}" alt="Generated image" style="width:100%;border-radius:14px;min-height:220px;background:#333"><div style="display:flex;gap:10px;margin-top:12px"><a href="${url}" download="zevu-image.jpg" target="_blank" rel="noopener" style="flex:1;text-align:center;background:#ececec;color:#111;padding:11px;border-radius:11px;font-weight:700;text-decoration:none">Download</a><button style="flex:1;padding:11px;border-radius:11px">Close</button></div></div>`;
      box.querySelector('button').onclick = () => box.remove();
      box.onclick = e => { if (e.target === box) box.remove(); };
      document.body.appendChild(box);
      window.zevuProof && window.zevuProof('image_created', promptText, url);
    };
    const speak = document.createElement('button'); speak.textContent = '🔊 Read last reply';
    speak.onclick = () => {
      const bubbles = document.querySelectorAll('#msgs .ans');
      const text = (bubbles.length ? bubbles[bubbles.length - 1].innerText : 'Hello, I am Zevu.').replace(/https?:\/\/\S+/g,'').slice(0,700);
      speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang='en-IN'; speechSynthesis.speak(u);
    };
    menu.append(img, speak);
  }
  // Step 5+8: agent task with approval gate (exposed for chat commands)
  window.zevuAgentTask = async task => {
    try {
      const r = await post('/api/agent/jobs', { task });
      toast(r.approval ? 'Job queued. Approval pending — nothing submitted yet.' : 'Job queued.');
      return r;
    } catch { toast('Backend not connected yet — agent plan needs the backend.'); }
  };
})();

// Jaddo live working-status symbol: avatar + name pill + animated status.
(function () {
  const pill = document.getElementById('jaddoStatus');
  const text = document.getElementById('jaddoStatusText');
  const center = document.querySelector('.headcenter');
  if (!pill || !text) return;
  let timer = null, idle = null;
  const stages = ['Thinking…', 'Working…', 'Reviewing files…', 'Writing reply…'];
  window.zevuStatus = (label, working = true) => {
    text.textContent = label;
    pill.classList.toggle('working', working);
    center?.classList.toggle('working', working);
  };
  function startWorking() {
    let i = 0; zevuStatus(stages[0]);
    clearInterval(timer); clearTimeout(idle);
    timer = setInterval(() => { i = (i + 1) % stages.length; zevuStatus(stages[i]); }, 1600);
    idle = setTimeout(stopWorking, 45000);
  }
  function stopWorking() { clearInterval(timer); clearTimeout(idle); zevuStatus('Ready', false); }
  document.getElementById('send')?.addEventListener('click', startWorking);
  document.getElementById('input')?.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) startWorking();
  });
  document.querySelectorAll('[data-q]').forEach(b => b.addEventListener('click', startWorking));
  // When reply text stops changing, Jaddo is done.
  const msgs = document.getElementById('msgs');
  if (msgs) new MutationObserver(() => {
    if (!pill.classList.contains('working')) return;
    clearTimeout(idle); idle = setTimeout(stopWorking, 2500);
  }).observe(msgs, { childList: true, subtree: true, characterData: true });
  const origAgent = window.zevuAgentTask;
  if (origAgent) window.zevuAgentTask = async task => {
    zevuStatus('Reviewing task…');
    try { return await origAgent(task); } finally { setTimeout(stopWorking, 1200); }
  };
})();
