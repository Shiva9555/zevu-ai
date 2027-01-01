/* Zevu agent layer: Muse-style home, connectors, voice, code fix, agent actions. */
(function(){
'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const store=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}};
const save=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
let voiceTurn=false, spokenFor=null, speakTimer=null;

/* ---- Muse-style polish + Jaddo picture centered on home ---- */
const css=document.createElement('style');
css.textContent=`
body{background:#262624}.main{background:#262624}.side{background:#1f1e1d}
.hero{padding-top:4vh;text-align:center}
.hero .mark{width:132px!important;height:132px!important;margin:0 auto 14px!important;border-radius:36px!important;background:linear-gradient(145deg,#f4e8d8,#e8a184)!important;box-shadow:0 18px 44px #0008;display:grid;place-items:center;overflow:hidden}
.hero .mark svg{width:118px!important;height:118px!important}
.hero h1 svg{display:none!important}
.hero h1{font-family:Georgia,'Times New Roman',serif;font-weight:500;letter-spacing:-.01em}
.jaddo-cap{text-align:center;color:#c9b8a3;font-size:13px;margin:-6px 0 18px;letter-spacing:.14em;text-transform:uppercase}
.box{background:#30302e!important;border:1px solid #45443f!important;border-radius:24px!important;box-shadow:0 10px 34px #0006}
.agentbar{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin:22px auto 4px;max-width:820px}
.agentbar button{background:#30302e;color:#f0eadf;border:1px solid #4a463d;border-radius:999px;padding:11px 18px;font-size:14.5px;font-weight:600;cursor:pointer;transition:.15s}
.agentbar button:hover{border-color:#d97757;transform:translateY(-1px);background:#38352f}
.agent-note{text-align:center;color:#9a958a;font-size:12.5px;margin:10px 0 0}
.zevu-modal{position:fixed;inset:0;background:#000a;z-index:90;display:grid;place-items:center;padding:18px}
.zevu-card{background:#2b2a27;border:1px solid #4a463d;border-radius:22px;max-width:560px;width:100%;max-height:88dvh;overflow:auto;padding:24px;color:#f0eadf;box-shadow:0 24px 70px #000c}
.zevu-card h2{font-family:Georgia,serif;font-weight:500;margin:0 0 6px;font-size:26px}
.zevu-card p{color:#b8b2a6;font-size:13.5px;line-height:1.55}
.zevu-card label{display:block;font-size:13px;font-weight:700;margin:14px 0 6px}
.zevu-card input,.zevu-card textarea,.zevu-card select{width:100%;background:#1f1e1d;color:#f0eadf;border:1px solid #4a463d;border-radius:12px;padding:11px 12px;font:inherit;font-size:14.5px}
.zevu-row{display:flex;gap:10px;flex-wrap:wrap;margin-top:18px}
.zevu-row button,.zevu-row a{background:#d97757;color:#1c1713;border:0;border-radius:999px;padding:11px 18px;font-weight:700;cursor:pointer;text-decoration:none;font-size:14px}
.zevu-row .ghost{background:transparent;color:#f0eadf;border:1px solid #5a554b}
.zevu-out{white-space:pre-wrap;background:#1f1e1d;border:1px solid #45443f;border-radius:14px;padding:14px;margin-top:16px;font-size:14px;line-height:1.6;display:none}
.zevu-toast{position:fixed;left:50%;bottom:96px;transform:translateX(-50%);background:#f0eadf;color:#262624;padding:11px 18px;border-radius:999px;font-weight:700;font-size:14px;z-index:99;box-shadow:0 12px 34px #0008}
`;
document.head.appendChild(css);
function toast(msg){const t=document.createElement('div');t.className='zevu-toast';t.textContent=msg;document.body.appendChild(t);setTimeout(()=>t.remove(),3200)}

function homePolish(){
  const hero=$('.hero'); if(!hero||hero.dataset.agent)return; hero.dataset.agent='1';
  const cap=document.createElement('div');cap.className='jaddo-cap';cap.textContent='Jaddo · your Zevu companion';
  const h1=hero.querySelector('h1'); if(h1)h1.after(cap);
  const bar=document.createElement('div');bar.className='agentbar';bar.setAttribute('aria-label','Agent actions');
  [['＋ Create project','project'],['💼 Apply for a job','job'],['✍️ Draft a post','post'],['🗄️ Fix SQL error','sql'],['☕ Fix Java error','java']].forEach(([label,kind])=>{
    const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>agentAction(kind);bar.appendChild(b);
  });
  const note=document.createElement('p');note.className='agent-note';
  note.textContent='Agent actions prepare drafts for your review — nothing is submitted without you.';
  hero.after(bar,note);
}

/* ---- Agent actions: create project / job apply / post draft ---- */
function modal(title,sub,fields,onSave,saveLabel){
  document.querySelector('.zevu-modal')?.remove();
  const m=document.createElement('div');m.className='zevu-modal';
  m.innerHTML='<div class="zevu-card" role="dialog" aria-label="'+esc(title)+'"><h2>'+esc(title)+'</h2><p>'+esc(sub)+'</p>'+fields+
   '<div class="zevu-out"></div><div class="zevu-row"><button class="save">'+esc(saveLabel)+'</button><button class="ghost close">Close</button></div></div>';
  document.body.appendChild(m);
  m.querySelector('.close').onclick=()=>m.remove();
  m.addEventListener('click',e=>{if(e.target===m)m.remove()});
  m.querySelector('.save').onclick=()=>onSave(m);
  m.querySelector('input,textarea,select')?.focus();
  return m;
}
function showOut(m,text){const o=m.querySelector('.zevu-out');o.style.display='block';o.textContent=text;return o}
function agentAction(kind){
  if(kind==='sql'||kind==='java'){
    const input=$('#input'); if(!input)return;
    input.value=(kind==='sql'?'Fix SQL: SELECT * FORM users WHERE id == 1':'Fix Java: public class Main { public static void main(String[] args) { System.out.printIn("Hello") } }');
    input.dispatchEvent(new Event('input',{bubbles:true})); input.focus();
    toast('Edit the '+(kind==='sql'?'SQL':'Java')+' code, then press send — Zevu will fix it.'); return;
  }
  if(kind==='project'){
    modal('Create project','Zevu saves the project on this device and drafts a starter plan.',
     '<label>Project name</label><input id="z-name" placeholder="e.g. Portfolio website"><label>Goal</label><textarea id="z-goal" rows="3" placeholder="What should this project achieve?"></textarea>',
     m=>{const name=m.querySelector('#z-name').value.trim(),goal=m.querySelector('#z-goal').value.trim();
       if(!name)return toast('Give the project a name first.');
       const all=store('zevu_projects',[]);const plan='Project: '+name+'\nGoal: '+(goal||'—')+'\n\nStarter plan:\n1. Define the first small version.\n2. Set up the workspace and files.\n3. Build the core feature.\n4. Test, polish, and share.';
       all.unshift({name,goal,plan,at:Date.now()});save('zevu_projects',all);
       showOut(m,'✅ Project created and saved.\n\n'+plan);toast('Project created: '+name);},'Create project');
  }
  if(kind==='job'){
    modal('Apply for a job','Zevu drafts your application for review. It never submits anything for you.',
     '<label>Job title</label><input id="z-role" placeholder="e.g. Java Developer"><label>Company</label><input id="z-co" placeholder="Company name"><label>Your strengths</label><textarea id="z-sk" rows="3" placeholder="e.g. Java, SQL, Spring Boot"></textarea>',
     m=>{const role=m.querySelector('#z-role').value.trim(),co=m.querySelector('#z-co').value.trim(),sk=m.querySelector('#z-sk').value.trim();
       if(!role)return toast('Enter the job title first.');
       const draft='Application draft — '+role+(co?' at '+co:'')+'\n\nDear Hiring Team,\nI am excited to apply for the '+role+' role'+(co?' at '+co:'')+'. My strengths include '+(sk||'a strong willingness to learn and build')+'. I would welcome the chance to discuss how I can contribute.\n\nThank you for your time.';
       const all=store('zevu_applications',[]);all.unshift({role,co,sk,draft,at:Date.now()});save('zevu_applications',all);
       const o=showOut(m,'✅ Application draft saved. Review it, then apply on the job site yourself.\n\n'+draft);
       const row=m.querySelector('.zevu-row');
       const a=document.createElement('a');a.textContent='Open LinkedIn Jobs';a.target='_blank';a.rel='noopener';
       a.href='https://www.linkedin.com/jobs/search/?keywords='+encodeURIComponent(role);row.appendChild(a);
       const c=document.createElement('button');c.className='ghost';c.textContent='Copy draft';
       c.onclick=()=>navigator.clipboard?.writeText(draft).then(()=>toast('Draft copied.'));row.appendChild(c);},'Draft application');
  }
  if(kind==='post'){
    modal('Draft a post','Zevu saves the draft on this device so you can review and post it yourself.',
     '<label>Platform</label><select id="z-plat"><option>LinkedIn</option><option>Instagram</option><option>WhatsApp</option></select><label>Topic</label><input id="z-topic" placeholder="What is the post about?"><label>Draft</label><textarea id="z-body" rows="5" placeholder="Write or generate your post…"></textarea>',
     m=>{const plat=m.querySelector('#z-plat').value,topic=m.querySelector('#z-topic').value.trim();let body=m.querySelector('#z-body').value.trim();
       if(!body&&topic)body='Excited to share: '+topic+' 🚀\n\nLearning, building, and growing one step at a time.\n\n#BuildInPublic #ZevuAI';
       if(!body)return toast('Add a topic or write the draft first.');
       m.querySelector('#z-body').value=body;
       const all=store('zevu_post_drafts',[]);all.unshift({plat,topic,body,at:Date.now()});save('zevu_post_drafts',all);
       showOut(m,'✅ '+plat+' draft saved for your review.\n\n'+body);
       const row=m.querySelector('.zevu-row');const c=document.createElement('button');c.className='ghost';c.textContent='Copy draft';
       c.onclick=()=>navigator.clipboard?.writeText(body).then(()=>toast('Draft copied.'));row.appendChild(c);},'Save draft');
  }
}

/* ---- Connectors: Gmail, Drive, Calendar, Instagram, LinkedIn, WhatsApp, Zomato, Swiggy ---- */
const EXTRA=[['instagram','📸','Instagram','Draft captions and review posts before publishing.'],
 ['linkedin','💼','LinkedIn','Draft posts and job applications for your review.'],
 ['whatsapp','💬','WhatsApp','Draft messages you can review before sending.'],
 ['zomato','🍽️','Zomato','Find restaurants and prepare an order for your approval.'],
 ['swiggy','🛵','Swiggy','Find food and prepare an order for your approval.']];
function connectors(){
  $$('.modal').forEach(modalEl=>{
    if(!/connectors/i.test(modalEl.textContent)||modalEl.dataset.agentConn)return;
    const rows=$$('.setrow').filter(r=>modalEl.contains(r)); if(!rows.length)return;
    modalEl.dataset.agentConn='1';
    const state=store('zevu_connectors',{});
    EXTRA.forEach(([key,icon,name,desc])=>{
      if(modalEl.textContent.includes(name))return;
      const row=document.createElement('div');row.className='setrow';
      row.innerHTML='<div><b>'+icon+' '+name+'</b><span>'+desc+' Sign-in is asked only when you use it.</span></div>';
      const sw=document.createElement('button');sw.className='switch'+(state[key]?' on':'');sw.setAttribute('aria-label',name+' connector');
      sw.onclick=()=>{const s=store('zevu_connectors',{});s[key]=!s[key];save('zevu_connectors',s);sw.classList.toggle('on',!!s[key]);toast(name+(s[key]?' connector on.':' connector off.'))};
      row.appendChild(sw);rows[rows.length-1].after(row);
    });
  });
}

/* ---- Fix SQL / Java code errors ---- */
function fixSQL(code){
  const notes=[];let c=code;
  const rep=(re,to,note)=>{if(re.test(c)){c=c.replace(re,to);notes.push(note)}};
  rep(/\bFORM\b/gi,'FROM','Corrected FORM → FROM.');
  rep(/\bSELEC\b/gi,'SELECT','Corrected SELEC → SELECT.');
  rep(/\bWHER\b/gi,'WHERE','Corrected WHER → WHERE.');
  rep(/==/g,'=','SQL compares with a single = , not ==.');
  rep(/\bAND\s+AND\b/gi,'AND','Removed a duplicated AND.');
  if(!/;\s*$/.test(c.trim())){c=c.trim()+';';notes.push('Added the missing semicolon at the end.');}
  return {code:c,notes};
}
function fixJava(code){
  const notes=[];let c=code;
  if(/printIn/.test(c)){c=c.replace(/printIn/g,'println');notes.push('Corrected printIn → println (lowercase L).');}
  if(/system\.out/.test(c)){c=c.replace(/system\.out/g,'System.out');notes.push('Capitalized System.out.');}
  if(/string\[\]\s*args/.test(c)){c=c.replace(/string\[\]\s*args/g,'String[] args');notes.push('Capitalized String[] args.');}
  c=c.split('\n').map(line=>{
    const t=line.trim();
    if(t&&!/[{;}]$/.test(t)&&/^(System\.out|return|int |String |double |boolean |var )/.test(t)){notes.push('Added a missing semicolon: '+t);return line+';'}
    return line;
  }).join('\n');
  const open=(c.match(/{/g)||[]).length, close=(c.match(/}/g)||[]).length;
  if(open>close){c+='\n'+'}'.repeat(open-close);notes.push('Added '+(open-close)+' missing closing brace(s).');}
  return {code:c,notes};
}
function renderFix(prompt,kind,code){
  const home=$('#home'); if(home)home.style.display='none';
  const msgs=$('#msgs'); if(!msgs)return;
  const me=document.createElement('div');me.className='row me';me.innerHTML='<div class="bubble">'+esc(prompt)+'</div>';msgs.appendChild(me);
  const fixed=kind==='sql'?fixSQL(code):fixJava(code);
  const row=document.createElement('div');row.className='row';
  row.innerHTML='<div class="ava"><img src="jaddo-avatar.webp" alt="Jaddo" style="width:100%;height:100%;object-fit:cover;border-radius:50%"></div><div class="ans"><p>Here is your corrected '+(kind==='sql'?'SQL':'Java')+':</p><pre>'+esc(fixed.code)+'</pre><p><b>What was wrong</b></p><ul>'+(fixed.notes.length?fixed.notes.map(n=>'<li>'+esc(n)+'</li>').join(''):'<li>No common syntax error found — check table/column names (SQL) or class and variable names (Java), and paste the exact error message for a deeper fix.</li>')+'</ul></div>';
  msgs.appendChild(row);row.scrollIntoView({behavior:'smooth',block:'end'});
  if(voiceTurn)speak(row.querySelector('.ans').innerText);
}
function maybeFix(){
  const input=$('#input'); if(!input)return false;
  const text=input.value.trim();
  const m=text.match(/^fix\s+(sql|java)\s*[:\-]?\s*([\s\S]+)$/i);
  if(!m)return false;
  input.value='';input.dispatchEvent(new Event('input',{bubbles:true}));
  renderFix(text,m[1].toLowerCase(),m[2].trim());return true;
}
document.addEventListener('click',e=>{if(e.target.closest('#send')&&maybeFix()){e.preventDefault();e.stopImmediatePropagation();}},true);
document.addEventListener('keydown',e=>{
  if(e.target.id==='input'&&e.key==='Enter'&&!e.shiftKey&&maybeFix()){e.preventDefault();e.stopImmediatePropagation();}
},true);

/* ---- Voice: auto-send the question, then speak the answer ---- */
function speak(text){
  if(!('speechSynthesis' in window)||!text)return;
  const clean=text.replace(/https?:\/\/\S+/g,'').slice(0,600);
  speechSynthesis.cancel();
  const u=new SpeechSynthesisUtterance(clean);u.lang='en-IN';u.rate=1;speechSynthesis.speak(u);
}
function watchAnswer(){
  const msgs=$('#msgs'); if(!msgs)return;
  new MutationObserver(()=>{
    if(!voiceTurn)return;
    const answers=$$('#msgs .ans');const last=answers[answers.length-1];
    if(!last||last.querySelector('.typing'))return;
    const text=last.innerText.trim(); if(text.length<2)return;
    clearTimeout(speakTimer);
    speakTimer=setTimeout(()=>{if(spokenFor!==text){spokenFor=text;voiceTurn=false;speak(text);}},1400);
  }).observe(msgs,{childList:true,subtree:true,characterData:true});
}
function voice(){
  const mic=$('#mic'); if(!mic||mic.dataset.agentVoice)return; mic.dataset.agentVoice='1';
  mic.title='Speak — Zevu auto-sends and speaks the answer';
  mic.addEventListener('click',e=>{
    const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
    if(!SR){toast('Voice input is not supported in this browser.');return;}
    e.preventDefault();e.stopImmediatePropagation();
    const input=$('#input');const rec=new SR();rec.lang='en-IN';rec.interimResults=true;rec.continuous=false;
    let finalText='';mic.classList.add('listening');toast('Listening… speak now.');
    rec.onresult=ev=>{let interim='';for(const r of ev.results){if(r.isFinal)finalText+=r[0].transcript;else interim+=r[0].transcript}
      if(input){input.value=(finalText||interim).trim();input.dispatchEvent(new Event('input',{bubbles:true}));}};
    rec.onerror=()=>toast('Could not hear that — please try again.');
    rec.onend=()=>{mic.classList.remove('listening');const q=(finalText||input?.value||'').trim();
      if(!q)return;voiceTurn=true;spokenFor=null;
      if(input){input.value=q;input.dispatchEvent(new Event('input',{bubbles:true}));}
      toast('Sending your voice question…');
      if(!maybeFix())setTimeout(()=>$('#send')?.click(),150);};
    try{rec.start()}catch(err){toast('Microphone could not start.');}
  },true);
}

function init(){homePolish();connectors();voice();}
new MutationObserver(()=>init()).observe(document.body,{childList:true,subtree:true});
init();watchAnswer();
window.ZevuAgent={agentAction,fixSQL,fixJava,connectors:EXTRA.map(x=>x[2])};
})();

