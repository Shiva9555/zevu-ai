// Zevu A-Z Muse-style design layer: sidebar tabs, Jaddo center, bottom pill nav, connectors/settings
(function(){
const css=document.createElement('style');css.textContent=`
.side{border-right:1px solid #ffffff14;background:#171717}
.side .tabs button,.side nav button{border-radius:12px}
.side button.active,.side button.on{background:#ffffff1a!important;color:#fff}
.hero,#home{text-align:center;margin-inline:auto}
nav[aria-label="Main"]{position:fixed!important;left:50%!important;transform:translateX(-50%);bottom:14px!important;z-index:90;width:min(620px,94vw)!important;display:flex!important;gap:4px;overflow-x:auto;padding:7px!important;border:1px solid #ffffff26;border-radius:999px;background:rgba(28,28,28,.88)!important;backdrop-filter:blur(18px);box-shadow:0 16px 50px #0009;scrollbar-width:none}
nav[aria-label="Main"] button{flex:1 0 auto;border-radius:999px!important;padding:8px 10px!important;font-size:12px!important;white-space:nowrap}
nav[aria-label="Main"] button.active,nav[aria-label="Main"] button.on{background:#f5f0e8!important;color:#191919!important}
body{padding-bottom:86px}.comp{margin-bottom:74px}
.zv-modal{position:fixed;inset:0;z-index:200;background:#000a;display:none;align-items:center;justify-content:center;padding:18px}
.zv-modal.open{display:flex}.zv-card{width:min(560px,100%);max-height:86vh;overflow:auto;background:#222;border:1px solid #ffffff22;border-radius:24px;padding:22px;color:#f5f0e8;font-family:system-ui}
.zv-card h2{margin:0 0 6px;font-size:24px}.zv-row{display:flex;justify-content:space-between;align-items:center;gap:14px;padding:14px 0;border-top:1px solid #ffffff14}
.zv-btn{border:0;border-radius:999px;padding:9px 16px;background:#f5f0e8;color:#191919;font-weight:700;cursor:pointer}.zv-btn.off{background:#ffffff1a;color:#fff}
.zv-card input{width:100%;box-sizing:border-box;padding:12px;border-radius:12px;border:1px solid #ffffff2a;background:#171717;color:#fff;margin:8px 0}
@media(max-width:760px){nav[aria-label="Main"] button{font-size:11px!important;padding:8px 7px!important}}
`;document.head.appendChild(css);
const modal=document.createElement('div');modal.className='zv-modal';modal.id='zvModal';
const conns=[['GitHub','Repos, issues and code'],['Gmail','Read and draft mail'],['Google Drive','Files and docs'],['Calendar','Events and reminders'],['WhatsApp','Messages and sharing']];
modal.innerHTML='<div class="zv-card"><div style="display:flex;justify-content:space-between;align-items:center"><h2 id="zvTitle">Connectors</h2><button class="zv-btn off" id="zvClose">Close</button></div><p id="zvSub" style="opacity:.75"></p><div id="zvBody"></div></div>';
document.body.appendChild(modal);
const $=s=>modal.querySelector(s);
function open(kind){
 $('#zvTitle').textContent=kind==='settings'?'Settings':'Connectors';
 $('#zvSub').textContent=kind==='settings'?'Backend and preferences for Zevu.':'Connect tools so Jaddo can help with your work. Toggles are saved on this device; real OAuth is handled by the backend.';
 if(kind==='settings'){
  $('#zvBody').innerHTML='<label>Render backend URL<input id="zvBackend" placeholder="https://zevu-ai.onrender.com" value="'+(localStorage.getItem('zevu_backend')||'')+'"></label><button class="zv-btn" id="zvSave">Save</button> <button class="zv-btn off" id="zvTest">Test /api/health</button><p id="zvStatus"></p><div class="zv-row"><span>Theme</span><button class="zv-btn off" id="zvTheme">Toggle dark / darker</button></div>';
  $('#zvSave').onclick=()=>{localStorage.setItem('zevu_backend',$('#zvBackend').value.trim().replace(/\/$/,''));$('#zvStatus').textContent='Saved.';};
  $('#zvTest').onclick=async()=>{const base=($('#zvBackend').value.trim()||location.origin).replace(/\/$/,'');$('#zvStatus').textContent='Checking '+base+'/api/health ...';try{const r=await fetch(base+'/api/health');$('#zvStatus').textContent='Backend: '+r.status+' '+(await r.text()).slice(0,160);}catch(e){$('#zvStatus').textContent='Not reachable yet — deploy on Render first, then paste its URL.';}};
  $('#zvTheme').onclick=()=>{const d=document.body.style.background==='#0d0d0d';document.body.style.background=d?'#212121':'#0d0d0d';};
 }else{
  $('#zvBody').innerHTML=conns.map(c=>{const on=localStorage.getItem('zevu_conn_'+c[0])==='1';return '<div class="zv-row"><div><b>'+c[0]+'</b><div style="opacity:.7;font-size:13px">'+c[1]+'</div></div><button class="zv-btn'+(on?'':' off')+'" data-conn="'+c[0]+'">'+(on?'Connected':'Connect')+'</button></div>';}).join('');
  modal.querySelectorAll('[data-conn]').forEach(b=>b.onclick=()=>{const k='zevu_conn_'+b.dataset.conn,on=localStorage.getItem(k)==='1';localStorage.setItem(k,on?'0':'1');open('connectors');});
 }
 modal.classList.add('open');
}
$('#zvClose').onclick=()=>modal.classList.remove('open');
modal.addEventListener('click',e=>{if(e.target===modal)modal.classList.remove('open');});
window.zevuOpen=open;
// Wire existing sidebar Connectors/Settings + add them to bottom pill
function wire(){
 document.querySelectorAll('button').forEach(b=>{const t=(b.textContent||'').trim();
  if(/Connectors/.test(t)&&!b.dataset.zv){b.dataset.zv=1;b.addEventListener('click',()=>open('connectors'));}
  if(/Settings/.test(t)&&!b.dataset.zv){b.dataset.zv=1;b.addEventListener('click',()=>open('settings'));}});
 const nav=document.querySelector('nav[aria-label="Main"]');
 if(nav&&!nav.querySelector('[data-zv-pill]')){
  [['🔌 Connect','connectors'],['⚙ Settings','settings']].forEach(x=>{const b=document.createElement('button');b.textContent=x[0];b.dataset.zvPill=1;b.onclick=()=>open(x[1]);nav.appendChild(b);});
 }
}
wire();setTimeout(wire,800);setTimeout(wire,2000);
})();
