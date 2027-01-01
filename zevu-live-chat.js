// Zevu live backend connector: real Gemini replies via Render backend.
// No secrets here. If backend sleeps/fails, index.html falls back to local answers.
(function () {
  var API = 'https://zevu-ai-backend.onrender.com';
  window.ZEVU_LIVE_BACKEND = API;
  window.zevuLiveChat = async function (message) {
    var ctl = new AbortController();
    var timer = setTimeout(function () { ctl.abort(); }, 45000);
    try {
      var res = await fetch(API + '/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: 'siva', message: String(message || '') }),
        signal: ctl.signal
      });
      var d = await res.json().catch(function () { return {}; });
      if (!res.ok || d.provider === 'mock') return '';
      return String(d.reply || '').trim();
    } catch (e) { return ''; } finally { clearTimeout(timer); }
  };
  // Warm up free Render instance so first chat is faster.
  try { fetch(API + '/health').catch(function () {}); } catch (e) {}
})();
