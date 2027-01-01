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
.zevu-inline{position:relative;background:#2b2a27;border:1px solid #4a463d;border-radius:18px;max-width:640px;width:100%;padding:18px;color:#f0eadf;margin:8px 0}
.zevu-x{position:absolute;top:10px;right:10px;width:34px;height:34px;border-radius:50%;border:1px solid #5a554b;background:transparent;color:#f0eadf;font-size:18px;cursor:pointer;line-height:1}
.zevu-card{background:transparent;border:0;width:100%;padding:0;color:#f0eadf}
.zevu-card h2{font-family:Georgia,serif;font-weight:500;margin:0 0 6px;font-size:26px}
.zevu-card p{color:#b8b2a6;font-size:13.5px;line-height:1.55}
.zevu-card label{display:block;font-size:13px;font-weight:700;margin:14px 0 6px}
.zevu-card input,.zevu-card textarea,.zevu-card select{width:100%;background:#1f1e1d;color:#f0eadf;border:1px solid #4a463d;border-radius:12px;padding:11px 12px;font:inherit;font-size:14.5px}
.zevu-row{display:flex;gap:10px;flex-wrap:wrap;margin-top:18px}
.zevu-row button,.zevu-row a{background:#d97757;color:#1c1713;border:0;border-radius:999px;padding:11px 18px;font-weight:700;cursor:pointer;text-decoration:none;font-size:14px}
.zevu-row .ghost{background:transparent;color:#f0eadf;border:1px solid #5a554b}
.zevu-out{white-space:pre-wrap;background:#1f1e1d;border:1px solid #45443f;border-radius:14px;padding:14px;margin-top:16px;font-size:14px;line-height:1.6;display:none}
.zevu-err{color:#ff9c8a;font-size:13px;font-weight:700;margin-top:10px;display:none}.zevu-history{margin-top:16px}.zevu-history h3{font-size:14px;margin:0 0 8px}.zevu-history div{background:#1f1e1d;border:1px solid #45443f;border-radius:10px;padding:9px 11px;margin:6px 0;font-size:13px;color:#d8d2c6}.scroll{padding-bottom:360px!important;scroll-padding-bottom:360px}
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
function inlineCard(title,sub,fields,onSave,saveLabel){
  const home=$('#home'); if(home)home.style.display='none';
  const msgs=$('#msgs'); if(!msgs)return document.createElement('div');
  msgs.style.display='flex';
  const row=document.createElement('div');row.className='row';
  row.innerHTML='<div class="ava"><img src="jaddo-avatar.webp" alt="Jaddo" style="width:100%;height:100%;object-fit:cover;border-radius:50%"></div><div class="ans" style="flex:1;min-width:0"></div>';
  const m=document.createElement('div');m.className='zevu-inline';
  m.innerHTML='<button type="button" class="zevu-x" aria-label="Close draft">×</button><div class="zevu-card" aria-label="'+esc(title)+'"><h2>'+esc(title)+'</h2><p>'+esc(sub)+'</p>'+fields+
   '<div class="zevu-out"></div><div class="zevu-row"><button class="save">'+esc(saveLabel)+'</button></div></div>';
  row.querySelector('.ans').appendChild(m);msgs.appendChild(row);
  m.querySelector('.zevu-x').onclick=()=>row.remove();
  m.querySelector('.save').onclick=()=>onSave(m);
  row.scrollIntoView({behavior:'smooth',block:'end'});
  return m;
}
function showOut(m,text){const o=m.querySelector('.zevu-out');o.style.display='block';o.textContent=text;return o}
/* ---- Official company careers pages (direct, no Google search/captcha) ---- */
const CAREERS={
 'tcs':'https://www.tcs.com/careers','tata consultancy services':'https://www.tcs.com/careers',
 'infosys':'https://www.infosys.com/careers/','wipro':'https://careers.wipro.com/',
 'accenture':'https://www.accenture.com/in-en/careers','cognizant':'https://careers.cognizant.com/global/en',
 'genpact':'https://www.genpact.com/careers','hcltech':'https://www.hcltech.com/careers','hcl':'https://www.hcltech.com/careers',
 'tech mahindra':'https://careers.techmahindra.com/','capgemini':'https://www.capgemini.com/in-en/careers/',
 'ibm':'https://www.ibm.com/careers','microsoft':'https://careers.microsoft.com/',
 'google':'https://www.google.com/about/careers/applications/','amazon':'https://www.amazon.jobs/en/',
 'deloitte':'https://www2.deloitte.com/in/en/careers.html','ltimindtree':'https://www.ltimindtree.com/careers/','lti':'https://www.ltimindtree.com/careers/',
 'persistent':'https://www.persistent.com/careers/','mphasis':'https://careers.mphasis.com/',
 'zoho':'https://www.zoho.com/careers/','freshworks':'https://www.freshworks.com/company/careers/',
 'flipkart':'https://www.flipkartcareers.com/','swiggy':'https://careers.swiggy.com/','zomato':'https://www.zomato.com/careers',
 'bel':'https://bel-india.in/careers/','bharat electronics':'https://bel-india.in/careers/'
};
function careersUrl(company,role){
  const key=String(company||'').trim().toLowerCase().replace(/\s+(ltd|limited|inc|india|technologies|technology|solutions|pvt|private)\.?$/,'').trim();
  if(CAREERS[key])return{url:CAREERS[key],official:true};
  // Unknown company: DuckDuckGo search (no Google captcha wall)
  return{url:'https://duckduckgo.com/?q='+encodeURIComponent(company+' official careers '+role+' apply'),official:false};
}
function agentAction(kind,opts={}){
  if(kind==='sql'||kind==='java'){
    const input=$('#input'); if(!input)return;
    input.value=(kind==='sql'?'Fix SQL: SELECT * FORM users WHERE id == 1':'Fix Java: public class Main { public static void main(String[] args) { System.out.printIn("Hello") } }');
    input.dispatchEvent(new Event('input',{bubbles:true})); input.focus();
    toast('Edit the '+(kind==='sql'?'SQL':'Java')+' code, then press send — Zevu will fix it.'); return;
  }
  if(kind==='project'){
    inlineCard('Create project','Zevu saves the project on this device and drafts a starter plan.',
     '<label>Project name</label><input id="z-name" placeholder="e.g. Portfolio website"><label>Goal</label><textarea id="z-goal" rows="3" placeholder="What should this project achieve?"></textarea>',
     m=>{const name=m.querySelector('#z-name').value.trim(),goal=m.querySelector('#z-goal').value.trim();
       if(!name)return toast('Give the project a name first.');
       const all=store('zevu_projects',[]);const plan='Project: '+name+'\nGoal: '+(goal||'—')+'\n\nStarter plan:\n1. Define the first small version.\n2. Set up the workspace and files.\n3. Build the core feature.\n4. Test, polish, and share.';
       all.unshift({name,goal,plan,at:Date.now()});save('zevu_projects',all);
       showOut(m,'✅ Project created and saved.\n\n'+plan);toast('Project created: '+name);},'Create project');
  }
  if(kind==='job'){
    const history=store('zevu_applications',[]);
    const histHtml=history.length?'<div class="zevu-history"><h3>Saved applications ('+history.length+')</h3>'+history.slice(0,5).map(a=>'<div><b>'+esc(a.role)+'</b>'+(a.co?' at '+esc(a.co):'')+'<br><small>'+new Date(a.at).toLocaleString()+(a.approved?' · Approved to open careers':' · Draft saved')+'</small></div>').join('')+'</div>':'';
    const m=inlineCard('Apply for a job','Zevu drafts your application for your review. Nothing is submitted without your approval.',
     '<label>Job title *</label><input id="z-role" placeholder="e.g. AI/ML Engineer" autocomplete="off"><label>Company *</label><input id="z-co" placeholder="Company name" autocomplete="off"><label>Your strengths</label><textarea id="z-sk" rows="3">Python, Machine Learning, Generative AI, Data Science, SQL</textarea><div class="zevu-err" role="alert"></div>'+histHtml,
     m=>{
       const roleEl=m.querySelector('#z-role'),coEl=m.querySelector('#z-co'),skEl=m.querySelector('#z-sk'),err=m.querySelector('.zevu-err');
       const role=roleEl.value.trim(),co=coEl.value.trim(),sk=skEl.value.trim()||'Python, Machine Learning, Generative AI, Data Science, SQL';
       const fail=(msg,el)=>{err.textContent=msg;err.style.display='block';el.focus();el.style.borderColor='#ff9c8a';toast(msg);};
       roleEl.style.borderColor='';coEl.style.borderColor='';err.style.display='none';
       if(!role)return fail('Please enter the job title.',roleEl);
       if(!co)return fail('Please enter the company name.',coEl);
       const draft='Dear Hiring Team at '+co+',\n\nI am excited to apply for the '+role+' role at '+co+'. I am Kuruva Siva, an AI/ML Engineer and Data Scientist based in Kurnool, Andhra Pradesh, and an immediate joiner open to relocate to Bengaluru, Hyderabad, Mumbai, or Delhi NCR.\n\nMy strengths include '+sk+'. I hold a B.Tech in Computer Science (Data Science) and am pursuing an M.Tech in CSE. I have NASSCOM Gold certifications in Data Science (98%) and Artificial Intelligence Engineering (85%), completed 8 internships, published research on XGBoost ad-click fraud detection, and built Twiggy Genie, an AI agent and MCP server.\n\nI would welcome the opportunity to discuss how my AI, machine learning, and Python skills can contribute to '+co+'.\n\nThank you for your time and consideration.\n\nSincerely,\nKuruva Siva\nAI/ML Engineer | Data Scientist | GenAI Engineer\nPortfolio: https://shiva9555.github.io/kuruva-siva/\nLinkedIn: https://www.linkedin.com/in/kuruva-siva/\nGitHub: https://github.com/Shiva9555';
       const all=store('zevu_applications',[]);
       const entry={role,co,sk,draft,approved:false,at:Date.now()};
       all.unshift(entry);save('zevu_applications',all.slice(0,50));
       showOut(m,'✅ Cover letter draft saved locally. Review it below.\n\nApproval needed before submit: Zevu will not submit this application. You approve, then submit it yourself on the company site.\n\n'+draft);
       const row=m.querySelector('.zevu-row');
       row.querySelectorAll('.job-action').forEach(x=>x.remove());
       const copy=document.createElement('button');copy.type='button';copy.className='ghost job-action';copy.textContent='Copy draft';
       copy.onclick=async()=>{try{await navigator.clipboard.writeText(draft);toast('Draft copied.');}catch(e){const ta=document.createElement('textarea');ta.value=draft;document.body.appendChild(ta);ta.select();document.execCommand('copy');ta.remove();toast('Draft copied.');}};
       const dl=document.createElement('button');dl.type='button';dl.className='ghost job-action';dl.textContent='Download';
       dl.onclick=()=>{const blob=new Blob([draft],{type:'text/plain;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='Kuruva_Siva_'+co.replace(/[^a-z0-9]+/gi,'_')+'_'+role.replace(/[^a-z0-9]+/gi,'_')+'_Cover_Letter.txt';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('Cover letter downloaded.');};
       const dest=careersUrl(co,role);
       const approve=document.createElement('button');approve.type='button';approve.className='job-action';approve.textContent=dest.official?'Approve & open '+co+' careers (official)':'Approve & find '+co+' careers';
       approve.onclick=()=>{entry.approved=true;entry.approvedAt=Date.now();entry.careersUrl=dest.url;const cur=store('zevu_applications',[]);if(cur[0]&&cur[0].at===entry.at){cur[0]=entry;save('zevu_applications',cur);}window.zevuProof&&window.zevuProof('job_approved',co+' '+role+' approved; opened careers, user submits manually',dest.url);toast(dest.official?'Approved. Opening official '+co+' careers page — submit there yourself.':'Approved. Opening careers search — submit on the official site yourself.');window.open(dest.url,'_blank','noopener');};
       row.append(copy,dl,approve);
       toast('Application draft ready for '+co+'.');
     },'Draft application');
    // Enter in title/company also drafts
    m.querySelectorAll('#z-role,#z-co').forEach(el=>el.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();m.querySelector('.save').click();}}));
    if(opts.role)m.querySelector('#z-role').value=opts.role;
    if(opts.company)m.querySelector('#z-co').value=opts.company;
    if(opts.autoDraft&&opts.role&&opts.company)m.querySelector('.save').click();
  }
  if(kind==='post'){
    const m=inlineCard(opts.title||'Draft a post','Zevu saves the draft on this device so you can review and post it yourself.',
     '<label>Platform</label><select id="z-plat"><option>LinkedIn</option><option>Instagram</option><option>WhatsApp</option><option>Gmail</option><option>Facebook</option><option>X</option><option>YouTube</option></select><label>Topic</label><input id="z-topic" placeholder="What is the post about?"><label>Draft</label><textarea id="z-body" rows="5" placeholder="Write or generate your post…"></textarea>',
     m=>{const plat=m.querySelector('#z-plat').value,topic=m.querySelector('#z-topic').value.trim();let body=m.querySelector('#z-body').value.trim();
       if(!body&&topic)body='Excited to share: '+topic+' 🚀\n\nLearning, building, and growing one step at a time.\n\n#BuildInPublic #ZevuAI';
       if(!body)return toast('Add a topic or write the draft first.');
       m.querySelector('#z-body').value=body;
       const all=store('zevu_post_drafts',[]);all.unshift({plat,topic,body,at:Date.now()});save('zevu_post_drafts',all);
       showOut(m,'✅ '+plat+' draft saved for your review.\n\n'+body);
       const row=m.querySelector('.zevu-row');row.querySelectorAll('.post-action').forEach(x=>x.remove());const c=document.createElement('button');c.className='ghost post-action';c.textContent='Copy draft';
       c.onclick=()=>{const cur=m.querySelector('#z-body').value.trim()||body;navigator.clipboard?.writeText(cur).then(()=>toast('Draft copied — paste it in '+plat+'.'));};row.appendChild(c);
       const dest=(opts.dest&&plat===opts.platform)?opts.dest:plat==='LinkedIn'?'https://www.linkedin.com/feed/':plat==='Instagram'?'https://www.instagram.com/':plat==='Gmail'?'https://mail.google.com/':plat==='Facebook'?'https://www.facebook.com/':plat==='X'?'https://x.com/':plat==='YouTube'?'https://www.youtube.com/':'https://web.whatsapp.com/';
       const ap=document.createElement('button');ap.className='post-action';ap.textContent=(opts.dest&&plat===opts.platform&&opts.approveLabel)?opts.approveLabel:'Approve & open '+plat+' (official)';
       ap.onclick=()=>{const cur=m.querySelector('#z-body').value.trim()||body;navigator.clipboard?.writeText(cur);window.zevuProof&&window.zevuProof('post_approved',plat+' draft approved; opened official site, user posts manually',dest);toast('Approved. Draft copied — paste it in '+plat+' and send/post yourself.');window.open(dest,'_blank','noopener');};
       row.appendChild(ap);window.zevuProof&&window.zevuProof('post_draft',plat+' draft saved for approval',dest);},opts.saveLabel||'Save draft');
    if(opts.platform)m.querySelector('#z-plat').value=opts.platform;
    if(opts.topic)m.querySelector('#z-topic').value=opts.topic;
    if(opts.body)m.querySelector('#z-body').value=opts.body;
    if(opts.autoDraft)m.querySelector('.save').click();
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


/* ---- Chat commands: inline draft cards in chat (no modal) ---- */
const KNOWN_ROLES=['AI/ML Engineer','Machine Learning Engineer','GenAI Engineer','Generative AI Engineer','Data Scientist','Data Analyst','AI Engineer','ML Engineer','Python Developer','Backend Developer','Software Engineer','Full Stack Developer','Frontend Developer','DevOps Engineer','Data Engineer','Business Analyst'];
const titleCase=s=>s.replace(/\b\w/g,c=>c.toUpperCase()).replace(/\bAi\b/g,'AI').replace(/\bMl\b/g,'ML').replace(/\bGenai\b/g,'GenAI');
const OPEN_SITES={
  youtube:['YouTube','https://www.youtube.com/'],linkedin:['LinkedIn','https://www.linkedin.com/feed/'],
  gmail:['Gmail','https://mail.google.com/'],mail:['Gmail','https://mail.google.com/'],email:['Gmail','https://mail.google.com/'],inbox:['Gmail','https://mail.google.com/'],
  instagram:['Instagram','https://www.instagram.com/'],whatsapp:['WhatsApp','https://web.whatsapp.com/'],
  github:['GitHub','https://github.com/'],drive:['Google Drive','https://drive.google.com/'],
  calendar:['Google Calendar','https://calendar.google.com/'],facebook:['Facebook','https://www.facebook.com/'],
  x:['X','https://x.com/'],twitter:['X','https://x.com/'],google:['Google','https://www.google.com/'],
  chatgpt:['ChatGPT','https://chatgpt.com/'],gemini:['Gemini','https://gemini.google.com/'],
  claude:['Claude','https://claude.ai/'],naukri:['Naukri','https://www.naukri.com/'],indeed:['Indeed','https://in.indeed.com/']
};
function parseCommand(raw){
  // Strip jaddo.js enrich prefixes ([Connectors on: ...] etc.) — they used
  // to break command matching and fall through to the connectors text.
  const text=String(raw||'').replace(/^(\[[^\]]*\]\s*)+/,'').trim(); if(!text)return null;
  let q=text.toLowerCase().replace(/\blinked\s+in\b/g,'linkedin').replace(/\bwhats\s+app\b/g,'whatsapp')
    .replace(/\b(opean|opan|opne|oppan|openn)\b/g,'open').replace(/\b(broswer|broser|bowser|brower|browsery|browsry|brosery|browserr|browzer)\b/g,'browser')
    .replace(/\b(youtub|you\s*tube)\b/g,'youtube').replace(/\binsta\b/g,'instagram')
    .replace(/\bwww\./g,'').replace(/\b(youtube|google|linkedin|instagram|whatsapp|github|facebook|naukri|indeed|chatgpt|gemini|claude|gmail|x|twitter)\.(com|in|ai)\b/g,'$1')
    .replace(/[?.!]+$/,'').trim();
  // Conversational/time fillers (incl. voice mishear "yesterday" for
  // "yes today"): "Yesterday open Facebook" must still direct-open.
  q=q.replace(/^(hey\s+)?(sri|sree|shri|jaddo|zevu)[,\s]+/,'')
     .replace(/^((yesterday|today|now|please|pls|bro|yaa|anna|ok|okay|yes|directly|direct\s+ga|ippudu|ippude)[,\s]+)+/,'')
     .replace(/\s+(yesterday|today|now|bro|yaa|please|pls|ippudu)$/,'').trim();
  // Artifact create/open direct (screenshot: "Open and improve this
  // artifact: Landing page" -> "artifact is missing"): build + preview it.
  const artM=q.match(/^(?:open(?:\s+and\s+improve)?|improve|show|create|make|build|generate)\s+(?:this\s+|the\s+|a\s+|an\s+)?artifact\s*:?\s*(.+)$/)
    ||q.match(/^(?:create|make|build|generate|open|show|improve)\s+(?:a\s+|an\s+|the\s+)?(landing page|to-do app|todo app|study notes|poster idea)(?:\s+artifact)?(?:\s+(?:for|about)\s+(.+))?$/)
    ||q.match(/^(landing page|to-do app|todo app|study notes|poster idea)(?:\s+artifact)?(?:\s+(?:create|open|chey|kavali))?$/);
  if(artM){const name=titleCase((artM[1]||'Landing page').trim());return {kind:'artifact',name,topic:(artM[2]||'').trim()};}
  // Strict: normal questions always go to chat, never create a draft card.
  if(/^(explain|what|how|why|when|where|who|which|describe|define|tell me|meaning|difference|complete sense)\b/.test(q))return null;
  // LinkedIn reply/message — explicit command only
  if(/^(please\s+)?((draft|write|create|prepare|give|send|open)\s+(a\s+)?)?linkedin\s+(message\s+|dm\s+)?reply\b/.test(q)||/^(draft|write|create|prepare|give|send)\s+(a\s+)?reply\s+(for|to|on|in)\s+linkedin\b/.test(q)||/^(message|dm)\s+reply\s+(on|in|for|to)\s+linkedin\b/.test(q)||/^reply\s+(on|in|to)\s+linkedin(\s+message)?\b/.test(q)||/^open\s+linkedin\s+(messaging|messages|inbox)\b/.test(q)){
    return {kind:'post',title:'LinkedIn message reply',platform:'LinkedIn',topic:'Message reply',autoDraft:true,saveLabel:'Save reply draft',dest:'https://www.linkedin.com/messaging/',approveLabel:'Approve & open LinkedIn messaging',
      body:'Hi, thank you for reaching out. I am Kuruva Siva, an AI/ML Engineer and Data Scientist, and an immediate joiner. I am interested in the opportunity. Please share the next steps.\n\nPortfolio: https://shiva9555.github.io/kuruva-siva/'};
  }
  // Direct open: "opean youtube", "youtube open chey", "browser open gmail"
  const siteNames=Object.keys(OPEN_SITES).join('|');
  const openM=q.match(new RegExp('^(please\\s+)?(?:(?:open|connect|launch|start)\\s+(?:the\\s+)?(?:browser\\s+)?|browser\\s+open\\s+(?:the\\s+)?)('+siteNames+')\\b'))
    ||q.match(new RegExp('^('+siteNames+')\\s+(?:open|connect)\\b'));
  if(openM){const s=OPEN_SITES[openM[2]||openM[1]];return {kind:'open',platform:s[0],dest:s[1]};}
  // Bare site name: "youtube", "google bro", "linkedin.com" -> direct open
  const bareM=q.match(new RegExp('^('+siteNames+')(\\s+(bro|yaa|please|chey|cheyyi|open))*$'));
  if(bareM){const s=OPEN_SITES[bareM[1]];return {kind:'open',platform:s[0],dest:s[1]};}
  if(/^(please\s+)?((open|show|launch|start)\s+(the\s+)?browser(\s+panel)?|browser\s+(open|panel)|browser)(\s+(chey|cheyyi|bro|yaa|please))?$/.test(q))
    return {kind:'browser',platform:'Zevu Browser'};
  // Check/show my account direct open (screenshot: "Check my Gmail" gave
  // "I cannot check your Gmail"): open the official site, never refuse.
  // "check my gmail for TCS" -> Gmail search for TCS.
  const checkM=q.match(new RegExp('^(?:check|show|see|view|open|launch)\\s+(?:my\\s+|the\\s+)?('+siteNames+')(?:\\s+(?:files|inbox|messages|mails|emails))?(?:\\s+for\\s+(.+))?$'))
    ||q.match(new RegExp('^(?:my\\s+('+siteNames+')|('+siteNames+')\\s+(?:check|open))(?:\\s+(?:chey|cheyyi|bro|yaa|please))?(?:\\s+for\\s+(.+))?$'));
  if(checkM){const site=OPEN_SITES[checkM[1]||checkM[2]];let dest=site[1];
    const searchQ=checkM[3]||(checkM[2]&&!OPEN_SITES[checkM[2]]?checkM[2]:null);
    if(searchQ&&site[0]==='Gmail')dest='https://mail.google.com/mail/u/0/#search/'+encodeURIComponent(searchQ.trim());
    return {kind:'open',platform:site[0],dest};}
  if(/^(?:check|show|see|view|open)\s+(?:my\s+)?(?:inbox|mails|emails)\b/.test(q))
    return {kind:'open',platform:'Gmail',dest:'https://mail.google.com/'};
  // PDF create/download direct: "pdf create chey", "create pdf about
  // data science", "python book pdf", "resume pdf download", "pdf kavali"
  if(/\bpdf\b/.test(q)&&/\b(create|make|generate|download|give|send|chey|cheyyi|kavali|book|file|resume|notes?)\b/.test(q)
     &&!/^(what|how|why|explain|describe|define)\b/.test(q)){
    let topic=(text.match(/\b(?:about|on|for|of)\s+(.+)$/i)||[])[1]||'';
    if(!topic){const m=q.match(/^(.+?)\s+(?:book\s+)?pdf\b/);if(m&&!/^(create|make|generate|download|give|send|please|the|a)$/.test(m[1].trim()))topic=m[1];}
    if(!topic){const m=q.match(/\bpdf\s+(?:about\s+|on\s+|for\s+)?(.+)$/);if(m)topic=m[1];}
    topic=topic.replace(/\b(create|make|generate|download|chey|cheyyi|kavali|please|bro|yaa|file|book|pdf)\b/ig,' ').replace(/\s+/g,' ').trim();
    return {kind:'pdf',topic:topic?titleCase(topic):'Zevu AI Notes'};
  }
  // Mail reply / email draft
  if(/^(please\s+)?((draft|write|create|prepare|send)\s+(a\s+)?)?(mail|email|gmail)\s+(reply|draft)\b/.test(q)||/^(reply|respond)\s+to\s+(this\s+|the\s+)?(mail|email)\b/.test(q)){
    return {kind:'post',title:'Mail reply draft',platform:'Gmail',topic:'Email reply',autoDraft:true,saveLabel:'Save mail draft',
      body:'Hello,\n\nThank you for your email. I am Kuruva Siva, an AI/ML Engineer and Data Scientist, and an immediate joiner. I appreciate the opportunity and I am available for the next steps. Please let me know a suitable time.\n\nBest regards,\nKuruva Siva\nPortfolio: https://shiva9555.github.io/kuruva-siva/'};
  }
  // Instagram / WhatsApp / Facebook / X / YouTube message or post
  if(/^(please\s+)?((draft|write|create|prepare|send|post)\s+(a\s+)?)?(instagram|whatsapp|facebook|x|youtube)\s+(post|caption|message|reply|draft)\b/.test(q)||/^post\s+on\s+(instagram|whatsapp|facebook|x|youtube)\b/.test(q)){
    const platform=/instagram/.test(q)?'Instagram':/facebook/.test(q)?'Facebook':/youtube/.test(q)?'YouTube':/(^|\s)x\s/.test(q)?'X':'WhatsApp';
    let topic=(text.match(/\b(?:about|on|for)\s+(.+)$/i)||[])[1]||'';
    topic=topic.replace(/\b(on\s+)?(instagram|whatsapp|facebook|x|youtube)\b/ig,'').trim();
    if(/^(a\s+)?(facebook\s+|instagram\s+|whatsapp\s+|x\s+|youtube\s+)?post$/i.test(topic))topic='';
    return {kind:'post',title:platform+' draft',platform,topic:topic||'Zevu AI update',autoDraft:true};
  }
  // LinkedIn / generic post
  if(/^(please\s+)?((draft|write|create|prepare)\s+(a\s+)?)?linkedin\s+(post|caption)\b/.test(q)||/^(draft|write|create)\s+(a\s+)?post\b/.test(q)||/^post\s+(on\s+)?(linkedin|instagram|whatsapp)\b/.test(q)){
    const platform=/instagram/.test(q)?'Instagram':/facebook/.test(q)?'Facebook':/whatsapp/.test(q)?'WhatsApp':'LinkedIn';
    let topic=(text.match(/\b(?:about|on|for)\s+(.+)$/i)||[])[1]||'';
    topic=topic.replace(/\b(on\s+)?(linkedin|instagram|whatsapp)\b/ig,'').trim();
    if(/^(a\s+)?(linkedin\s+)?post$/i.test(topic))topic='';
    return {kind:'post',title:platform+' post draft',platform,topic:topic||'My AI and Data Science journey',autoDraft:true};
  }
  // Job apply
  const isApply=/^(please\s+|i want to\s+|directly\s+)?(apply|job\s+apply)\b/.test(q);
  if(isApply){
    let company='',role='';
    const companies=Object.keys(CAREERS).sort((a,b)=>b.length-a.length);
    for(const c of companies){if(new RegExp('(^|\\W)'+c.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(\\W|$)').test(q)){company=titleCase(c);if(c==='tcs')company='TCS';if(c==='ibm')company='IBM';if(c==='hcl')company='HCLTech';break;}}
    for(const r of KNOWN_ROLES){if(q.includes(r.toLowerCase())){role=r;break;}}
    if(!company){const m=text.match(/\bat\s+([A-Za-z][A-Za-z0-9&.\- ]{1,40}?)(?:\s+for\b|\s+as\b|$)/i);if(m)company=titleCase(m[1].trim());}
    if(!role){
      let rest=text.replace(/\b(apply|for|a|an|the|job|jobs|role|position|at|please|bro|yaa|chey|cheyyi|directly|direct)\b/ig,' ').replace(company,' ');
      rest=rest.replace(/\s+/g,' ').trim();
      if(rest&&rest.split(/\s+/).length<=5)role=titleCase(rest);
    }
    if(company||role||/\bjob\b/.test(q))return {kind:'job',company,role,autoDraft:!!(company&&role)};
  }
  return null;
}

/* ---- Direct PDF create/download (no library, real .pdf blob) ---- */
function pdfLines(topic){
  const t=String(topic||'Zevu AI Notes');
  const head=[t,'Created by Zevu AI - KURUVA SIVA',''];
  const body={
    'data science':['Data Science Notes','','1. What is Data Science','Data Science extracts useful knowledge from data using statistics,','programming and machine learning.','','2. Core skills','- Python, SQL, statistics, Excel','- Pandas, NumPy, Matplotlib, Scikit-learn','- Machine learning, deep learning, GenAI','','3. Workflow','Problem -> Data collection -> Cleaning -> EDA -> Model ->','Evaluation -> Deployment -> Monitoring','','4. Key algorithms','Linear/Logistic Regression, Decision Tree, Random Forest,','XGBoost, K-Means, SVM, Neural Networks','','5. Interview tip','Explain one project end to end: problem, data, model, result.'],
    'python':['Python Notes','','1. Basics','Variables, data types, loops, functions, OOP.','','2. Data tools','Pandas for tables, NumPy for arrays, Matplotlib for charts.','','3. Practice','s = "zevu"; print(s[::-1])  # reverse a string','nums = [1,2,3]; print(sum(nums))','','4. Roadmap','Basics -> OOP -> Pandas -> SQL -> ML -> Projects -> Interview'],
    'resume':['KURUVA SIVA','AI/ML Engineer | Data Scientist | GenAI Engineer','Kurnool, Andhra Pradesh | Immediate joiner','','Portfolio: https://shiva9555.github.io/kuruva-siva/','LinkedIn: https://www.linkedin.com/in/kuruva-siva/','GitHub: https://github.com/Shiva9555','','Education','B.Tech Computer Science (Data Science) - 70.83%','M.Tech CSE pursuing 2026-2028','','Skills','Python, SQL, Machine Learning, Deep Learning, GenAI,','Data Science, SAP ABAP, JavaScript, Node.js','','Highlights','NASSCOM Gold Data Science 98%, AI Engineer 85%','8 internships, IJIRT published researcher','Creator of Twiggy Genie (AI agent / MCP server)'],
    'machine learning':['Machine Learning Notes','','Supervised: classification + regression (labelled data)','Unsupervised: clustering + dimensionality reduction','Evaluation: accuracy, precision, recall, F1, ROC-AUC','Overfitting: model memorises training data; fix with','regularisation, cross-validation and more data.'],
    'interview':['Interview Questions','','1. Tell me about yourself (60 seconds, role-focused)','2. Explain your best project end to end','3. Difference between AI, ML and Deep Learning','4. How do you handle missing data?','5. Precision vs recall - when does each matter?','6. Why should we hire you? (skills + immediate joiner)']
  };
  const key=Object.keys(body).find(k=>t.toLowerCase().includes(k));
  if(key)return head.concat(body[key]);
  return head.concat([t+' - Quick Notes','','1. Overview','Key ideas about '+t+', explained simply.','','2. Important points','- Start with the basics and definitions','- Practice with small examples','- Build one project to prove the skill','','3. Next steps','Learn -> Practice -> Project -> Interview preparation','','Ask Zevu AI for a detailed version of any section.']);
}
function makePdfBlob(topic){
  const lines=pdfLines(topic);
  const escPdf=s=>String(s).replace(/[^\x20-\x7E]/g,'').replace(/\\/g,'\\\\').replace(/\(/g,'\\(').replace(/\)/g,'\\)');
  const per=42,pages=[];
  for(let i=0;i<lines.length;i+=per)pages.push(lines.slice(i,i+per));
  const objs=[]; // 1 catalog 2 pages 3 font, then page+content pairs
  const kids=pages.map((_,i)=>(4+i*2)+' 0 R').join(' ');
  objs[1]='<< /Type /Catalog /Pages 2 0 R >>';
  objs[2]='<< /Type /Pages /Kids ['+kids+'] /Count '+pages.length+' >>';
  objs[3]='<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
  pages.forEach((pg,i)=>{
    let content='BT /F1 13 Tf 48 792 Td 18 TL ';
    pg.forEach((ln,j)=>{content+=(j?'T* ':'')+'('+escPdf(ln)+') Tj ';});
    content+='ET';
    objs[4+i*2]='<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents '+(5+i*2)+' 0 R /Resources << /Font << /F1 3 0 R >> >> >>';
    objs[5+i*2]='<< /Length '+content.length+' >>\nstream\n'+content+'\nendstream';
  });
  let pdf='%PDF-1.4\n';const offsets=[];
  for(let n=1;n<objs.length;n++){offsets[n]=pdf.length;pdf+=n+' 0 obj\n'+objs[n]+'\nendobj\n';}
  const xref=pdf.length;
  pdf+='xref\n0 '+objs.length+'\n0000000000 65535 f \n';
  for(let n=1;n<objs.length;n++)pdf+=String(offsets[n]).padStart(10,'0')+' 00000 n \n';
  pdf+='trailer\n<< /Size '+objs.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF';
  return new Blob([pdf],{type:'application/pdf'});
}
function createPdf(topic,autoDownload){
  const blob=makePdfBlob(topic);
  const url=URL.createObjectURL(blob);
  const name=String(topic||'Zevu_AI').replace(/[^a-z0-9]+/gi,'_').replace(/^_+|_+$/g,'')+'_Zevu_AI.pdf';
  if(autoDownload!==false){
    const a=document.createElement('a');a.href=url;a.download=name;
    document.body.appendChild(a);a.click();a.remove();
  }
  if(window.zevuProof)window.zevuProof('pdf_created',topic||'Zevu AI Notes',name);
  return {url,name,blob};
}
/* ---- Artifact create/open: real HTML preview, open + download ---- */
function artifactHtml(name,variant){
  const n=String(name||'Landing page'),v=(variant||0)%3;
  const grads=['linear-gradient(135deg,#0b1026,#1d4ed8 55%,#06b6d4)','linear-gradient(135deg,#1e1b4b,#7c3aed 55%,#ec4899)','linear-gradient(135deg,#022c22,#059669 55%,#84cc16)'];
  const heads=['Your AI assistant that does the work','Hey Sri — tasks done, drafts ready','Chat. Create. Apply. All in one place'];
  const base='*{box-sizing:border-box}body{margin:0;font-family:system-ui,Segoe UI,Arial,sans-serif;color:#fff;background:'+grads[v]+';min-height:100vh}'
    +'main{max-width:960px;margin:auto;padding:48px 22px}h1{font-size:clamp(32px,6vw,58px);line-height:1.05;margin:14px 0}p{font-size:18px;opacity:.92;line-height:1.6}'
    +'.pill{display:inline-block;background:rgba(255,255,255,.16);padding:7px 14px;border-radius:999px;font-weight:700}'
    +'.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:16px;margin:30px 0}.card{background:rgba(255,255,255,.13);border:1px solid rgba(255,255,255,.25);border-radius:18px;padding:20px}'
    +'a.btn{display:inline-block;background:#fff;color:#111827;font-weight:800;padding:14px 24px;border-radius:999px;text-decoration:none;margin:8px 8px 0 0}'
    +'input{padding:13px;border-radius:12px;border:0;width:min(420px,80%)}li{margin:10px 0;font-size:18px}footer{opacity:.85;margin-top:36px}';
  let body='';
  if(/to-?do/i.test(n)){
    body='<span class="pill">✦ Zevu Artifact</span><h1>To-do app</h1><p>Add tasks, tap to complete. Saved in your browser.</p>'
      +'<input id="t" placeholder="New task…"> <a class="btn" href="#" id="add">Add</a><ul id="list"></ul>'
      +'<script>var k="zevu_todo",a=[];try{a=JSON.parse(localStorage.getItem(k)||"[]")}catch(e){}'
      +'function r(){document.getElementById("list").innerHTML=a.map(function(x,i){return "<li data-i=\\""+i+"\\" style=\\"cursor:pointer;text-decoration:"+(x.d?"line-through":"none")+"\\">"+(x.d?"✅ ":"⬜ ")+x.t.replace(/</g,"&lt;")+"</li>"}).join("");localStorage.setItem(k,JSON.stringify(a))}'
      +'document.getElementById("add").onclick=function(e){e.preventDefault();var v=document.getElementById("t").value.trim();if(v){a.push({t:v,d:false});document.getElementById("t").value="";r()}};'
      +'document.getElementById("list").onclick=function(e){var i=e.target.dataset.i;if(i!==undefined){a[i].d=!a[i].d;r()}};r();<\/script>';
  }else if(/study|notes/i.test(n)){
    body='<span class="pill">📄 Zevu Artifact</span><h1>Study notes</h1><p>Data Science quick revision by KURUVA SIVA.</p><div class="grid">'
      +[['Python','Pandas, NumPy, Matplotlib, Scikit-learn'],['SQL','SELECT, JOIN, GROUP BY, window functions'],['ML','Regression, Random Forest, XGBoost, evaluation'],['GenAI','Prompts, RAG, agents, MCP tools']].map(c=>'<div class="card"><h3>'+c[0]+'</h3><p>'+c[1]+'</p></div>').join('')
      +'</div><a class="btn" href="https://shiva9555.github.io/zevu-ai/">Open Zevu AI</a>';
  }else if(/poster/i.test(n)){
    body='<span class="pill">🎨 Zevu Artifact</span><h1>Zevu AI</h1><p>'+heads[v]+'</p><p>Voice “Hey Sri” · Jobs apply drafts · PDF create · Browser panel</p>'
      +'<a class="btn" href="https://shiva9555.github.io/zevu-ai/">Try Zevu AI — ₹199/month</a>';
  }else{
    body='<span class="pill">✦ Zevu AI · by KURUVA SIVA</span><h1>'+heads[v]+'</h1>'
      +'<p>Zevu AI chats, creates PDFs and landing pages, drafts LinkedIn replies and job applications, and opens Gmail, YouTube and LinkedIn directly — with your approval before anything is submitted.</p>'
      +'<a class="btn" href="https://shiva9555.github.io/zevu-ai/">Start free</a><a class="btn" href="#pricing">See pricing</a>'
      +'<div class="grid">'+[['🎙 Hey Sri','Voice assistant — speak, Zevu replies aloud'],['💼 Job apply','TCS, Infosys drafts + official careers links'],['📄 PDF create','Notes and resume PDFs, instant download'],['🌐 Browser','Open sites and check Gmail directly']].map(c=>'<div class="card"><h3>'+c[0]+'</h3><p>'+c[1]+'</p></div>').join('')+'</div>'
      +'<h2 id="pricing">Pricing</h2><p>₹199/month · ₹499/3 months · ₹899/6 months · ₹1,499/year</p>';
  }
  return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
    +'<title>'+esc(n)+' — Zevu AI</title><style>'+base+'</style></head><body><main>'+body
    +'<footer>Created by Zevu AI · KURUVA SIVA · <a style="color:#fff" href="https://shiva9555.github.io/kuruva-siva/">Portfolio</a></footer></main></body></html>';
}
function createArtifact(name,variant){
  const html=artifactHtml(name,variant);
  const blob=new Blob([html],{type:'text/html'});
  const url=URL.createObjectURL(blob);
  const file=String(name||'artifact').replace(/[^a-z0-9]+/gi,'-').replace(/^-|-$/g,'').toLowerCase()+'-zevu.html';
  try{const all=JSON.parse(localStorage.getItem('zevu_artifacts')||'[]');all.unshift({name,html:html.slice(0,20000),t:Date.now()});localStorage.setItem('zevu_artifacts',JSON.stringify(all.slice(0,20)));}catch(e){}
  if(window.zevuProof)window.zevuProof('artifact_created',name,file);
  return {url,file,html,blob};
}
function runCommand(text){
  const cmd=parseCommand(text); if(!cmd)return false;
  text=String(text).replace(/^(\[[^\]]*\]\s*)+/,'').trim();
  const input=$('#input'); if(input){input.value='';input.dispatchEvent(new Event('input',{bubbles:true}));}
  const home=$('#home'); if(home)home.style.display='none';
  const msgs=$('#msgs');
  if(msgs){msgs.style.display='flex';
    const me=document.createElement('div');me.className='row me';me.innerHTML='<div class="bubble">'+esc(text)+'</div>';msgs.appendChild(me);
    const row=document.createElement('div');row.className='row';
    const msg=cmd.kind==='open' ? 'Opening '+cmd.platform+' bro ✓'
      : cmd.kind==='browser' ? 'Browser panel open chesthunna bro ✓'
      : cmd.kind==='pdf' ? 'PDF create chesina bro ✓ Download avuthundi — '+cmd.topic
      : cmd.kind==='artifact' ? 'Artifact ready bro ✓ '+cmd.name+' — preview kinda undi, Open / Download / Improve chey.'
      : cmd.kind==='job'
      ? 'Your '+(cmd.company?cmd.company+' ':'')+(cmd.role?cmd.role+' ':'')+'application draft is below — review it, then approve to open the official careers page.'
      : 'Your '+cmd.platform+' draft is below — copy it, or approve to open '+cmd.platform+'.';
    const link=cmd.kind==='open'?' <a href="'+cmd.dest+'" target="_blank" rel="noopener" style="color:#7dd3fc;font-weight:700">Open '+esc(cmd.platform)+' →</a>':'';
    row.innerHTML='<div class="ava"><img src="jaddo-avatar.webp" alt="Jaddo" style="width:100%;height:100%;object-fit:cover;border-radius:50%"></div><div class="ans"><p>'+esc(msg)+link+'</p></div>';
    msgs.appendChild(row);row.scrollIntoView({behavior:'smooth',block:'end'});
  }
  if(cmd.kind==='open'){window.zevuProof&&window.zevuProof('site_opened',cmd.platform+' opened directly',cmd.dest);window.open(cmd.dest,'_blank','noopener');return true;}
  if(cmd.kind==='browser'){if(window.ZevuBrowser)window.ZevuBrowser.open();return true;}
  if(cmd.kind==='pdf'){
    const made=createPdf(cmd.topic,true);
    const ans=msgs&&msgs.querySelector('.row:last-child .ans');
    if(ans){const bar=document.createElement('div');bar.className='zevu-row';bar.style.marginTop='8px';
      bar.innerHTML='<a href="'+made.url+'" download="'+esc(made.name)+'" style="color:#7dd3fc;font-weight:700">⬇ Download PDF</a>'
        +' &nbsp; <a href="'+made.url+'" target="_blank" rel="noopener" style="color:#7dd3fc;font-weight:700">Open PDF →</a>';
      ans.appendChild(bar);}
    toast('PDF downloaded: '+made.name);
    return true;
  }
  if(cmd.kind==='artifact'){
    let variant=0;
    const ans=msgs&&msgs.querySelector('.row:last-child .ans');
    const render=()=>{
      const made=createArtifact(cmd.name,variant);
      if(!ans)return;
      ans.querySelectorAll('.zevu-artifact').forEach(x=>x.remove());
      const box=document.createElement('div');box.className='zevu-artifact';box.style.marginTop='10px';
      const frame=document.createElement('iframe');frame.title=cmd.name+' preview';frame.setAttribute('sandbox','allow-scripts');
      frame.srcdoc=made.html;frame.style.cssText='width:100%;height:420px;border:1px solid rgba(255,255,255,.25);border-radius:16px;background:#0b1026';
      const bar=document.createElement('div');bar.style.marginTop='8px';
      bar.innerHTML='<a href="'+made.url+'" target="_blank" rel="noopener" style="color:#7dd3fc;font-weight:700">Open artifact →</a>'
        +' &nbsp; <a href="'+made.url+'" download="'+esc(made.file)+'" style="color:#7dd3fc;font-weight:700">⬇ Download HTML</a>'
        +' &nbsp; <button type="button" class="zevu-improve" style="background:none;border:0;color:#7dd3fc;font-weight:700;cursor:pointer;padding:0">✦ Improve design</button>';
      bar.querySelector('.zevu-improve').onclick=()=>{variant++;render();toast('Improved design v'+(variant+1));};
      box.appendChild(frame);box.appendChild(bar);ans.appendChild(box);box.scrollIntoView({behavior:'smooth',block:'end'});
    };
    render();toast('Artifact ready: '+cmd.name);
    return true;
  }
  agentAction(cmd.kind,cmd);
  return true;
}
document.addEventListener('click',e=>{
  if(!e.target.closest('#send,#agentSend'))return;
  const input=$('#input'); if(input&&parseCommand(input.value)){e.preventDefault();e.stopImmediatePropagation();runCommand(input.value.trim());}
},true);
document.addEventListener('keydown',e=>{
  if(e.target.id==='input'&&e.key==='Enter'&&!e.shiftKey&&parseCommand(e.target.value)){
    e.preventDefault();e.stopImmediatePropagation();runCommand(e.target.value.trim());
  }
},true);

function init(){homePolish();connectors();voice();}
new MutationObserver(()=>init()).observe(document.body,{childList:true,subtree:true});
init();watchAnswer();
window.ZevuAgent={agentAction,fixSQL,fixJava,careersUrl,parseCommand,runCommand,createPdf,makePdfBlob,pdfLines,createArtifact,artifactHtml,connectors:EXTRA.map(x=>x[2])};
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
