/* Zevu AI — Jaddo upgrade: original mascot, TTS speaker, mic, PDF+mindmap,
   Connectors/Skills, full Settings, Artifacts tab. Dark Claude-style format kept. */
(function(){
'use strict';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const store={get(k,d){try{const v=JSON.parse(localStorage.getItem(k));return v??d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
let S=Object.assign({name:'Siva',theme:'dark',accent:'#2dd4bf',font:16,voice:'',rate:1,pitch:1.05,autoSpeak:false,micLang:'en-IN',enterSend:true,reduceMotion:false,model:'GPT'},store.get('zevu_settings_v2',{}));
const saveS=()=>store.set('zevu_settings_v2',S);
let connectors=store.get('zevu_connectors',{}),skills=store.get('zevu_skills',{}),myArtifacts=store.get('zevu_artifacts_v1',[]);
let pendingDoc=null,recognition=null,listening=false,speakingBtn=null;

/* ---------- Jaddo: Zevu's own cute avatar (original SVG, not any other logo) ---------- */
const JADDO=`<svg viewBox="0 0 64 64" role="img" aria-label="Jaddo, the Zevu mascot" xmlns="http://www.w3.org/2000/svg">
<defs><linearGradient id="jg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5eead4"/><stop offset="1" stop-color="#38bdf8"/></linearGradient></defs>
<path d="M14 22c-5-7-2-14 3-15 4 0 6 5 6 9z" fill="#fbbf24"/><path d="M50 22c5-7 2-14-3-15-4 0-6 5-6 9z" fill="#fbbf24"/>
<rect x="9" y="14" width="46" height="42" rx="19" fill="url(#jg)"/>
<ellipse cx="32" cy="47" rx="13" ry="8" fill="#ecfeff" opacity=".85"/>
<circle cx="23" cy="33" r="4.6" fill="#0f172a"/><circle cx="41" cy="33" r="4.6" fill="#0f172a"/>
<circle cx="24.6" cy="31.4" r="1.6" fill="#fff"/><circle cx="42.6" cy="31.4" r="1.6" fill="#fff"/>
<circle cx="16.5" cy="41" r="3.4" fill="#fda4af" opacity=".9"/><circle cx="47.5" cy="41" r="3.4" fill="#fda4af" opacity=".9"/>
<path d="M26 42q6 6 12 0" fill="none" stroke="#0f172a" stroke-width="3" stroke-linecap="round"/>
<path d="M32 5l1.8 4.2L38 11l-4.2 1.8L32 17l-1.8-4.2L26 11l4.2-1.8z" fill="#fde68a"/></svg>`;

const css=document.createElement('style');css.textContent=`
.mark,.ava{background:transparent!important;border:none!important;overflow:visible!important}
.mark svg,.ava svg{width:100%;height:100%;display:block;filter:drop-shadow(0 3px 8px rgba(45,212,191,.35))}
.ava{width:34px!important;height:34px!important;flex:0 0 34px}
.j-bar{display:flex;gap:6px;margin-top:8px;align-items:center}
.j-btn{background:#2a2a28;border:1px solid #3a3a37;color:#e8e6df;border-radius:999px;padding:5px 11px;font-size:12.5px;cursor:pointer}
.j-btn:hover{border-color:${'var(--j-accent,#2dd4bf)'};color:#fff}.j-btn.on{background:#134e4a;border-color:#2dd4bf}
#mic.listening{background:#7f1d1d!important;border-color:#f87171!important;animation:jpulse 1s infinite}
@keyframes jpulse{50%{box-shadow:0 0 0 7px rgba(248,113,113,.22)}}
.j-toast{position:fixed;left:50%;bottom:96px;transform:translateX(-50%);background:#262624;color:#f5f4ef;border:1px solid #44443f;padding:10px 16px;border-radius:12px;z-index:9999;font-size:13.5px;max-width:88vw;box-shadow:0 10px 30px rgba(0,0,0,.5)}
.j-overlay{position:fixed;inset:0;background:rgba(0,0,0,.62);z-index:9000;display:flex;align-items:flex-end;justify-content:center}
@media(min-width:700px){.j-overlay{align-items:center}}
.j-modal{background:#262624;color:#eceae2;width:min(680px,96vw);max-height:88vh;overflow:auto;border-radius:20px 20px 0 0;padding:22px;border:1px solid #3d3d39}
@media(min-width:700px){.j-modal{border-radius:20px}}
.j-modal h2{margin:0 0 4px;font-size:21px}.j-modal .sub{color:#a8a49a;font-size:13.5px;margin:0 0 14px}
.j-row{display:flex;align-items:center;gap:12px;padding:13px 2px;border-top:1px solid #363632}
.j-row .ic{font-size:21px;width:30px;text-align:center}.j-row b{font-size:15px}.j-row small{display:block;color:#a8a49a;margin-top:2px;line-height:1.4}
.j-row .grow{flex:1}.j-sec{margin:20px 0 2px;font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#8f8b80}
.j-modal select,.j-modal input[type=text]{background:#1f1f1e;color:#eceae2;border:1px solid #44443f;border-radius:10px;padding:8px 10px;max-width:46vw}
.j-modal input[type=range]{accent-color:#2dd4bf}.j-switch{width:48px;height:28px;border-radius:999px;background:#44443f;border:none;position:relative;cursor:pointer;flex:0 0 48px}
.j-switch:after{content:'';position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:#d6d3cb;transition:.18s}
.j-switch.on{background:#0f766e}.j-switch.on:after{left:23px;background:#fff}
.j-close{width:100%;margin-top:18px;background:#eceae2;color:#1f1f1e;border:none;border-radius:12px;padding:12px;font-weight:600;cursor:pointer}
.j-art{background:#262624;border:1px solid #363632;border-radius:16px;padding:14px;cursor:pointer;text-align:left;color:#eceae2;width:100%}
.j-art:hover{border-color:#2dd4bf}.j-art svg{width:100%;height:auto;border-radius:10px;background:#1c1c1b}
.j-chip{display:inline-flex;gap:7px;align-items:center;background:#134e4a;border:1px solid #2dd4bf;color:#ccfbf1;border-radius:999px;padding:5px 11px;font-size:12.5px;margin:4px}
.j-chip button{background:none;border:none;color:#fff;cursor:pointer}
body.j-reduce *{animation:none!important;transition:none!important}`;
document.head.appendChild(css);

function toast(msg,ms=3400){$$('.j-toast').forEach(t=>t.remove());const t=document.createElement('div');t.className='j-toast';t.textContent=msg;document.body.appendChild(t);setTimeout(()=>t.remove(),ms)}
function applySettings(){document.documentElement.style.setProperty('--j-accent',S.accent);document.body.classList.toggle('j-reduce',!!S.reduceMotion);
 const st=$('#j-font')||document.head.appendChild(Object.assign(document.createElement('style'),{id:'j-font'}));
 st.textContent=`.ans{font-size:${S.font}px}.bubble{font-size:${S.font}px}body{background:${S.theme==='darker'?'#141413':'#1f1f1e'}}`;
 const h=$('#home h1');if(h&&S.name)h.innerHTML=`<span style="display:inline-block;width:44px;height:44px;vertical-align:-9px;margin-right:8px">${JADDO}</span>Hey there, ${esc(S.name)}`;}

/* ---------- Speaker (text-to-speech) ---------- */
function pickVoice(){const vs=speechSynthesis.getVoices();return vs.find(v=>v.name===S.voice)||vs.find(v=>/^en[-_]IN/i.test(v.lang))||vs.find(v=>/^en/i.test(v.lang))||vs[0]}
/* AI reply timeout + hide Listen while typing */
(function(){var of=window.fetch;window.fetch=function(u,o){if(String(u).indexOf('text.pollinations.ai')>-1){o=o||{};var c=new AbortController();o.signal=c.signal;setTimeout(function(){c.abort()},18000)}return of(u,o)};var st=document.createElement('style');st.textContent='.ans:has(.typing) .j-bar{display:none}';document.head.appendChild(st)})();
(function(){function f(){if(!document.querySelector('#setSpeed')){var s=document.createElement('select');s.id='setSpeed';s.style.display='none';s.innerHTML='<option value="fast" selected>Fast</option><option value="instant">Instant</option>';document.body.appendChild(s)}}f();new MutationObserver(f).observe(document.body,{childList:true,subtree:true})})();
(function(){function f(){if(!document.querySelector('#recentCount')){var s=document.createElement('span');s.id='recentCount';s.style.display='none';document.body.appendChild(s)}}f();new MutationObserver(f).observe(document.body,{childList:true,subtree:true})})();

/* Hide internal skill/connector/document context in bubbles; fit mindmaps */
(function(){var st=document.createElement('style');st.textContent='.j-modal svg{max-width:100%;height:auto}';document.head.appendChild(st);
function clean(){document.querySelectorAll('.bubble').forEach(function(b){if(b.dataset.jc)return;var t=b.textContent;if(!/^\[(Skills|Connectors|Document)/.test(t))return;b.dataset.jc='1';var doc=t.match(/^\[Document: ([^\]]+)\]/);t=t.replace(/^\[Skills:[^\]]*\]\s*/,'').replace(/^\[Connectors on:[^\]]*\]\s*/,'').replace(/^\[Document:[^\]]*\]\s*"""[\s\S]*?"""\s*/,'');b.textContent=(doc?'📄 '+doc[1]+'\n':'')+t})}
clean();new MutationObserver(clean).observe(document.body,{childList:true,subtree:true})})();
function speak(text,btn){
 if(!('speechSynthesis' in window)){toast('🔊 Speech is not supported in this browser. Try Chrome or Edge.');return}
 if(speakingBtn&&speakingBtn===btn){speechSynthesis.cancel();return}
 speechSynthesis.cancel();
 const clean=text.replace(/[#>*_`]/g,'').replace(/\s+/g,' ').trim();if(!clean)return;
 const chunks=clean.match(/[^.!?]+[.!?]+|[^.!?]+$/g)||[clean];
 speakingBtn=btn;if(btn){btn.classList.add('on');btn.innerHTML='⏹ Stop'}
 let i=0;const next=()=>{if(i>=chunks.length){if(btn){btn.classList.remove('on');btn.innerHTML='🔊 Listen'}speakingBtn=null;return}
  const u=new SpeechSynthesisUtterance(chunks[i++].trim());const v=pickVoice();if(v)u.voice=v;u.lang=S.micLang||'en-IN';u.rate=+S.rate||1;u.pitch=+S.pitch||1;
  u.onend=next;u.onerror=()=>{if(btn){btn.classList.remove('on');btn.innerHTML='🔊 Listen'}speakingBtn=null};speechSynthesis.speak(u)};
 next();toast('🔊 Jaddo is speaking — tap Stop to silence.');}
function decorateRow(row){
 const ava=row.querySelector('.ava');if(ava&&!ava.dataset.j){ava.dataset.j=1;ava.innerHTML=JADDO;ava.title='Jaddo'}
 const ans=row.querySelector('.ans');if(!ans||row.querySelector('.j-bar'))return;
 const bar=document.createElement('div');bar.className='j-bar';
 bar.innerHTML=`<button class="j-btn j-speak" aria-label="Listen to this reply">🔊 Listen</button><button class="j-btn j-copy">⧉ Copy</button><span style="font-size:12px;color:#8f8b80">Jaddo</span>`;
 bar.querySelector('.j-speak').onclick=e=>speak(ans.innerText.replace(/🔊 Listen|⏹ Stop|⧉ Copy|Jaddo/g,''),e.currentTarget);
 bar.querySelector('.j-copy').onclick=()=>{navigator.clipboard&&navigator.clipboard.writeText(ans.innerText);toast('Copied ✓')};
 ans.appendChild(bar);
 if(S.autoSpeak&&!row.dataset.spoken&&ans.innerText.trim().length>2){row.dataset.spoken=1;setTimeout(()=>speak(ans.innerText,bar.querySelector('.j-speak')),400)}}
function decorate(){$$('.mark').forEach(m=>{if(!m.dataset.j){m.dataset.j=1;m.innerHTML=JADDO;m.title='Jaddo — Zevu\'s mascot'}});$$('#msgs .row').forEach(decorateRow)}
new MutationObserver(()=>decorate()).observe(document.body,{childList:true,subtree:true});

/* ---------- Microphone (speech-to-text) ---------- */
function setupMic(){
 const old=$('#mic');if(!old)return;const mic=old.cloneNode(true);old.replaceWith(mic);mic.title='Tap and speak';
 mic.onclick=()=>{
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR){toast('🎤 Voice typing needs Chrome or Edge. Your browser does not support it.',5000);return}
  if(listening&&recognition){recognition.stop();return}
  recognition=new SR();recognition.lang=S.micLang||'en-IN';recognition.interimResults=true;recognition.continuous=false;recognition.maxAlternatives=1;
  const input=$('#input'),base=input.value?input.value.replace(/\s+$/,'')+' ':'';
  recognition.onstart=()=>{listening=true;mic.classList.add('listening');mic.textContent='⏹';input.placeholder='🎤 Listening… speak now';toast('🎤 Listening… tap ⏹ to stop.')};
  recognition.onresult=e=>{let t='';for(const r of e.results)t+=r[0].transcript;input.value=base+t;input.dispatchEvent(new Event('input',{bubbles:true}))};
  recognition.onerror=e=>{const m={'not-allowed':'🎤 Microphone blocked. Allow mic permission in the browser address bar, then try again.','service-not-allowed':'🎤 Microphone blocked by the browser. Allow mic permission and retry.','no-speech':'🎤 No speech heard — try again, a little closer to the mic.','audio-capture':'🎤 No microphone found on this device.','network':'🎤 Voice service needs internet — check your connection.'}[e.error]||('🎤 Mic error: '+e.error);toast(m,5200)};
  recognition.onend=()=>{listening=false;mic.classList.remove('listening');mic.textContent='🎤';input.placeholder='Message Zevu…';input.focus()};
  try{recognition.start()}catch(e){toast('🎤 Could not start the mic: '+e.message)}};}

/* ---------- Generic panel ---------- */
function panel(title,sub,bodyHTML){
 $$('.j-overlay').forEach(o=>o.remove());
 const o=document.createElement('div');o.className='j-overlay';
 o.innerHTML=`<div class="j-modal" role="dialog" aria-label="${esc(title)}"><h2>${title}</h2><p class="sub">${sub}</p><div class="j-body">${bodyHTML}</div><button class="j-close">Done</button></div>`;
 o.onclick=e=>{if(e.target===o)o.remove()};o.querySelector('.j-close').onclick=()=>o.remove();
 document.body.appendChild(o);return o}
const switchRow=(key,on,icon,name,desc)=>`<div class="j-row"><span class="ic">${icon}</span><div class="grow"><b>${name}</b><small>${desc}</small></div><button class="j-switch ${on?'on':''}" data-sw="${key}" aria-label="Toggle ${esc(name)}"></button></div>`;

/* ---------- Connectors & Skills ---------- */
const CONNECTORS=[['gmail','✉️','Gmail','Draft and summarize emails','https://mail.google.com'],['drive','📁','Google Drive','Attach and summarize your documents','https://drive.google.com'],['calendar','📅','Google Calendar','Plan around your schedule','https://calendar.google.com'],['instagram','📷','Instagram','Posts and messages','https://www.instagram.com'],['whatsapp','💬','WhatsApp','Messages and sharing','https://web.whatsapp.com'],['linkedin','💼','LinkedIn','Jobs and posts','https://www.linkedin.com'],['github','🐙','GitHub','Review code and repositories','https://github.com'],['youtube','▶️','YouTube','Summarize videos and transcripts','https://www.youtube.com']];
const SKILLS=[['writing','✍️','Writing','Clear emails, essays and posts','Write clearly and warmly, with good structure.'],['coding','💻','Coding','Code, debugging and explanations','Give working code with brief explanations.'],['study','🧠','Study & Mindmaps','Notes, quizzes and mindmaps','Teach step by step; use headings, bullet points and a mindmap outline.'],['research','🔎','Research','Compare options with pros and cons','Be thorough, compare options, and note uncertainty.'],['data','📊','Data & Tables','Tables, calculations and charts','Prefer tidy tables and show calculations.'],['image','🎨','Image prompts','Detailed prompts for image tools','Write vivid, detailed image-generation prompts.'],['career','💼','Career','Resumes, interviews and LinkedIn','Be practical and results-focused.'],['telugu','🪔','Telugu helper','Explain in simple Telugu + English','Explain simply, mixing Telugu (in English letters) and English.']];
function openConnectors(){const o=panel('🔌 Connectors','Connect opens the official site — sign-in stays there and Zevu never sees or shows your password. Toggle = use in chat on this device; not connected inside Zevu until backend OAuth is set up.',CONNECTORS.map(c=>switchRow(c[0],!!connectors[c[0]],c[1],c[2],c[3]+' · '+(connectors[c[0]]?'On in chat':'Not connected in Zevu yet'))+'<div style="text-align:right;margin:-6px 0 8px"><a target="_blank" rel="noopener" href="'+c[4]+'" style="color:#e8a184;font-size:13px;font-weight:600">Connect ↗</a></div>').join(''));
 o.querySelectorAll('[data-sw]').forEach(b=>b.onclick=()=>{const k=b.dataset.sw;connectors[k]=!connectors[k];b.classList.toggle('on',connectors[k]);store.set('zevu_connectors',connectors);toast(connectors[k]?'🔌 '+k+' connector on':'Connector off')})}
function openSkills(){const o=panel('✨ Skills','Active skills shape how Jaddo answers. You can turn on more than one.',SKILLS.map(s=>switchRow(s[0],!!skills[s[0]],s[1],s[2],s[3])).join(''));
 o.querySelectorAll('[data-sw]').forEach(b=>b.onclick=()=>{const k=b.dataset.sw;skills[k]=!skills[k];b.classList.toggle('on',skills[k]);store.set('zevu_skills',skills);toast(skills[k]?'✨ Skill on: '+k:'Skill off')})}

/* ---------- PDF upload + mindmap ---------- */
let pdfLib=null;
function loadPdfJs(){if(pdfLib)return pdfLib;pdfLib=new Promise((res,rej)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';s.onload=()=>{window.pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';res(window.pdfjsLib)};s.onerror=()=>rej(new Error('PDF reader could not load — check internet.'));document.head.appendChild(s)});return pdfLib}
function topicsFromText(text,title){
 const lines=text.split(/\n+/).map(l=>l.trim()).filter(l=>l.length>2);
 const heads=lines.filter(l=>l.length>=4&&l.length<=70&&!/^[0-9.\s]+$/.test(l)&&(/[A-Z]/.test(l[0]))&&l.split(' ').length<=9).slice(0,40);
 const sents=text.replace(/\s+/g,' ').match(/[^.!?]{25,160}[.!?]/g)||[];
 const freq={};(text.toLowerCase().match(/[a-z]{4,}/g)||[]).forEach(w=>{if(!'this,that,with,from,have,will,your,they,them,then,than,into,also,were,been,each,other,about,which,there,these,those,using,used,more,most,such,when,what,were,will,can,could,should,would,over,under,between,through,after,before,their,about,first,second'.includes(w))freq[w]=(freq[w]||0)+1});
 const keys=Object.entries(freq).sort((a,b)=>b[1]-a[1]).slice(0,6).map(e=>e[0][0].toUpperCase()+e[0].slice(1));
 let branches=[];const seen=new Set();
 for(const h of heads){const k=h.toLowerCase();if(seen.has(k)||k===title.toLowerCase())continue;seen.add(k);branches.push(h);if(branches.length>=6)break}
 if(branches.length<4)branches=branches.concat(keys.filter(k=>!seen.has(k.toLowerCase()))).slice(0,6);
 if(!branches.length)branches=['Overview','Key ideas','Details','Summary'];
 return branches.map((b,i)=>({label:b.slice(0,42),kids:sents.filter(s=>s.toLowerCase().includes(b.toLowerCase().split(' ')[0])).slice(0,2).map(s=>s.trim().slice(0,64))}));}
function mindmapSVG(title,branches){
 const W=960,rowH=92,H=Math.max(420,branches.length*rowH+70),cx=W/2,cy=H/2,colors=['#2dd4bf','#fbbf24','#f472b6','#38bdf8','#a78bfa','#fb923c','#4ade80','#f87171'];
 const wrap=(t,n)=>{const w=t.split(' '),out=[];let cur='';for(const x of w){if((cur+' '+x).trim().length>n){out.push(cur.trim());cur=x}else cur+=' '+x}if(cur.trim())out.push(cur.trim());return out.slice(0,3)};
 const node=(x,y,w,text,fill,fs,bold)=>{const ls=wrap(text,Math.floor(w/(fs*.58)));const h=Math.max(38,ls.length*(fs+4)+14);
  return `<g><rect x="${x-w/2}" y="${y-h/2}" width="${w}" height="${h}" rx="16" fill="${fill}" stroke="#3d3d39"/>${ls.map((l,i)=>`<text x="${x}" y="${y+(i-(ls.length-1)/2)*(fs+4)+fs*.36}" text-anchor="middle" font-family="system-ui,sans-serif" font-size="${fs}" font-weight="${bold?700:500}" fill="#f5f4ef">${esc(l)}</text>`).join('')}</g>`};
 let out=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#1c1c1b"/>`;
 branches.forEach((b,i)=>{const left=i%2===0,y=60+Math.floor(i/2)*rowH*1.55+(branches.length>4?0:40),x=left?185:W-185,c=colors[i%colors.length];
  out+=`<path d="M${cx+(left?-95:95)} ${cy} C ${cx+(left?-190:190)} ${cy}, ${x+(left?150:-150)} ${y}, ${x+(left?128:-128)} ${y}" fill="none" stroke="${c}" stroke-width="3" opacity=".85"/>`;
  out+=node(x,y,250,b.label,'#262624',16,true);
  (b.kids||[]).slice(0,1).forEach(k=>{out+=node(x,y+58,240,k,'#1f1f1e',11.5,false)});});
 out+=node(cx,cy,210,title.slice(0,60),'#134e4a',19,true);
 out+=`<text x="${cx}" y="${H-14}" text-anchor="middle" font-family="system-ui" font-size="12" fill="#8f8b80">Made by Jaddo · Zevu AI</text></svg>`;return out}
function saveArtifact(a){myArtifacts.unshift(a);myArtifacts=myArtifacts.slice(0,20);store.set('zevu_artifacts_v1',myArtifacts);renderMyArtifacts()}
function renderMyArtifacts(){const g=$('#artifactGrid');if(!g)return;g.querySelectorAll('.j-art').forEach(e=>e.remove());
 myArtifacts.forEach((a,i)=>{const b=document.createElement('button');b.className='j-art';b.innerHTML=`${a.svg}<b style="display:block;margin-top:9px">🧠 ${esc(a.title)}</b><small style="color:#a8a49a">Mindmap artifact · ${esc(a.date||'')}</small>`;b.onclick=()=>openArtifact(i);g.prepend(b)})}
function openArtifact(i){const a=myArtifacts[i];if(!a)return;const o=panel('🧠 '+esc(a.title),'Mindmap artifact · '+esc(a.date||''),`<div style="overflow:auto">${a.svg}</div><p style="color:#cfccc2;line-height:1.55">${esc(a.summary||'')}</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="j-btn" id="j-dl">⬇ Download mindmap (SVG)</button><button class="j-btn" id="j-ask">💬 Ask Jaddo about this</button><button class="j-btn" id="j-del">🗑 Delete</button></div>`);
 o.querySelector('#j-dl').onclick=()=>{const u=URL.createObjectURL(new Blob([a.svg],{type:'image/svg+xml'}));const l=document.createElement('a');l.href=u;l.download=a.title.replace(/[^a-z0-9]+/gi,'-')+'-mindmap.svg';l.click();setTimeout(()=>URL.revokeObjectURL(u),2000)};
 o.querySelector('#j-ask').onclick=()=>{o.remove();pendingDoc={name:a.title,text:a.text||a.summary||''};const inp=$('#input');inp.value='Explain this mindmap simply, branch by branch.';inp.dispatchEvent(new Event('input',{bubbles:true}));goChat();inp.focus()};
 o.querySelector('#j-del').onclick=()=>{myArtifacts.splice(i,1);store.set('zevu_artifacts_v1',myArtifacts);renderMyArtifacts();o.remove();toast('Artifact deleted')};}
function goChat(){const b=$('#side [data-view="chat"]')||$('[data-view="chat"]');if(b)b.click()}
function goArtifacts(){const b=$('#side [data-view="artifacts"]');if(b)b.click();renderMyArtifacts()}
async function handlePdf(file){
 toast('📄 Reading “'+file.name+'”…',6000);
 try{const lib=await loadPdfJs();const buf=await file.arrayBuffer();const pdf=await lib.getDocument({data:buf}).promise;
  let text='';const pages=Math.min(pdf.numPages,40);
  for(let p=1;p<=pages;p++){const page=await pdf.getPage(p);const tc=await page.getTextContent();let lastY=null;
   for(const it of tc.items){if(lastY!==null&&Math.abs(it.transform[5]-lastY)>2)text+='\n';text+=it.str+' ';lastY=it.transform[5]}text+='\n';}
  text=text.replace(/[ \t]+/g,' ').trim();
  if(text.length<30)throw new Error('No readable text found — this PDF may be scanned images.');
  const title=file.name.replace(/\.pdf$/i,'').replace(/[-_]+/g,' ');
  const branches=topicsFromText(text,title);
  const summary=text.replace(/\s+/g,' ').slice(0,420)+'…';
  saveArtifact({title,svg:mindmapSVG(title,branches),summary,text:text.slice(0,6000),date:new Date().toLocaleDateString()});
  pendingDoc={name:file.name,text:text.slice(0,5000),pages:pdf.numPages};
  showDocChip(file.name,pdf.numPages);
  const inp=$('#input');if(!inp.value.trim()){inp.value='Summarize this PDF and explain its mindmap.';inp.dispatchEvent(new Event('input',{bubbles:true}))}
  toast('✅ PDF read ('+pdf.numPages+' pages). Mindmap saved in Artifacts 🧠',5200);goArtifacts();
 }catch(e){toast('📄 '+e.message,6000)}}
function showDocChip(name,pages){const atts=$('#atts');if(!atts)return;atts.querySelectorAll('.j-chip').forEach(c=>c.remove());
 const c=document.createElement('span');c.className='j-chip';c.innerHTML=`📄 ${esc(name)}${pages?' · '+pages+' pages':''} · mindmap ready <button aria-label="Remove PDF">✕</button>`;
 c.querySelector('button').onclick=()=>{pendingDoc=null;c.remove()};atts.appendChild(c)}
function setupFiles(){
 const old=$('#fileFiles');if(!old)return;const inp=old.cloneNode(true);old.replaceWith(inp);
 inp.setAttribute('accept','.pdf,.txt,.md,.csv,.json,.log,text/*,application/pdf');
 inp.onchange=async()=>{for(const f of inp.files){
   if(/\.pdf$/i.test(f.name)||f.type==='application/pdf')await handlePdf(f);
   else if(/text|json|csv|markdown/.test(f.type)||/\.(txt|md|csv|json|log)$/i.test(f.name)){const t=await f.text();pendingDoc={name:f.name,text:t.slice(0,5000)};showDocChip(f.name);toast('📎 '+f.name+' attached — ask Jaddo about it.')}
   else toast('📎 '+f.name+' attached. Tip: PDFs and text files can be read fully.');}
  inp.value=''};}

/* ---------- Send: attach PDF context + active skills ---------- */
function enrich(){
 const inp=$('#input');if(!inp||!inp.value.trim()||inp.dataset.enriched)return;
 let prefix='';const act=SKILLS.filter(s=>skills[s[0]]);
 if(act.length)prefix+='[Skills: '+act.map(s=>s[2]).join(', ')+'. '+act.map(s=>s[4]).join(' ')+']\n';
 const con=CONNECTORS.filter(c=>connectors[c[0]]);if(con.length)prefix+='[Connectors on: '+con.map(c=>c[2]).join(', ')+']\n';
 if(pendingDoc)prefix+='[Document: '+pendingDoc.name+(pendingDoc.pages?', '+pendingDoc.pages+' pages':'')+']\n"""'+pendingDoc.text.slice(0,2600)+'"""\n';
 if(prefix){inp.value=prefix+inp.value;inp.dataset.enriched='1';setTimeout(()=>delete inp.dataset.enriched,600);pendingDoc=null;$$('.j-chip').forEach(c=>c.remove())}}
document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('#send'))enrich()},true);
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&e.target&&e.target.id==='input'){if(!S.enterSend){e.stopPropagation()}else enrich()}},true);

