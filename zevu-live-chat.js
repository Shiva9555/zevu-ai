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
// Apply Job + Social Post with approval card (draft -> approve/reject, never fake)
(function(){
  var API=window.ZEVU_LIVE_BACKEND||'https://zevu-ai-backend.onrender.com';
  async function post(path,body){var r=await fetch(API+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});return r.json();}
  window.zevuApprovalCard=function(draft,approvePath){
    var card=document.createElement('div');
    card.style.cssText='position:fixed;inset:auto 12px 150px 12px;z-index:10000;background:#fff;color:#111;border-radius:16px;padding:16px;box-shadow:0 10px 40px rgba(0,0,0,.35);font-family:sans-serif';
    card.innerHTML='<b>Approval card</b><pre style="white-space:pre-wrap;max-height:220px;overflow:auto">'+JSON.stringify(draft.payload,null,2)+'</pre><small>SHA-256: '+draft.hash+'</small><div style="display:flex;gap:8px;margin-top:10px"><button id="za-ok" style="flex:1;padding:12px;border:0;border-radius:10px;background:#0f766e;color:#fff;font-weight:700">Approve</button><button id="za-no" style="flex:1;padding:12px;border:0;border-radius:10px;background:#b91c1c;color:#fff;font-weight:700">Reject</button></div>';
    document.body.appendChild(card);
    card.querySelector('#za-no').onclick=async function(){await post('/drafts/'+draft.id+'/reject',{}).catch(function(){});card.remove();alert('Rejected. Nothing sent.');};
    card.querySelector('#za-ok').onclick=async function(){var out=await post(approvePath,{draft_id:draft.id,hash:draft.hash});card.remove();alert(JSON.stringify(out.result||out,null,2));};
  };
  function add(){
    if(document.getElementById('zevu-actions'))return;
    var d=document.createElement('div');d.id='zevu-actions';
    d.style.cssText='position:fixed;left:12px;bottom:84px;z-index:9999;display:flex;gap:8px;flex-wrap:wrap;max-width:70vw';
    d.innerHTML='<button id="za-job" style="padding:10px 14px;border-radius:999px;border:0;background:#7c3aed;color:#fff;font-weight:700">Apply Job</button><button id="za-li" style="padding:10px 14px;border-radius:999px;border:0;background:#0a66c2;color:#fff;font-weight:700">Create LinkedIn Post</button><button id="za-soc" style="padding:10px 14px;border-radius:999px;border:0;background:#db2777;color:#fff;font-weight:700">Social Post</button>';
    document.body.appendChild(d);
    d.querySelector('#za-job').onclick=async function(){var c=prompt('Company');if(!c)return;var r=prompt('Role','Data Scientist Fresher');var u=prompt('Apply URL (optional)')||'';var out=await post('/jobs/apply/draft',{user_id:'siva',company:c,role:r,apply_url:u});window.zevuApprovalCard(out.draft,'/jobs/apply/approve');};
    d.querySelector('#za-li').onclick=async function(){var t=prompt('Post topic/text');if(!t)return;var out=await post('/social/post/draft',{user_id:'siva',platform:'linkedin',text:t});window.zevuApprovalCard(out.draft,'/social/post/approve');};
    d.querySelector('#za-soc').onclick=async function(){var p=prompt('Platform: linkedin/instagram/facebook/threads/x/youtube','instagram');var t=prompt('Post text');if(!t)return;var out=await post('/social/post/draft',{user_id:'siva',platform:p,text:t});if(out.draft)window.zevuApprovalCard(out.draft,'/social/post/approve');else alert(JSON.stringify(out));};
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',add);else add();
})();
