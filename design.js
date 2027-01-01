// Zevu A-Z Muse-style design: sidebar tabs, Jaddo center, bottom pill, connectors/settings
(function(){
const DEFAULT_BACKEND='https://zevu-ai.onrender.com';
function fixBackendUrl(v){
 const raw=String(v||'').trim().replace(/\/+$/,'');
 if(!raw)return{url:DEFAULT_BACKEND,fixed:true,reason:'empty'};
 let u;try{u=new URL(/^https?:\/\//i.test(raw)?raw:'https://'+raw);}catch(e){return{url:DEFAULT_BACKEND,fixed:true,reason:'invalid'};}
 if(/(^|\.)github\.io$/i.test(u.hostname))return{url:DEFAULT_BACKEND,fixed:true,reason:'github.io is the frontend, not backend'};
 if(!/^https?:$/.test(u.protocol))return{url:DEFAULT_BACKEND,fixed:true,reason:'invalid'};
 return{url:u.origin,fixed:u.origin!==raw,reason:u.origin!==raw?'cleaned':''};
}
if(typeof module!=='undefined'&&module.exports)module.exports={fixBackendUrl,DEFAULT_BACKEND};
if(typeof document==='undefined')return;
// Auto-fix a previously saved wrong URL (e.g. github.io frontend) on load
try{const cur=localStorage.getItem('zevu_backend');const f=fixBackendUrl(cur);if(cur!==f.url)localStorage.setItem('zevu_backend',f.url);}catch(e){}
const css=document.createElement('style');css.textContent=`
.side{border-right:1px solid #ffffff14;background:#171717}
.side button.active,.side button.on{background:#ffffff1a!important;color:#fff}
.hero,#home{text-align:center;margin-inline:auto}
nav[aria-label="Main"]{position:fixed!important;left:50%!important;transform:translateX(-50%);bottom:14px!important;z-index:90;width:min(620px,94vw)!important;display:flex!important;gap:4px;overflow-x:auto;padding:7px!important;border:1px solid #ffffff26;border-radius:999px;background:rgba(28,28,28,.88)!important;backdrop-filter:blur(18px);box-shadow:0 16px 50px #0009;scrollbar-width:none}
nav[aria-label="Main"] button{flex:1 0 auto;border-radius:999px!important;padding:8px 10px!important;font-size:12px!important;white-space:nowrap}
body{padding-bottom:86px}.comp{margin-bottom:74px}
.zv-modal{position:fixed;inset:0;z-index:200;background:#000a;display:none;align-items:center;justify-content:center;padding:18px}
.zv-modal.open{display:flex}.zv-card{width:min(560px,100%);max-height:86vh;overflow:auto;background:#222;border:1px solid #ffffff22;border-radius:24px;padding:22px;color:#f5f0e8;font-family:system-ui}
.zv-row{display:flex;justify-content:space-between;align-items:center;gap:14px;padding:14px 0;border-top:1px solid #ffffff14}
.zv-btn{border:0;border-radius:999px;padding:9px 16px;background:#f5f0e8;color:#191919;font-weight:700;cursor:pointer}.zv-btn.off{background:#ffffff1a;color:#fff}
.zv-card input{width:100%;box-sizing:border-box;padding:12px;border-radius:12px;border:1px solid #ffffff2a;background:#171717;color:#fff;margin:8px 0}
`;document.head.appendChild(css);
const modal=document.createElement('div');modal.className='zv-modal';
const conns=[['Gmail','Read and draft mail','https://mail.google.com'],['Google Drive','Files and docs','https://drive.google.com'],['Calendar','Events and reminders','https://calendar.google.com'],['Instagram','Posts and messages','https://www.instagram.com'],['WhatsApp','Messages and sharing','https://web.whatsapp.com'],['LinkedIn','Jobs and posts','https://www.linkedin.com'],['GitHub','Repos, issues and code','https://github.com']];
modal.innerHTML='<div class="zv-card"><div style="display:flex;justify-content:space-between;align-items:center"><h2 id="zvTitle">Connectors</h2><button class="zv-btn off" id="zvClose">Close</button></div><p id="zvSub" style="opacity:.75"></p><div id="zvBody"></div></div>';
document.body.appendChild(modal);
const $=s=>modal.querySelector(s);
function open(kind){
 $('#zvTitle').textContent=kind==='settings'?'Settings':'Connectors';
 $('#zvSub').textContent=kind==='settings'?'Backend and preferences for Zevu.':'Connect opens the official site. Sign-in stays there — Zevu never sees or shows your password. Not connected inside Zevu until backend OAuth is set up.';
 if(kind==='settings'){
  $('#zvBody').innerHTML='<div class="zv-row"><div><b>👤 KURUVA SIVA</b><div style="opacity:.7;font-size:13px">Zevu Plus ₹199/month · ₹499/3m · ₹899/6m · ₹1,499/year</div></div><span>Free</span></div><div class="zv-row"><div><b>🔒 Secure password</b><div style="opacity:.7;font-size:13px">Passwords are never shown. Sign-in only on official sites / secure vault.</div></div></div><label>Render backend URL<input id="zvBackend" placeholder="https://zevu-ai.onrender.com" value="'+fixBackendUrl(localStorage.getItem('zevu_backend')).url+'"></label><button class="zv-btn" id="zvSave">Save</button> <button class="zv-btn off" id="zvTest">Test /api/health</button><p id="zvStatus"></p>';
  const applyFix=()=>{const f=fixBackendUrl($('#zvBackend').value);$('#zvBackend').value=f.url;try{localStorage.setItem('zevu_backend',f.url);}catch(e){}return f;};
  $('#zvSave').onclick=()=>{const f=applyFix();$('#zvStatus').textContent=f.fixed?'Auto-fixed ('+f.reason+') — saved '+f.url:'Saved '+f.url;};
  $('#zvTest').onclick=async()=>{const f=applyFix();const base=f.url;$('#zvStatus').textContent=(f.fixed?'Auto-fixed ('+f.reason+'). ':'')+'Checking '+base+'/api/health ...';try{const r=await fetch(base+'/api/health');const t=await r.text();let d=null;try{d=JSON.parse(t);}catch(e){} $('#zvStatus').textContent=d&&d.ok?('Backend live ✓ Gemini '+(d.aiConfigured?'on':'off')+' · worker '+(d.browserWorker&&d.browserWorker.reachable?'live':'pending')):('Backend: '+r.status+' — not healthy yet, wait for Render deploy.');}catch(e){$('#zvStatus').textContent='Not reachable yet — Render free instance waking up, retry in 50s.';}};
 }else{
  $('#zvBody').innerHTML=conns.map(c=>'<div class="zv-row"><div><b>'+c[0]+'</b><div style="opacity:.7;font-size:13px">'+c[1]+' · Not connected in Zevu yet</div></div><a class="zv-btn off" style="text-decoration:none" target="_blank" rel="noopener" href="'+c[2]+'">Connect</a></div>').join('');
 }
 modal.classList.add('open');
}
$('#zvClose').onclick=()=>modal.classList.remove('open');
modal.addEventListener('click',e=>{if(e.target===modal)modal.classList.remove('open');});
window.zevuOpen=open;
function wire(){const nav=document.querySelector('nav[aria-label="Main"]');if(nav&&!nav.querySelector('[data-zv-pill]')){[['Connect','connectors'],['Backend','settings']].forEach(x=>{const b=document.createElement('button');b.textContent=x[0];b.dataset.zvPill=1;b.onclick=()=>open(x[1]);nav.appendChild(b);});}}
wire();setTimeout(wire,800);setTimeout(wire,2000);
})();
