// Zevu steps 4/6/8/9 hooks: voice-out, image, approval gate, Razorpay order.
// Works on GitHub Pages too: API calls fail soft with a clear message.
(function () {
  const api = (localStorage.getItem('zevu_api') || '').replace(/\/$/, '');
  const toast = m => { const d = document.createElement('div'); d.textContent = m;
    d.style.cssText = 'position:fixed;left:50%;bottom:84px;transform:translateX(-50%);background:#2f2f2f;color:#fff;border:1px solid #444;padding:11px 16px;border-radius:999px;z-index:99;font-size:13.5px;max-width:92vw;text-align:center';
    document.body.appendChild(d); setTimeout(() => d.remove(), 4200); };
  async function post(path, body) {
    const r = await fetch(api + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return r.json();
  }
  // Step 9: pricing plans -> approval first, then Razorpay order (env keys on backend)
  const planIds = ['monthly', '3months', '6months', 'yearly'];
  document.querySelectorAll('.plan').forEach((el, i) => {
    el.style.cursor = 'pointer'; el.title = 'Tap to subscribe';
    el.onclick = async () => {
      const label = el.textContent.trim().replace(/\s+/g, ' ');
      if (!confirm(`Approve Zevu Plus ${label}? Payment opens only after your approval.`)) return;
      try {
        const order = await post('/api/payments/order', { plan: planIds[i] });
        toast(order.status === 'not_configured'
          ? 'Approved ✓ Razorpay keys not set on backend yet (RAZORPAY_KEY_ID/SECRET).'
          : `Approved ✓ Razorpay order created: ${order.orderId}`);
      } catch { toast('Approved ✓ Backend not connected yet — set backend URL in Settings.'); }
    };
  });
  // Step 6: connectors honest status
  document.querySelectorAll('.connectrow span').forEach(el => {
    el.style.cursor = 'pointer';
    el.onclick = () => toast(`${el.textContent.replace('✓', '').trim()}: connect via OAuth after backend app keys are set.`);
  });
  // Step 4: image generation + voice-out via plus menu
  const menu = document.getElementById('plusMenu');
  if (menu) {
    const img = document.createElement('button'); img.textContent = '🎨 Create image';
    img.onclick = async () => {
      const prompt = prompt('Describe the picture'); if (!prompt) return;
      const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=1024&height=1024&nologo=true`;
      window.open(url, '_blank');
    };
    const speak = document.createElement('button'); speak.textContent = '🔊 Read last reply';
    speak.onclick = () => {
      const bubbles = document.querySelectorAll('.bubble');
      const text = bubbles.length ? bubbles[bubbles.length - 1].textContent : 'Hello, I am Zevu.';
      speechSynthesis.speak(new SpeechSynthesisUtterance(text));
    };
    menu.append(img, speak);
  }
  // Step 5+8: agent task with approval gate (exposed for chat commands)
  window.zevuAgentTask = async task => {
    try {
      const r = await post('/api/agent/plan', { task });
      toast(r.approval ? 'Plan ready. Approval pending — nothing submitted yet.' : 'Plan ready.');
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
