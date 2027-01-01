/* Zevu AI — full-screen Muse-format Settings + local account (sign in/up/out, guest).
   Passwords: salted SHA-256 hash in localStorage only — never plain, never shown. */
(function(){
'use strict';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const store={get(k,d){try{const v=JSON.parse(localStorage.getItem(k));return v??d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}},del(k){try{localStorage.removeItem(k)}catch(e){}}};
let S=Object.assign({name:'Siva',theme:'dark',accent:'#2dd4bf',font:16,voice:'',rate:1,pitch:1.05,autoSpeak:false,micLang:'en-IN',enterSend:true,reduceMotion:false,model:'GPT',notifications:true},store.get('zevu_settings_v2',{}));
const saveS=()=>store.set('zevu_settings_v2',S);
const users=()=>store.get('zevu_users_v1',{});
const session=()=>store.get('zevu_session_v1',null);
let authMode='in',authErr='',authMsg='';

async function hashPw(pw,salt){
  const data=new TextEncoder().encode(salt+'::'+pw);
  if(crypto&&crypto.subtle){const buf=await crypto.subtle.digest('SHA-256',data);
    return [...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,'0')).join('');}
  let h=0x811c9dc5;for(let r=0;r<5000;r++)for(const b of data){h^=b;h=Math.imul(h,0x01000193)>>>0}
  return 'fnv'+h.toString(16);}
const newSalt=()=>[...crypto.getRandomValues(new Uint8Array(12))].map(b=>b.toString(16).padStart(2,'0')).join('');

const css=document.createElement('style');css.textContent=`
#settingsOverlay{padding:0!important;background:#171717!important;place-items:stretch!important}
#settingsOverlay.open{display:block!important}
#settingsOverlay .modal{max-width:none!important;width:100%!important;height:100dvh;max-height:none!important;border:0!important;border-radius:0!important;background:#171717!important;padding:0!important;overflow-y:auto}
.zs-wrap{max-width:720px;margin:0 auto;padding:18px 18px 90px}
.zs-head{display:flex;align-items:center;gap:12px;padding:8px 0 18px;position:sticky;top:0;background:#171717;z-index:2}
.zs-back{width:40px;height:40px;border-radius:50%;background:#2a2a2a;font-size:20px;display:grid;place-items:center}
.zs-head h2{margin:0;font-size:24px}
.zs-profile{display:flex;gap:16px;align-items:center;background:linear-gradient(135deg,#2a2a2a,#232323);border:1px solid #3a3a3a;border-radius:22px;padding:20px}
.zs-profile img{width:72px;height:72px;border-radius:50%;object-fit:cover;border:3px solid #f9a8d455}
.zs-profile h3{margin:0 0 3px;font-size:20px}.zs-profile p{margin:0;color:#b4b4b4;font-size:13.5px}
.zs-plan{display:inline-block;margin-top:8px;background:#3a3a3a;border-radius:999px;padding:4px 12px;font-size:12.5px;font-weight:600}
.zs-usage{height:8px;background:#333;border-radius:99px;margin-top:14px;overflow:hidden}.zs-usage i{display:block;height:100%;width:22%;background:linear-gradient(90deg,#8b5cf6,#38bdf8);border-radius:99px}
.zs-prices{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:14px 0 4px}
.zs-price{background:#232323;border:1px solid #383838;border-radius:16px;padding:14px 8px;text-align:center}
.zs-price.best{border-color:#e8a184}.zs-price b{font-size:19px;display:block}.zs-price span{color:#b4b4b4;font-size:12px}
@media(max-width:560px){.zs-prices{grid-template-columns:1fr 1fr}}
.zs-sec{font-size:12px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#8e8e8e;margin:26px 4px 8px}
.zs-group{background:#232323;border:1px solid #333;border-radius:18px;overflow:hidden}
.zs-row{display:flex;align-items:center;gap:13px;width:100%;text-align:left;padding:15px 16px;border-top:1px solid #303030;color:#ececec}
.zs-row:first-child{border-top:0}.zs-row:hover{background:#2a2a2a}
.zs-row .ic{font-size:20px;width:28px;text-align:center;flex:0 0 28px}
.zs-row .grow{flex:1;min-width:0}.zs-row b{font-size:15px;display:block}
.zs-row small{display:block;color:#a8a8a8;font-size:12.5px;margin-top:2px;line-height:1.45}
.zs-chev{color:#8e8e8e;font-size:20px;transition:.2s}.zs-row.open .zs-chev{transform:rotate(90deg)}
.zs-panel{display:none;padding:4px 16px 16px 57px;border-top:1px solid #2c2c2c}
.zs-panel.open{display:block}
.zs-panel select,.zs-panel input[type=text],.zs-panel input[type=email],.zs-panel input[type=password]{background:#171717;color:#fff;border:1px solid #424242;border-radius:11px;padding:10px 12px;width:100%;margin:6px 0;font:inherit}
.zs-panel label{font-size:13px;color:#b4b4b4;display:block;margin-top:10px}
.zs-panel input[type=range]{width:100%;accent-color:#2dd4bf}
.zs-btn{display:inline-block;background:#ececec;color:#171717;font-weight:700;border-radius:12px;padding:11px 18px;margin:8px 8px 0 0;text-decoration:none}
.zs-btn.ghost{background:#2f2f2f;color:#ececec;border:1px solid #454545}
.zs-btn.danger{background:none;color:#ff9c8a;border:1px solid #5a342c}
.zs-switch{width:48px;height:28px;border-radius:999px;background:#444;position:relative;flex:0 0 48px}
.zs-switch:after{content:'';position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:#fff;transition:.18s}
.zs-switch.on{background:#0f766e}.zs-switch.on:after{left:23px}
.zs-tabs{display:flex;background:#171717;border:1px solid #3a3a3a;border-radius:999px;padding:4px;margin:10px 0}
.zs-tabs button{flex:1;padding:9px;border-radius:999px;color:#b4b4b4;font-weight:600}
.zs-tabs button.on{background:#ececec;color:#171717}
.zs-err{background:#4a2320;border:1px solid #7f3a33;color:#ffb4a6;border-radius:12px;padding:10px 13px;font-size:13.5px;margin:8px 0}
.zs-ok{background:#123a2e;border:1px solid #1f6b52;color:#9fe8c8;border-radius:12px;padding:10px 13px;font-size:13.5px;margin:8px 0}
.zs-note{color:#8e8e8e;font-size:12.5px;line-height:1.55}
.zs-links a{color:#e8a184;font-weight:600;text-decoration:none;margin-right:14px;line-height:2.1}`;
document.head.appendChild(css);

function displayName(){const s=session();return s?s.name:(S.name||'Siva');}
function syncProfile(){
  const s=session();const u=$('.sidefoot .user');
  if(u){const b=u.querySelector('b');if(b)b.textContent=s?(s.guest?'Guest':s.name.toUpperCase()):'KURUVA SIVA';
    const av=u.querySelector('.ava2');if(av)av.textContent=(s?s.name:'S').slice(0,1).toUpperCase();}
}
const sel=(id,opts,val)=>`<select id="${id}">${opts.map(o=>`<option value="${esc(o[0])}" ${String(o[0])===String(val)?'selected':''}>${esc(o[1])}</option>`).join('')}</select>`;
const sw=(id,on)=>`<button class="zs-switch ${on?'on':''}" id="${id}" aria-label="Toggle"></button>`;
const row=(icon,name,desc,panelId,ctrl)=>`<button class="zs-row" ${panelId?`data-panel="${panelId}"`:''}><span class="ic">${icon}</span><span class="grow"><b>${name}</b><small>${desc}</small></span>${ctrl||'<span class="zs-chev">›</span>'}</button>${panelId?`<div class="zs-panel" id="panel-${panelId}"></div>`:''}`;

function authHTML(){
  const s=session();
  if(s&&!s.guest)return `<div class="zs-ok">✅ Signed in as <b>${esc(s.name)}</b> (${esc(s.email)})</div>
    <p class="zs-note">Account saved on this device. Password is stored only as a secure hash — never shown.</p>
    <button class="zs-btn danger" id="zs-signout">Sign out</button>`;
  return `${s&&s.guest?'<div class="zs-ok">👤 You are using Zevu as <b>Guest</b>.</div>':''}
  <div class="zs-tabs"><button id="zs-tab-in" class="${authMode==='in'?'on':''}">Sign in</button><button id="zs-tab-up" class="${authMode==='up'?'on':''}">Sign up</button></div>
  ${authErr?`<div class="zs-err">⚠️ ${esc(authErr)}</div>`:''}${authMsg?`<div class="zs-ok">✅ ${esc(authMsg)}</div>`:''}
  ${authMode==='up'?`<label>Your name</label><input type="text" id="zs-name" placeholder="e.g. Kuruva Siva" autocomplete="name">`:''}
  <label>Email</label><input type="email" id="zs-email" placeholder="you@example.com" autocomplete="email">
  <label>Password</label><input type="password" id="zs-pass" placeholder="${authMode==='up'?'Minimum 6 characters':'Your password'}" autocomplete="${authMode==='up'?'new-password':'current-password'}">
  <button class="zs-btn" id="zs-auth-go">${authMode==='up'?'Create account':'Sign in'}</button>
  <button class="zs-btn ghost" id="zs-guest">Continue as Guest</button>
  <div style="margin-top:14px"><a class="zs-btn ghost" target="_blank" rel="noopener" href="https://accounts.google.com/">G&nbsp; Sign in with Google ↗</a></div>
  <p class="zs-note">Google button opens the official Google site only. Full Google sign-in inside Zevu needs backend OAuth setup (pending) — Zevu never sees or shows your Google password. Local account password is saved only as a salted hash on this device.</p>`;
}

function build(){
  const ov=$('#settingsOverlay');if(!ov)return;
  const modal=ov.querySelector('.modal')||ov;
  const s=session();const name=displayName();
  const voices=('speechSynthesis' in window)?speechSynthesis.getVoices():[];
  modal.innerHTML=`<div class="zs-wrap">
  <div class="zs-head"><button class="zs-back" id="zs-close" aria-label="Back">‹</button><h2>Settings</h2></div>
  <div class="zs-profile"><img src="jaddo-avatar.webp?v=3" alt="Jaddo">
    <div style="flex:1;min-width:0"><h3>${esc(s&&!s.guest?name:'KURUVA SIVA')}</h3>
    <p>${s?(s.guest?'Guest mode':'Signed in · '+esc(s.email)):'Jaddo is your Zevu assistant'}</p>
    <span class="zs-plan">Free plan</span>
    <div class="zs-usage"><i></i></div><p style="margin-top:6px;font-size:12px">Free usage · resets daily</p></div></div>
  <div class="zs-prices">
    <div class="zs-price"><b>₹199</b><span>1 month</span></div>
    <div class="zs-price"><b>₹499</b><span>3 months</span></div>
    <div class="zs-price"><b>₹899</b><span>6 months</span></div>
    <div class="zs-price best"><b>₹1,499</b><span>1 year · Best</span></div></div>

  <div class="zs-sec">Account</div><div class="zs-group">
    ${row('👤','Account',s?(s.guest?'Guest mode':'Signed in as '+esc(s.name)):'Sign in / Sign up','account')}
  </div>
  <div class="zs-sec">Preferences</div><div class="zs-group">
    ${row('🎨','Appearance','Theme, accent, text size','appearance')}
    ${row('🔊','Voice','Speaker, mic, auto-speak','voice')}
    ${row('🔔','Notifications','Daily jobs & reminders',null,sw('zs-notif',S.notifications!==false))}
  </div>
  <div class="zs-sec">Zevu</div><div class="zs-group">
    ${row('🔌','Connectors','Gmail, Drive, Instagram & more','connectors')}
    ${row('🧠','Memory','Chats saved on this device','memory')}
    ${row('🔒','Privacy','Secure password & your data','privacy')}
  </div>
  <div class="zs-sec">Support</div><div class="zs-group">
    ${row('💬','Help','How to use Jaddo','help')}
    ${row('✦','About','Zevu AI by KURUVA SIVA','about')}
  </div>
  <p class="zs-note" style="text-align:center;margin-top:22px">Zevu AI · Jaddo assistant · settings saved on this device</p>
  </div>`;

  const P=id=>modal.querySelector('#panel-'+id);
  P('account').innerHTML=authHTML();
  P('appearance').innerHTML=`
    <label>Your name (Jaddo greeting)</label><input type="text" id="zs-setname" value="${esc(S.name)}">
    <label>Default model</label>${sel('zs-model',[['GPT','GPT'],['Claude','Claude'],['Gemini','Gemini'],['Llama','Llama']],S.model)}
    <label>Theme</label>${sel('zs-theme',[['dark','Dark'],['darker','Darker']],S.theme)}
    <label>Accent color</label>${sel('zs-accent',[['#2dd4bf','Teal'],['#f59e0b','Amber'],['#f472b6','Pink'],['#38bdf8','Sky'],['#a78bfa','Violet']],S.accent)}
    <label>Text size</label>${sel('zs-font',[['14','Small'],['16','Normal'],['18','Large'],['20','Extra large']],S.font)}
    <label>Reduce motion</label>${sw('zs-motion',S.reduceMotion)}
    <label>Enter to send</label>${sw('zs-enter',S.enterSend)}`;
  P('voice').innerHTML=`
    <label>Speaker voice</label>${sel('zs-voice',[['','Auto (Indian English first)']].concat(voices.map(v=>[v.name,v.name+' · '+v.lang])),S.voice)}
    <label>Speaking speed</label><input type="range" id="zs-rate" min="0.6" max="1.6" step="0.1" value="${S.rate}">
    <label>Voice pitch</label><input type="range" id="zs-pitch" min="0.6" max="1.6" step="0.05" value="${S.pitch}">
    <label>Auto-speak replies</label>${sw('zs-auto',S.autoSpeak)}
    <label>Mic language</label>${sel('zs-lang',[['en-IN','English (India)'],['en-US','English (US)'],['te-IN','Telugu'],['hi-IN','Hindi'],['ta-IN','Tamil'],['kn-IN','Kannada'],['ml-IN','Malayalam']],S.micLang)}
    <div><button class="zs-btn ghost" id="zs-test-tts">🔊 Test speaker</button></div>`;
  P('connectors').innerHTML=`<p class="zs-note">Connect opens the official site — sign-in stays there, Zevu never sees your password. Full in-app connection needs backend OAuth (pending).</p>
    <div class="zs-links">
    <a target="_blank" rel="noopener" href="https://mail.google.com">✉️ Gmail ↗</a>
    <a target="_blank" rel="noopener" href="https://drive.google.com">📁 Drive ↗</a>
    <a target="_blank" rel="noopener" href="https://calendar.google.com">📅 Calendar ↗</a>
    <a target="_blank" rel="noopener" href="https://www.instagram.com">📷 Instagram ↗</a>
    <a target="_blank" rel="noopener" href="https://web.whatsapp.com">💬 WhatsApp ↗</a>
    <a target="_blank" rel="noopener" href="https://www.linkedin.com">💼 LinkedIn ↗</a>
    <a target="_blank" rel="noopener" href="https://github.com">🐙 GitHub ↗</a></div>`;
  let chatCount=0;try{chatCount=(JSON.parse(localStorage.getItem('zevu_chats_v2')||'[]')).length}catch(e){}
  P('memory').innerHTML=`<p class="zs-note">${chatCount} saved chat${chatCount===1?'':'s'} on this device.</p>
    <button class="zs-btn ghost" id="zs-export">⬇ Export chats</button>
    <button class="zs-btn danger" id="zs-clear">Clear recent chats</button>`;
  P('privacy').innerHTML=`<p class="zs-note">🔒 Passwords are never shown in Zevu and never saved in plain text — local account uses a salted hash. Sign-in for Gmail/Drive/etc. happens only on official sites / secure vault. Chats, files and settings stay in your browser; PDFs are read on your device.</p>
    <a class="zs-btn ghost" href="privacy.html">Privacy policy</a>`;
  P('help').innerHTML=`<p class="zs-note">Ask Jaddo: “hello”, “who are you”, “pricing”, “jobs”, “connect Gmail”. Tap 🎙 to speak, 🔊 on a reply to listen, + to attach photos/files/PDF.</p>`;
  P('about').innerHTML=`<p class="zs-note">Zevu AI by <b>KURUVA SIVA</b> · Assistant: Jaddo (pink) · Logo: spark ✦<br>Zevu Plus ₹199/month · ₹499/3 months · ₹899/6 months · ₹1,499/year</p>`;

  /* expand rows */
  modal.querySelectorAll('[data-panel]').forEach(b=>b.onclick=()=>{
    const p=P(b.dataset.panel);const was=p.classList.contains('open');
    modal.querySelectorAll('.zs-panel').forEach(x=>x.classList.remove('open'));
    modal.querySelectorAll('[data-panel]').forEach(x=>x.classList.remove('on','open'));
    if(!was){p.classList.add('open');b.classList.add('open');}
  });
  const close=()=>{ov.classList.remove('open','on');ov.style.display='';};
  modal.querySelector('#zs-close').onclick=close;

  /* controls wired to same settings store */
  const bind=(id,key,cast)=>{const el=modal.querySelector('#'+id);if(el)el.onchange=()=>{S[key]=cast?cast(el.value):el.value;saveS();
    document.documentElement.style.setProperty('--j-accent',S.accent);
    document.body.classList.toggle('j-reduce',!!S.reduceMotion);}};
  bind('zs-setname','name');bind('zs-theme','theme');bind('zs-accent','accent');
  bind('zs-font','font',Number);bind('zs-voice','voice');bind('zs-lang','micLang');
  bind('zs-rate','rate',Number);bind('zs-pitch','pitch',Number);
  const mb=modal.querySelector('#zs-model');if(mb)mb.onchange=()=>{S.model=mb.value;saveS();
    $$('#modelLabel,#modelLabel2').forEach(e=>e.textContent=S.model);};
  const tog=(id,key)=>{const el=modal.querySelector('#'+id);if(el)el.onclick=e=>{e.stopPropagation();
    S[key]=!S[key];el.classList.toggle('on',S[key]);saveS();
    document.body.classList.toggle('j-reduce',!!S.reduceMotion);}};
  tog('zs-motion','reduceMotion');tog('zs-auto','autoSpeak');tog('zs-enter','enterSend');tog('zs-notif','notifications');
  const tts=modal.querySelector('#zs-test-tts');if(tts)tts.onclick=()=>{
    if('speechSynthesis' in window){speechSynthesis.cancel();
      speechSynthesis.speak(new SpeechSynthesisUtterance('Hello '+displayName()+'! I am Jaddo, your Zevu assistant.'));}};
  const ex=modal.querySelector('#zs-export');if(ex)ex.onclick=()=>{
    const u=URL.createObjectURL(new Blob([localStorage.getItem('zevu_chats_v2')||'[]'],{type:'application/json'}));
    const a=document.createElement('a');a.href=u;a.download='zevu-chats.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),2000);};
  const cl=modal.querySelector('#zs-clear');if(cl)cl.onclick=()=>{localStorage.removeItem('zevu_chats_v2');build();openPanel('memory');};

  /* auth wiring */
  const reopen=()=>{build();openPanel('account');syncProfile();};
  const ti=modal.querySelector('#zs-tab-in'),tu=modal.querySelector('#zs-tab-up');
  if(ti)ti.onclick=()=>{authMode='in';authErr='';authMsg='';reopen();};
  if(tu)tu.onclick=()=>{authMode='up';authErr='';authMsg='';reopen();};
  const guest=modal.querySelector('#zs-guest');
  if(guest)guest.onclick=()=>{store.set('zevu_session_v1',{guest:true,name:'Guest'});authErr='';authMsg='';reopen();};
  const out=modal.querySelector('#zs-signout');
  if(out)out.onclick=()=>{store.del('zevu_session_v1');authMode='in';authMsg='Signed out. See you soon!';authErr='';reopen();};
  const go=modal.querySelector('#zs-auth-go');
  if(go)go.onclick=async()=>{
    const email=(modal.querySelector('#zs-email').value||'').trim().toLowerCase();
    const pass=modal.querySelector('#zs-pass').value||'';
    const fail=m=>{authErr=m;authMsg='';const keep={email};reopen();
      const e2=$('#zs-email');if(e2)e2.value=keep.email;};
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return fail('Enter a valid email address.');
    if(pass.length<6)return fail('Password must be at least 6 characters.');
    const all=users();
    if(authMode==='up'){
      const name=(modal.querySelector('#zs-name').value||'').trim();
      if(name.length<2)return fail('Enter your name.');
      if(all[email])return fail('Account already exists for this email — please Sign in.');
      const salt=newSalt();all[email]={name,salt,hash:await hashPw(pass,salt),created:Date.now()};
      store.set('zevu_users_v1',all);
      store.set('zevu_session_v1',{email,name});
      S.name=name.split(' ')[0];saveS();authErr='';authMsg='Account created — welcome, '+name+'!';reopen();
    }else{
      const u=all[email];
      if(!u)return fail('No account for this email — please Sign up first.');
      if(await hashPw(pass,u.salt)!==u.hash)return fail('Wrong password. Try again.');
      store.set('zevu_session_v1',{email,name:u.name});
      S.name=u.name.split(' ')[0];saveS();authErr='';authMsg='Welcome back, '+u.name+'!';reopen();
    }};
  const passEl=modal.querySelector('#zs-pass');
  if(passEl)passEl.onkeydown=e=>{if(e.key==='Enter'&&go)go.click();};
  syncProfile();
}
function openPanel(id){const b=document.querySelector(`[data-panel="${id}"]`);
  const p=document.querySelector('#panel-'+id);
  if(b&&p){p.classList.add('open');b.classList.add('open');}}
function openSettings(){build();const ov=$('#settingsOverlay');
  ov.style.display='';ov.classList.add('open');}
document.addEventListener('click',e=>{
  const t=e.target.closest&&e.target.closest('#openSettings,#tabSettings');
  if(t){e.preventDefault();e.stopPropagation();openSettings();}
},true);
build();syncProfile();
window.ZevuSettings={open:openSettings,build};
})();
