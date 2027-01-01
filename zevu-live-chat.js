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
  window.zevuConnectGoogle = function(){ window.location.href = API + '/auth/google/start?user_id=siva'; };
  window.zevuBrowse = async function(url){
    var r = await fetch(API + '/browse?url=' + encodeURIComponent(url));
    return r.json().catch(function(){ return {ok:false}; });
  };
  function addButtons(){
    if(document.getElementById('zevu-tools')) return;
    var d=document.createElement('div'); d.id='zevu-tools';
    d.style.cssText='position:fixed;right:12px;bottom:84px;z-index:9999;display:flex;gap:8px';
    d.innerHTML='<button id="zevu-google" style="padding:10px 14px;border-radius:999px;border:0;background:#0f766e;color:#fff;font-weight:700">Connect Google</button><button id="zevu-browse" style="padding:10px 14px;border-radius:999px;border:0;background:#1e3a5f;color:#fff;font-weight:700">Browse</button>';
    document.body.appendChild(d);
    document.getElementById('zevu-google').onclick=window.zevuConnectGoogle;
    document.getElementById('zevu-browse').onclick=async function(){
      var url=prompt('Paste website link'); if(!url) return;
      var out=await window.zevuBrowse(url);
      alert(out.ok ? ((out.title||'Page')+'\n\n'+(out.summary||'')) : 'Could not open page');
    };
    if(new URLSearchParams(location.search).get('connected')==='google') alert('Google connected');
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',addButtons); else addButtons();
  // Warm up free Render instance so first chat is faster.
  try { fetch(API + '/health').catch(function () {}); } catch (e) {}
})();
