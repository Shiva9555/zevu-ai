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
    d.style.cssText='position:fixed;left:50%;transform:translateX(-50%);bottom:84px;z-index:9999;display:flex;gap:8px;flex-wrap:wrap;justify-content:center;max-width:96vw;overflow-x:auto;padding:4px';
    var B='padding:10px 14px;border-radius:999px;border:0;color:#fff;font-weight:700;white-space:nowrap;flex:0 0 auto';
    d.innerHTML='<button id="za-job" style="'+B+';background:#7c3aed">Apply Job</button><button id="za-li" style="'+B+';background:#0a66c2">Create LinkedIn Post</button><button id="za-soc" style="'+B+';background:#db2777">Social Post</button><button id="zevu-google" style="'+B+';background:#0f766e">Connect Google</button><button id="zevu-browse" style="'+B+';background:#1e3a5f">Browse</button>';
    document.body.appendChild(d);
    d.querySelector('#za-job').onclick=async function(){var c=prompt('Company');if(!c)return;var r=prompt('Role','Data Scientist Fresher');var u=prompt('Apply URL (optional)')||'';var out=await post('/jobs/apply/draft',{user_id:'siva',company:c,role:r,apply_url:u});window.zevuApprovalCard(out.draft,'/jobs/apply/approve');};
    d.querySelector('#za-li').onclick=async function(){var t=prompt('Post topic/text');if(!t)return;var out=await post('/social/post/draft',{user_id:'siva',platform:'linkedin',text:t});window.zevuApprovalCard(out.draft,'/social/post/approve');};
    d.querySelector('#za-soc').onclick=async function(){var p=prompt('Platform: linkedin/instagram/facebook/threads/x/youtube','instagram');var t=prompt('Post text');if(!t)return;var out=await post('/social/post/draft',{user_id:'siva',platform:p,text:t});if(out.draft)window.zevuApprovalCard(out.draft,'/social/post/approve');else alert(JSON.stringify(out));};
    d.querySelector('#zevu-google').onclick=window.zevuConnectGoogle;
    d.querySelector('#zevu-browse').onclick=async function(){var url=prompt('Paste website link');if(!url)return;var out=await window.zevuBrowse(url);alert(out.ok?((out.title||'Page')+'\n\n'+(out.summary||'')):'Could not open page');};
    if(new URLSearchParams(location.search).get('connected')==='google')alert('Google connected');
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',add);else add();
})();
