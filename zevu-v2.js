/* Zevu AI v2.3 — reference background: dark top, blue gradient bottom, spark hero */
(function(){
const css=document.createElement('style');css.textContent=`
body{background:#05070d!important}
body::before{content:'';position:fixed;inset:0;z-index:-2;background:radial-gradient(1100px 620px at 50% 118%,#2f7bffcc,transparent 62%),radial-gradient(760px 420px at 88% 104%,#00c2ff66,transparent 60%),linear-gradient(180deg,#04060c 0%,#070b18 34%,#0a1430 54%,#0c2a7a 74%,#1248d8 90%,#1a5cff 100%);animation:zv2bg 12s ease-in-out infinite alternate}
body::after{content:'';position:fixed;inset:auto 0 0 0;height:46vh;z-index:-1;pointer-events:none;background:linear-gradient(180deg,transparent,#1a5cff2e 55%,#2f7bff40);filter:blur(2px)}
@keyframes zv2bg{from{filter:brightness(1) saturate(1)}to{filter:brightness(1.12) saturate(1.18)}}
.main{background:transparent!important}
.side{background:rgba(4,6,12,.72)!important;backdrop-filter:blur(16px);border-right-color:#ffffff14!important}
.hero{padding-top:4vh}
.hero h1{font-family:Inter,system-ui,sans-serif!important;font-weight:650!important;letter-spacing:-.02em;color:#fff;text-shadow:0 4px 34px #1a5cff66}
.hero p{color:#c7d6ff!important}
.zv2spark{display:block;width:58px;height:58px;object-fit:contain;margin:6px auto 14px;filter:drop-shadow(0 0 18px #38bdf8aa) drop-shadow(0 0 34px #f472b666);animation:zv2float 2.6s ease-in-out infinite}
@keyframes zv2float{50%{transform:translateY(-7px) rotate(6deg) scale(1.06)}}
.orbitwrap{transform:scale(.88);margin-bottom:2px}
.card,.tile{background:rgba(10,16,34,.58)!important;border-color:#ffffff24!important;backdrop-filter:blur(14px)}
.card:hover,.tile:hover{border-color:#38bdf8!important;box-shadow:0 10px 34px #1248d855}
.pill,.invitepill,.statuspill,.namepill{background:rgba(10,16,34,.62)!important;border-color:#ffffff26!important;backdrop-filter:blur(12px)}
.comp{background:linear-gradient(transparent,rgba(10,32,96,.55) 38%,rgba(18,72,216,.72))!important}
.box{background:rgba(8,12,26,.78)!important;border-color:#ffffff2e!important;backdrop-filter:blur(18px);box-shadow:0 14px 44px #000a,0 0 0 1px #38bdf822}
.tabs{background:rgba(5,10,28,.78)!important;border-top-color:#ffffff1c!important}
.bubble{background:rgba(16,28,62,.72)!important}
@media(prefers-reduced-motion:reduce){body::before,.zv2spark{animation:none}}
.zv2badge{position:fixed;right:12px;bottom:86px;z-index:40;background:#ffffff14;border:1px solid #ffffff2a;color:#e9e9f2;border-radius:999px;padding:5px 11px;font-size:11px;backdrop-filter:blur(8px)}
.zv2chips{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin:14px auto 4px;max-width:760px;padding:0 14px}
.zv2chips button{background:#ffffff12;border:1px solid #ffffff26;color:#eee;border-radius:999px;padding:8px 13px;font-size:12.5px;cursor:pointer}
.zv2chips button{background:rgba(8,14,32,.66);backdrop-filter:blur(10px)}.zv2chips button:hover{background:#1248d8aa;border-color:#38bdf8}`;
document.head.appendChild(css);
const badge=document.createElement('div');badge.className='zv2badge';badge.textContent='Zevu AI v2.3 · checking live status…';document.body.appendChild(badge);
fetch('https://zevu-ai.onrender.com/health').then(r=>r.json()).then(h=>{
 const conn=(h.connectors||[]).filter(c=>c.status&&c.status!=='not_configured').length;
 badge.textContent='Zevu AI v2.3 · '+(h.aiConfigured?'Gemini live ✓':'AI key pending')+' · worker '+(h.browserWorkerConfigured?'live ✓':'pending')+' · connectors '+conn+' connected';
 window.ZevuHealth=h;
}).catch(()=>{badge.textContent='Zevu AI v2.3 · backend waking up…';});
function chips(){
 const home=document.querySelector('#home');if(!home||home.querySelector('.zv2chips'))return;
 const wrap=document.createElement('div');wrap.className='zv2chips';
 ['Apply for a job TCS Data Scientist','LinkedIn post about Zevu AI','LinkedIn message reply','Mail reply draft','Instagram post about AI','WhatsApp message draft','✦ Task loop: apply TCS'].forEach(t=>{
  const b=document.createElement('button');b.textContent=t;b.onclick=()=>{if(t.startsWith('✦'))return runTask('Apply for a job TCS Data Scientist',['gmail','drive']);const i=document.querySelector('#input');if(i){i.value=t;i.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('#send')?.click();}};wrap.appendChild(b);});
 home.appendChild(wrap);
}
new MutationObserver(chips).observe(document.body,{childList:true,subtree:true});chips();

// Task-loop approval card: status + model_used/fallback + hash + Approve/Cancel
const API='https://zevu-ai.onrender.com';
async function runTask(goal,connected){
 const old=document.querySelector('.zv2task');if(old)old.remove();
 const card=document.createElement('div');card.className='zv2task';
 card.style.cssText='position:fixed;right:12px;bottom:126px;z-index:60;width:min(420px,92vw);background:#111318ee;color:#e6e8ee;border:1px solid #7c3aed88;border-radius:14px;padding:14px;font-size:13px;backdrop-filter:blur(10px);max-height:70vh;overflow:auto';
 card.innerHTML='<b>Zevu Task</b> · running…';document.body.appendChild(card);
 try{
  const r=await fetch(API+'/v1/tasks',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({user_id:'siva_01',user_goal:goal,connected_apps:connected||['gmail','drive']})});
  const t=await r.json();if(!r.ok)throw new Error(t.error||('HTTP '+r.status));
  const esc=x=>String(x||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const render=(task,note)=>{card.innerHTML=
   '<div style="display:flex;justify-content:space-between;gap:8px"><b>Zevu Task · '+esc(task.status.replace(/_/g,' '))+'</b><span style="color:#a5b4fc">'+esc(task.provider_used)+'/'+esc(task.model_used)+(task.fallback_used?' · fallback':'')+'</span></div>'
   +'<div style="color:#94a3b8;margin:4px 0">'+esc(task.risk_level)+' · attempts: '+task.attempts.map(a=>esc(a.provider)+':'+esc(a.status)).join(' → ')+'</div>'
   +(task.draft_preview?'<div><b>'+esc(task.draft_preview.connector)+'</b>'+(task.draft_preview.payload.subject?' · '+esc(task.draft_preview.payload.subject):'')+'<pre style="white-space:pre-wrap;background:#0f1116;padding:10px;border-radius:8px;max-height:180px;overflow:auto">'+esc(task.draft_preview.payload.body)+'</pre><div style="color:#64748b;font-family:monospace;font-size:11px">Hash: '+esc(task.draft_preview.confirmation_hash.slice(0,24))+'…</div></div>':'<pre style="white-space:pre-wrap">'+esc(task.output_text)+'</pre>')
   +(note?'<div style="color:#6ee7b7;margin-top:6px">'+esc(note)+'</div>':'')
   +'<div style="display:flex;gap:8px;margin-top:10px">'
   +(task.status==='awaiting_approval'?'<button data-a="approve" style="flex:1;background:#10b981;border:0;border-radius:8px;padding:9px;font-weight:700;cursor:pointer">Approve &amp; Commit</button><button data-a="cancel" style="background:#272b36;color:#eee;border:1px solid #3f4656;border-radius:8px;padding:9px 14px;cursor:pointer">Cancel</button>':'')
   +(task.commit_result&&task.commit_result.open_url?'<button data-a="open" style="flex:1;background:#7c3aed;color:#fff;border:0;border-radius:8px;padding:9px;cursor:pointer">Open official site</button>':'')
   +'<button data-a="close" style="background:transparent;color:#94a3b8;border:0;cursor:pointer">✕</button></div>';
   card.querySelectorAll('button').forEach(b=>b.onclick=async()=>{
     if(b.dataset.a==='close')return card.remove();
     if(b.dataset.a==='open')return window.open(task.commit_result.open_url,'_blank');
     const rr=await fetch(API+'/v1/tasks/'+task.task_id+'/approve',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({user_id:'siva_01',confirmation_hash:task.draft_preview.confirmation_hash,decision:b.dataset.a})});
     const tt=await rr.json();if(!rr.ok)return render(task,tt.error);
     render(tt,tt.status==='completed'?'✓ Approved (idempotent) — nothing double-sent.':tt.status==='cancelled'?'Cancelled — nothing submitted.':'');
   });};
  render(t,t.status==='needs_connector'?'Connect the app to send directly — draft ready to copy.':'');
 }catch(e){card.innerHTML='<b>Zevu Task</b> · '+String(e.message||e)+' <button onclick="this.parentElement.remove()" style="float:right;background:none;border:0;color:#94a3b8;cursor:pointer">✕</button>';}
}
window.ZevuTasks={run:runTask};
window.ZevuVersion='2.2.0';
})();
