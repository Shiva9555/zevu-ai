/* Zevu AI v2.2 — trending background, live status, command hints */
(function(){
const css=document.createElement('style');css.textContent=`
body::before{content:'';position:fixed;inset:0;z-index:-2;background:radial-gradient(900px 500px at 85% -10%,#7c3aed55,transparent 60%),radial-gradient(800px 500px at -10% 90%,#06b6d444,transparent 60%),radial-gradient(600px 400px at 50% 110%,#ec489933,transparent 60%),#0b0b10;animation:zv2bg 14s ease-in-out infinite alternate}
@keyframes zv2bg{from{filter:hue-rotate(0deg) brightness(1)}to{filter:hue-rotate(35deg) brightness(1.15)}}
.zv2badge{position:fixed;right:12px;bottom:86px;z-index:40;background:#ffffff14;border:1px solid #ffffff2a;color:#e9e9f2;border-radius:999px;padding:5px 11px;font-size:11px;backdrop-filter:blur(8px)}
.zv2chips{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin:14px auto 4px;max-width:760px;padding:0 14px}
.zv2chips button{background:#ffffff12;border:1px solid #ffffff26;color:#eee;border-radius:999px;padding:8px 13px;font-size:12.5px;cursor:pointer}
.zv2chips button:hover{background:#7c3aed66}`;
document.head.appendChild(css);
const badge=document.createElement('div');badge.className='zv2badge';badge.textContent='Zevu AI v2.2 · checking live status…';document.body.appendChild(badge);
fetch('https://zevu-ai.onrender.com/health').then(r=>r.json()).then(h=>{
 const conn=(h.connectors||[]).filter(c=>c.status&&c.status!=='not_configured').length;
 badge.textContent='Zevu AI v2.2 · '+(h.aiConfigured?'Gemini live ✓':'AI key pending')+' · worker '+(h.browserWorkerConfigured?'live ✓':'pending')+' · connectors '+conn+' connected';
 window.ZevuHealth=h;
}).catch(()=>{badge.textContent='Zevu AI v2.2 · backend waking up…';});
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
