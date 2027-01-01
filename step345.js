// Steps 3/4/5 connector: live model status, proof log, voice/image helpers.
(function () {
  const api = (localStorage.getItem('zevu_api') || 'https://zevu-ai.onrender.com').replace(/\/$/, '');
  const read = () => { try { return JSON.parse(localStorage.getItem('zevu_proof_log') || '[]'); } catch { return []; } };
  window.zevuProof = (action, detail, url) => {
    const log = read();
    log.unshift({ action, detail, url: url || '', at: new Date().toISOString(), submittedByZevu: false });
    localStorage.setItem('zevu_proof_log', JSON.stringify(log.slice(0, 100)));
    return log[0];
  };
  window.zevuProofLog = read;

  // Step 3: show honest live/connect status in the model menu.
  fetch(api + '/api/health').then(r => r.json()).then(h => {
    window.zevuModels = h.models || {};
    const menu = document.getElementById('modelMenu');
    if (!menu) return;
    const note = document.createElement('div');
    note.className = 'hd';
    note.textContent = 'Gemini ' + (h.models?.gemini ? '✓ live' : 'not connected') +
      ' · Claude ' + (h.models?.claude ? '✓ live' : 'key pending') +
      ' · ChatGPT ' + (h.models?.chatgpt ? '✓ live' : 'key pending');
    menu.prepend(note);
  }).catch(() => {});

  // Step 5: proof-log viewer in the + menu.
  const menu = document.getElementById('plusMenu');
  if (menu && !document.getElementById('zevuProofBtn')) {
    const b = document.createElement('button');
    b.id = 'zevuProofBtn'; b.textContent = '🧾 Proof log';
    b.onclick = () => {
      const log = read();
      alert(log.length ? log.slice(0, 10).map(x =>
        `${new Date(x.at).toLocaleString()} — ${x.action}: ${x.detail}`).join('\n') :
        'No proof yet. Approve a post/job and it will appear here. Zevu never submits without you.');
    };
    menu.appendChild(b);
  }
})();