/* Voice override: speed.js intercepts #mic first, so replace it with our own button.
   Speaking auto-sends the question; the answer is then spoken aloud. */
(function(){
  var old=document.querySelector('#mic'); if(!old||document.querySelector('#voiceMic'))return;
  var mic=old.cloneNode(true); mic.id='voiceMic'; mic.title='Speak — Zevu auto-sends and speaks the answer';
  mic.setAttribute('aria-label','Voice input, auto-send and spoken answer'); old.replaceWith(mic);
  var voiceTurn=false,spoken='',timer=null;
  function speak(t){ if(window.__zevuSpeak){window.__zevuSpeak(t);return;}
    if(!('speechSynthesis' in window))return; speechSynthesis.cancel();
    var u=new SpeechSynthesisUtterance(String(t).slice(0,600)); u.lang='en-IN'; speechSynthesis.speak(u); }
  var msgs=document.querySelector('#msgs');
  if(msgs)new MutationObserver(function(){
    if(!voiceTurn)return;
    var all=msgs.querySelectorAll('.ans'),last=all[all.length-1];
    if(!last||last.querySelector('.typing'))return;
    var text=last.innerText.trim(); if(text.length<2)return;
    clearTimeout(timer); timer=setTimeout(function(){ if(spoken!==text){spoken=text;voiceTurn=false;speak(text);} },1400);
  }).observe(msgs,{childList:true,subtree:true,characterData:true});
  mic.addEventListener('click',function(){
    var SR=window.SpeechRecognition||window.webkitSpeechRecognition;
    var input=document.querySelector('#input');
    if(!SR){ if(input){input.value='Voice input is not supported in this browser. Please type instead.';} return; }
    var rec=new SR(); rec.lang='en-IN'; rec.interimResults=true; rec.continuous=false;
    var finalText=''; mic.textContent='⏹️';
    rec.onresult=function(ev){ var interim=''; for(var i=0;i<ev.results.length;i++){ var r=ev.results[i]; if(r.isFinal)finalText+=r[0].transcript; else interim+=r[0].transcript; }
      if(input){input.value=(finalText||interim).trim(); input.dispatchEvent(new Event('input',{bubbles:true}));} };
    rec.onerror=function(){ mic.textContent='🎤'; };
    rec.onend=function(){ mic.textContent='🎤'; var q=(finalText||(input?input.value:'')).trim(); if(!q||!input)return;
      voiceTurn=true; spoken=''; input.value=q; input.dispatchEvent(new Event('input',{bubbles:true}));
      setTimeout(function(){ var send=document.querySelector('#send'); if(send)send.click(); },150); };
    try{rec.start();}catch(e){mic.textContent='🎤';}
  });
})();

