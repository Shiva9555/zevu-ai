/* Zevu AI v3.1 Generative — browser panel, connectors, apply inline: dark top, blue gradient bottom, spark hero */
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
const badge=document.createElement('div');badge.className='zv2badge';badge.textContent='Zevu AI v3.2 · checking live status…';document.body.appendChild(badge);
fetch('https://zevu-ai.onrender.com/health').then(r=>r.json()).then(h=>{
 const conn=(h.connectors||[]).filter(c=>c.status&&c.status!=='not_configured').length;
 badge.dataset.live='Zevu AI v3.2 · Model: '+(localStorage.getItem('zevu_model')||'Zevu Spark')+' · '+(h.aiConfigured?'Gemini live ✓':'AI key pending')+' · worker '+(h.browserWorkerConfigured?'live ✓':'pending')+' · connectors '+conn+' connected';badge.textContent=badge.dataset.live;
 window.ZevuHealth=h;
}).catch(()=>{badge.textContent='Zevu AI v3.2 · backend waking up…';});
function chips(){
 const home=document.querySelector('#home');if(!home||home.querySelector('.zv2chips'))return;
 const wrap=document.createElement('div');wrap.className='zv2chips';
 ['Apply for a job TCS Data Scientist','LinkedIn post about Zevu AI','LinkedIn message reply','Mail reply draft','Instagram post about AI','WhatsApp message draft','✦ Task loop: apply TCS'].forEach(t=>{
  const b=document.createElement('button');b.textContent=t;b.onclick=()=>{if(t.startsWith('✦'))return runTask('Apply for a job TCS Data Scientist',[]);const i=document.querySelector('#input');if(i){i.value=t;i.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('#send')?.click();}};wrap.appendChild(b);});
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
  const r=await fetch(API+'/v1/tasks',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({user_id:'siva_01',user_goal:goal,connected_apps:connected||[]})});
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

