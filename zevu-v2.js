/* Zevu AI v2.1 — trending background, live status, command hints */
(function(){
const css=document.createElement('style');css.textContent=`
body::before{content:'';position:fixed;inset:0;z-index:-2;background:radial-gradient(900px 500px at 85% -10%,#7c3aed55,transparent 60%),radial-gradient(800px 500px at -10% 90%,#06b6d444,transparent 60%),radial-gradient(600px 400px at 50% 110%,#ec489933,transparent 60%),#0b0b10;animation:zv2bg 14s ease-in-out infinite alternate}
@keyframes zv2bg{from{filter:hue-rotate(0deg) brightness(1)}to{filter:hue-rotate(35deg) brightness(1.15)}}
.zv2badge{position:fixed;right:12px;bottom:86px;z-index:40;background:#ffffff14;border:1px solid #ffffff2a;color:#e9e9f2;border-radius:999px;padding:5px 11px;font-size:11px;backdrop-filter:blur(8px)}
.zv2chips{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin:14px auto 4px;max-width:760px;padding:0 14px}
.zv2chips button{background:#ffffff12;border:1px solid #ffffff26;color:#eee;border-radius:999px;padding:8px 13px;font-size:12.5px;cursor:pointer}
.zv2chips button:hover{background:#7c3aed66}`;
document.head.appendChild(css);
const badge=document.createElement('div');badge.className='zv2badge';badge.textContent='Zevu AI v2.1 · checking live status…';document.body.appendChild(badge);
fetch('https://zevu-ai.onrender.com/health').then(r=>r.json()).then(h=>{
 const conn=(h.connectors||[]).filter(c=>c.status&&c.status!=='not_configured').length;
 badge.textContent='Zevu AI v2.1 · '+(h.aiConfigured?'Gemini live ✓':'AI key pending')+' · worker '+(h.browserWorkerConfigured?'live ✓':'pending')+' · connectors '+conn+' connected';
 window.ZevuHealth=h;
}).catch(()=>{badge.textContent='Zevu AI v2.1 · backend waking up…';});
function chips(){
 const home=document.querySelector('#home');if(!home||home.querySelector('.zv2chips'))return;
 const wrap=document.createElement('div');wrap.className='zv2chips';
 ['Apply for a job TCS Data Scientist','LinkedIn post about Zevu AI','LinkedIn message reply','Mail reply draft','Instagram post about AI','WhatsApp message draft'].forEach(t=>{
  const b=document.createElement('button');b.textContent=t;b.onclick=()=>{const i=document.querySelector('#input');if(i){i.value=t;i.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('#send')?.click();}};wrap.appendChild(b);});
 home.appendChild(wrap);
}
new MutationObserver(chips).observe(document.body,{childList:true,subtree:true});chips();
window.ZevuVersion='2.1.0';
})();