/* Connectors patch: add Instagram, LinkedIn, WhatsApp, Zomato, Swiggy in jaddo.js row format. */
(function(){
  var EXTRA=[['instagram','📸','Instagram','Draft captions and review posts before publishing'],
   ['linkedin','💼','LinkedIn','Draft posts and job applications for your review'],
   ['whatsapp','💬','WhatsApp','Draft messages you can review before sending'],
   ['zomato','🍽️','Zomato','Find restaurants and prepare an order for approval'],
   ['swiggy','🛵','Swiggy','Find food and prepare an order for approval']];
  function add(){
    document.querySelectorAll('.j-modal').forEach(function(m){
      if(!/Connectors/.test(m.textContent)||m.dataset.agentConn2)return;
      var rows=m.querySelectorAll('.j-row'); if(!rows.length)return;
      m.dataset.agentConn2='1';
      var state={}; try{state=JSON.parse(localStorage.getItem('zevu_connectors')||'{}')}catch(e){}
      EXTRA.forEach(function(x){
        if(m.textContent.indexOf(x[2])>-1)return;
        var row=document.createElement('div'); row.className='j-row';
        row.innerHTML='<span class="ic">'+x[1]+'</span><div class="grow"><b>'+x[2]+'</b><small>'+x[3]+'. Sign-in is asked only when you use it.</small></div>';
        var sw=document.createElement('button'); sw.className='j-switch'+(state[x[0]]?' on':'');
        sw.setAttribute('aria-label','Toggle '+x[2]); sw.dataset.sw=x[0];
        sw.onclick=function(){ var s={}; try{s=JSON.parse(localStorage.getItem('zevu_connectors')||'{}')}catch(e){}
          s[x[0]]=!s[x[0]]; localStorage.setItem('zevu_connectors',JSON.stringify(s)); sw.classList.toggle('on',!!s[x[0]]); };
        row.appendChild(sw);
        var done=[].find.call(m.querySelectorAll('button'),function(b){return b.textContent.trim()==='Done'});
        if(done)done.before(row); else m.appendChild(row);
      });
    });
  }
  new MutationObserver(add).observe(document.body,{childList:true,subtree:true}); add();
})();