// ---- v3 Browser panel: live status + connectors connect + apply inline ----
const panelCss=document.createElement('style');panelCss.textContent=`
.zv3btn{position:fixed;right:12px;bottom:126px;z-index:55;background:linear-gradient(135deg,#1248d8,#7c3aed);color:#fff;border:1px solid #ffffff44;border-radius:999px;padding:10px 16px;font-weight:700;cursor:pointer;box-shadow:0 10px 30px #1248d866}
.zv3panel{position:fixed;right:12px;top:76px;bottom:180px;z-index:56;width:min(380px,94vw);overflow:auto;background:rgba(8,12,28,.92);border:1px solid #38bdf855;border-radius:20px;padding:16px;color:#eef2ff;backdrop-filter:blur(18px);box-shadow:0 24px 60px #000c;display:none}
.zv3panel.open{display:block;animation:zv3in .25s ease}@keyframes zv3in{from{transform:translateX(24px);opacity:0}}
.zv3panel h3{margin:0 0 4px;font-size:18px}.zv3panel p{color:#aebadd;font-size:12.5px;margin:0 0 12px;line-height:1.5}
.zv3row{display:flex;align-items:center;gap:10px;padding:10px;border:1px solid #ffffff1c;border-radius:14px;margin:8px 0;background:#ffffff08}
.zv3row b{font-size:13.5px}.zv3row small{display:block;color:#93a4cf;font-size:11.5px}
.zv3dot{width:9px;height:9px;border-radius:50%;background:#f59e0b;flex:0 0 9px}.zv3dot.on{background:#22c55e;box-shadow:0 0 10px #22c55e}
.zv3row button{margin-left:auto;background:#1248d8;color:#fff;border:0;border-radius:999px;padding:7px 12px;font-weight:700;font-size:12px;cursor:pointer;white-space:nowrap}
.zv3row button:disabled{background:#334155;cursor:default}
.zv3apply{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}
.zv3apply input{background:#0b1226;color:#fff;border:1px solid #ffffff2a;border-radius:12px;padding:10px;font:inherit;font-size:13px;min-width:0}
.zv3apply button{grid-column:1/-1;background:linear-gradient(135deg,#f472b6,#7c3aed);color:#fff;border:0;border-radius:12px;padding:11px;font-weight:800;cursor:pointer}
.zv3x{float:right;background:none;border:0;color:#aebadd;font-size:18px;cursor:pointer}`;
document.head.appendChild(panelCss);
const API3='https://zevu-ai.onrender.com';
const pbtn=document.createElement('button');pbtn.className='zv3btn';pbtn.textContent='🌐 Browser';pbtn.setAttribute('aria-label','Open Zevu browser panel');
const panel=document.createElement('aside');panel.className='zv3panel';panel.setAttribute('aria-label','Zevu browser panel');
panel.innerHTML='<button class="zv3x" aria-label="Close panel">✕</button><h3>🌐 Zevu Browser</h3><p>Live status check chesthunna…</p>';
document.body.append(pbtn,panel);
pbtn.onclick=()=>{panel.classList.toggle('open');if(panel.classList.contains('open'))refreshPanel();};
panel.querySelector('.zv3x').onclick=()=>panel.classList.remove('open');
const CONN3=[['gmail','✉️ Gmail'],['drive','📁 Drive'],['calendar','📅 Calendar'],['instagram','📸 Instagram'],['linkedin','💼 LinkedIn'],['whatsapp','💬 WhatsApp'],['github','🐙 GitHub']];
async function refreshPanel(){
 panel.querySelector('p').textContent='Live status check chesthunna…';
 let h=null;try{h=await (await fetch(API3+'/health')).json();window.ZevuHealth=h;}catch(e){}
 const st={};(h&&h.connectors||[]).forEach(c=>st[c.id]=c.status);
 const row=(on,name,sub,btn)=>'<div class="zv3row"><span class="zv3dot'+(on?' on':'')+'"></span><div><b>'+name+'</b><small>'+sub+'</small></div>'+(btn||'')+'</div>';
 panel.innerHTML='<button class="zv3x" aria-label="Close panel">✕</button><h3>🌐 Zevu Browser v3.2</h3><p>'+(h?'Backend live · '+(h.aiConfigured?'Gemini ✓':'AI key pending')+' · worker '+(h.browserWorkerConfigured?'live ✓':'pending'):'Backend waking up… refresh chey.')+'<br>Direct post/send ki connector connect kavali — draft + approval eppudu untundi.</p>'
  +row(!!(h&&h.aiConfigured),'✦ Gemini AI',h&&h.aiConfigured?'Live replies working':'Key pending')
  +row(!!(h&&h.browserWorkerConfigured),'🌐 Browser worker',h&&h.browserWorkerConfigured?'Live · reachable':'Pending')
  +CONN3.map(([id,name])=>{const s=st[id]||'not_configured';const on=s!=='not_configured';
    return row(on,name,on?s.replace(/_/g,' '):'Keys pending — connect cheyyalante setup kavali',
      '<button data-conn="'+id+'" '+(on?'':'disabled title="OAuth keys Render lo save cheyyali"')+'>'+(on?'Connect':'Keys pending')+'</button>');}).join('')
  +'<h3 style="margin-top:16px">💼 Apply inline</h3><div class="zv3apply"><input id="zv3co" placeholder="Company (TCS)"><input id="zv3role" placeholder="Role (Data Scientist)"><button id="zv3go">Draft application →</button></div>'
  +'<div class="zv3row" style="margin-top:12px"><div><b>↻ Refresh status</b><small>Health malli check chey</small></div><button id="zv3ref">Refresh</button></div>';
 panel.querySelector('.zv3x').onclick=()=>panel.classList.remove('open');
 panel.querySelector('#zv3ref').onclick=refreshPanel;
 panel.querySelectorAll('[data-conn]').forEach(b=>b.onclick=()=>window.open(API3+'/api/connectors/'+b.dataset.conn+'/start','_blank','noopener'));
 panel.querySelector('#zv3go').onclick=()=>{const co=panel.querySelector('#zv3co').value.trim()||'TCS',role=panel.querySelector('#zv3role').value.trim()||'Data Scientist';
   panel.classList.remove('open');
   if(window.ZevuAgent&&window.ZevuAgent.runCommand)window.ZevuAgent.runCommand('Apply for a job '+co+' '+role);};
}
window.ZevuBrowser={open:()=>{panel.classList.add('open');refreshPanel();},refresh:refreshPanel};

window.ZevuTasks={run:runTask};
window.ZevuVersion='3.1.0';
})();