/* ---------- Settings: full list ---------- */
function buildSettings(){
 const ov=$('#settingsOverlay');if(!ov)return;const modal=ov.querySelector('.modal')||ov;
 const voices=('speechSynthesis' in window)?speechSynthesis.getVoices():[];
 const sel=(id,opts,val)=>`<select id="${id}">${opts.map(o=>`<option value="${esc(o[0])}" ${String(o[0])===String(val)?'selected':''}>${esc(o[1])}</option>`).join('')}</select>`;
 const row=(icon,name,desc,ctrl)=>`<div class="j-row"><span class="ic">${icon}</span><div class="grow"><b>${name}</b><small>${desc}</small></div>${ctrl}</div>`;
 const sw=(id,on)=>`<button class="j-switch ${on?'on':''}" id="${id}" aria-label="Toggle"></button>`;
 modal.innerHTML=`<h2 style="display:flex;align-items:center;gap:10px"><span style="width:38px;height:38px;display:inline-block">${JADDO}</span>Settings</h2><p class="sub">Zevu AI by KURUVA SIVA · Jaddo is your assistant · everything here is saved on this device.</p>
 <div class="j-sec">Profile</div>
 ${row('⭐','Zevu Plus','₹199/month · ₹499/3 months · ₹899/6 months · ₹1,499/year','<span>Free plan</span>')}
 ${row('🙂','Your name','Used in Jaddo\'s greeting',`<input type="text" id="js-name" value="${esc(S.name)}">`)}
 ${row('🤖','Default model','Model shown in the composer',sel('js-model',[['GPT','GPT'],['Claude','Claude'],['Gemini','Gemini'],['Llama','Llama']],S.model))}
 <div class="j-sec">Appearance</div>
 ${row('🌙','Theme','Dark Claude-style format',sel('js-theme',[['dark','Dark'],['darker','Darker']],S.theme))}
 ${row('🎨','Accent color','Highlights and Jaddo glow',sel('js-accent',[['#2dd4bf','Teal'],['#f59e0b','Amber'],['#f472b6','Pink'],['#38bdf8','Sky'],['#a78bfa','Violet']],S.accent))}
 ${row('🔠','Text size','Chat reading size',sel('js-font',[['14','Small'],['16','Normal'],['18','Large'],['20','Extra large']],S.font))}
 ${row('🐢','Reduce motion','Calmer animations',sw('js-motion',S.reduceMotion))}
 <div class="j-sec">Voice — speaker & mic</div>
 ${row('🔊','Speaker voice','Voice Jaddo reads replies with',sel('js-voice',[['','Auto (Indian English first)']].concat(voices.map(v=>[v.name,v.name+' · '+v.lang])),S.voice))}
 ${row('⏩','Speaking speed','How fast Jaddo talks',`<input type="range" id="js-rate" min="0.6" max="1.6" step="0.1" value="${S.rate}">`)}
 ${row('🎵','Voice pitch','Higher = cuter',`<input type="range" id="js-pitch" min="0.6" max="1.6" step="0.05" value="${S.pitch}">`)}
 ${row('🗣️','Auto-speak replies','Jaddo reads every new reply aloud',sw('js-auto',S.autoSpeak))}
 ${row('🎤','Mic language','Language you speak to Jaddo',sel('js-lang',[['en-IN','English (India)'],['en-US','English (US)'],['te-IN','Telugu'],['hi-IN','Hindi'],['ta-IN','Tamil'],['kn-IN','Kannada'],['ml-IN','Malayalam']],S.micLang))}
 ${row('🧪','Test voice & mic','Hear Jaddo, then try dictation',`<span style="display:flex;gap:6px"><button class="j-btn" id="js-test-tts">🔊 Test speaker</button><button class="j-btn" id="js-test-mic">🎤 Test mic</button></span>`)}
 <div class="j-sec">Connectors & Memory</div>
 ${row('↩️','Enter to send','Off = Enter makes a new line',sw('js-enter',S.enterSend))}
 ${row('🔌','Connectors','Drive, Gmail, GitHub and more','<button class="j-btn" id="js-conn">Open</button>')}
 ${row('✨','Skills','Writing, coding, study and more','<button class="j-btn" id="js-skills">Open</button>')}
 ${row('🧠','Artifacts','Mindmaps and creations','<button class="j-btn" id="js-art">Open</button>')}
 <div class="j-sec">Privacy</div>
 ${row('🔒','Secure password','Passwords are never shown in Zevu. Sign-in only on official sites / secure vault — never type a password into chat.','')}
 ${row('⬇️','Export chats','Download your chats as a file','<button class="j-btn" id="js-export">Export</button>')}
 ${row('🗑️','Clear recent chats','Removes saved chats from this device','<button class="j-btn" id="js-clear">Clear</button>')}
 ${row('🧹','Clear artifacts','Removes saved mindmaps','<button class="j-btn" id="js-clear-art">Clear</button>')}
 ${row('🔒','Privacy','Chats, files and settings stay in your browser. PDFs are read on your device; only the text you send goes to the AI.', '')}
 <div class="j-sec">Help</div>
 ${row('💚','Zevu AI','Fast replies powered by Pollinations AI. Mascot: Jaddo, Zevu\'s own original symbol.','<span style="color:#8f8b80;font-size:12.5px">v2 · Jaddo</span>')}
 <button class="j-close" id="js-done">Done</button>`;
 const bind=(id,key,cast)=>{const el=modal.querySelector('#'+id);if(el)el.onchange=()=>{S[key]=cast?cast(el.value):el.value;saveS();applySettings()}};
 bind('js-name','name');bind('js-theme','theme');bind('js-accent','accent');bind('js-font','font',Number);bind('js-voice','voice');bind('js-lang','micLang');
 bind('js-rate','rate',Number);bind('js-pitch','pitch',Number);
 const mb=modal.querySelector('#js-model');if(mb)mb.onchange=()=>{S.model=mb.value;saveS();$$('#modelLabel,#modelLabel2').forEach(e=>e.textContent=S.model)};
 const tog=(id,key)=>{const el=modal.querySelector('#'+id);if(el)el.onclick=()=>{S[key]=!S[key];el.classList.toggle('on',S[key]);saveS();applySettings()}};
 tog('js-motion','reduceMotion');tog('js-auto','autoSpeak');tog('js-enter','enterSend');
 modal.querySelector('#js-done').onclick=()=>{ov.classList.remove('on');ov.style.display=''};
 modal.querySelector('#js-test-tts').onclick=e=>speak('Hello '+S.name+'! I am Jaddo, your Zevu assistant. My speaker is working!',e.currentTarget);
 modal.querySelector('#js-test-mic').onclick=()=>{ov.classList.remove('on');goChat();const m=$('#mic');if(m)m.click()};
 modal.querySelector('#js-conn').onclick=()=>{ov.classList.remove('on');openConnectors()};
 modal.querySelector('#js-skills').onclick=()=>{ov.classList.remove('on');openSkills()};
 modal.querySelector('#js-art').onclick=()=>{ov.classList.remove('on');goArtifacts()};
 modal.querySelector('#js-export').onclick=()=>{const data=localStorage.getItem('zevu_chats_v2')||'[]';const u=URL.createObjectURL(new Blob([data],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download='zevu-chats.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),2000);toast('Chats exported ⬇')};
 modal.querySelector('#js-clear').onclick=()=>{localStorage.removeItem('zevu_chats_v2');toast('Recent chats cleared. Reloading…');setTimeout(()=>location.reload(),700)};
 modal.querySelector('#js-clear-art').onclick=()=>{myArtifacts=[];store.set('zevu_artifacts_v1',[]);renderMyArtifacts();toast('Artifacts cleared')};
 if('speechSynthesis' in window)speechSynthesis.onvoiceschanged=()=>{if(ov.classList.contains('on'))buildSettings()};}

/* ---------- Menus & tabs ---------- */
function setupMenus(){
 const menu=$('#plusMenu');
 if(menu&&!menu.dataset.j){menu.dataset.j=1;
  const add=(label,fn)=>{const b=document.createElement('button');b.innerHTML=label;b.onclick=()=>{menu.classList.remove('on');menu.style.display='';fn()};menu.appendChild(b)};
  add('📄 PDF + Mindmap',()=>{const f=$('#fileFiles');if(f)f.click()});
  add('🔌 Connectors',openConnectors);
  add('✨ Skills',openSkills);
  add('🧠 Artifacts',goArtifacts);}
 const side=$('#side');
 if(side&&!side.dataset.j){side.dataset.j=1;const nav=side.querySelector('nav')||side;
  const mk=(label,fn)=>{const b=document.createElement('button');b.className='navbtn';b.innerHTML=label;b.onclick=fn;const setBtn=$('#openSettings');if(setBtn&&setBtn.parentNode) setBtn.parentNode.insertBefore(b,setBtn);else nav.appendChild(b)};
  mk('🔌&nbsp; Connectors',openConnectors);mk('✨&nbsp; Skills',openSkills);}
 const tabs=$('.tabs');
 if(tabs&&!tabs.querySelector('[data-view="artifacts"]')){const b=document.createElement('button');b.dataset.view='artifacts';b.innerHTML='<span class="ti">🧠</span>Artifacts';b.onclick=goArtifacts;tabs.appendChild(b)}
 const av=$('#view-artifacts');
 if(av&&!av.querySelector('#j-sample')){const b=document.createElement('button');b.id='j-sample';b.className='j-btn';b.style.margin='4px 0 14px';b.textContent='＋ Create a sample mindmap';
  b.onclick=()=>{const text='Photosynthesis is how plants make food.\nLight reactions capture sunlight in chloroplasts.\nThe Calvin cycle builds sugar from carbon dioxide.\nChlorophyll is the green pigment that absorbs light.\nOxygen is released as a by-product.\nFactors affecting photosynthesis include light intensity, carbon dioxide and temperature.';
   saveArtifact({title:'Photosynthesis (sample)',svg:mindmapSVG('Photosynthesis',topicsFromText(text,'Photosynthesis')),summary:'How plants turn sunlight, water and carbon dioxide into sugar and oxygen.',text,date:new Date().toLocaleDateString()});toast('🧠 Sample mindmap created — tap it to open.')};
  const grid=$('#artifactGrid');av.insertBefore(b,grid);}
 renderMyArtifacts();}

function init(){applySettings();decorate();setupMic();setupFiles();setupMenus();buildSettings();
 $$('#modelLabel,#modelLabel2').forEach(e=>{if(S.model)e.textContent=S.model});
 window.ZevuJaddo={speak,openConnectors,openSkills,goArtifacts,mindmapSVG,topicsFromText,version:'jaddo-v2'};
 console.log('Zevu Jaddo upgrade loaded ✓');}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();

/* Close helpers: host app uses .open class; PDF chip container may be hidden */
document.addEventListener('click',function(e){var id=e.target&&e.target.id;if(['js-done','js-test-mic','js-conn','js-skills','js-art'].indexOf(id)>-1)setTimeout(function(){var o=document.querySelector('#settingsOverlay');if(o)o.classList.remove('open')},0);if(e.target.closest&&e.target.closest('#plusMenu'))setTimeout(function(){var m=document.querySelector('#plusMenu');if(m)m.classList.remove('open')},0)},true);
new MutationObserver(function(){var a=document.querySelector('#atts');if(a&&a.querySelector('.j-chip'))a.style.display='flex'}).observe(document.body,{childList:true,subtree:true});

/* Keep host app's #histCount alive after Settings rebuild */
(function(){function fix(){if(!document.querySelector('#histCount')){var s=document.createElement('span');s.id='histCount';s.style.display='none';document.body.appendChild(s)}}fix();new MutationObserver(fix).observe(document.body,{childList:true,subtree:true})})();