/* Code-fix patch: speed.js intercepts #send first, so use our own Send button.
   'Fix SQL: ...' / 'Fix Java: ...' are fixed locally; anything else uses the normal send. */
(function(){
  var orig=document.querySelector('#send'); if(!orig||document.querySelector('#agentSend'))return;
  var btn=orig.cloneNode(true); btn.id='agentSend'; btn.disabled=false;
  orig.style.display='none'; orig.after(btn);
  function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
  btn.addEventListener('click',function(){
    var input=document.querySelector('#input'); var text=input?input.value.trim():'';
    var m=text.match(/^fix\s+(sql|java)\s*[:\-]?\s*([\s\S]+)$/i);
    if(!m||!window.ZevuAgent){ orig.click(); return; }
    var kind=m[1].toLowerCase();
    var fixed=kind==='sql'?window.ZevuAgent.fixSQL(m[2].trim()):window.ZevuAgent.fixJava(m[2].trim());
    input.value=''; input.dispatchEvent(new Event('input',{bubbles:true}));
    var home=document.querySelector('#home'); if(home)home.style.display='none';
    var msgs=document.querySelector('#msgs'); if(!msgs)return; msgs.style.display='flex';
    var me=document.createElement('div'); me.className='row me';
    me.innerHTML='<div class="bubble">'+esc(text)+'</div>'; msgs.appendChild(me);
    var row=document.createElement('div'); row.className='row';
    row.innerHTML='<div class="ava"><img src="jaddo-avatar.webp" alt="Jaddo" style="width:100%;height:100%;object-fit:cover;border-radius:50%"></div><div class="ans"><p>Here is your corrected '+(kind==='sql'?'SQL':'Java')+':</p><pre>'+esc(fixed.code)+'</pre><p><b>What was wrong</b></p><ul>'+(fixed.notes.length?fixed.notes.map(function(n){return '<li>'+esc(n)+'</li>'}).join(''):'<li>No common syntax error found — paste the exact error message for a deeper fix.</li>')+'</ul></div>';
    msgs.appendChild(row); row.scrollIntoView({behavior:'smooth',block:'end'});
  });
  /* Voice auto-send clicks #send; route it through the same logic. */
  var input2=document.querySelector('#input');
  if(input2)input2.addEventListener('keydown',function(e){
    if(e.key==='Enter'&&!e.shiftKey&&/^fix\s+(sql|java)\b/i.test(input2.value.trim())){
      e.preventDefault(); e.stopImmediatePropagation(); btn.click();
    }
  },true);
})();

/* Java: add semicolon after println(...) before a closing brace. */
(function(){ if(!window.ZevuAgent||window.ZevuAgent._javaWrapped)return; window.ZevuAgent._javaWrapped=true;
  var orig=window.ZevuAgent.fixJava;
  window.ZevuAgent.fixJava=function(code){ var r=orig(code);
    if(/println\([^)]*\)\s*}/.test(r.code)){ r.code=r.code.replace(/(println\([^)]*\))\s*}/g,'$1; }'); r.notes.push('Added the missing semicolon after println(...).'); }
    return r; };
})();
