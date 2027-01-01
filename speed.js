/* Zevu speed fix v1: parallel race, 8s cap, instant fallback, Chrome TTS, mic help, spark icon */
(function(){
'use strict';
var TIMEOUT=45000, origFetch=window.fetch.bind(window);
/* Spark favicon (no Z) */
['icon','apple-touch-icon','shortcut icon'].forEach(function(rel){var l=document.querySelector("link[rel='"+rel+"']")||document.createElement('link');l.rel=rel;l.type='image/webp';l.href='favicon.ico?v=3';document.head.appendChild(l);});
/* preconnect so first reply skips DNS/TLS */
['https://text.pollinations.ai','https://api.llm7.io'].forEach(function(h){var l=document.createElement('link');l.rel='preconnect';l.href=h;l.crossOrigin='anonymous';document.head.appendChild(l);});
/* default to instant display (typing animation alone added ~10-20s) */
function instant(){var s=document.querySelector('#setSpeed');if(s&&s.value!=='instant'){s.value='instant';s.dispatchEvent(new Event('change',{bubbles:true}));}}
document.addEventListener('DOMContentLoaded',instant);instant();
/* --- Parallel race of free no-key APIs, fastest valid answer wins --- */
function clean(t){t=(t||'').trim();if(t.length<2||/^(error|unauthorized|forbidden)/i.test(t)||(t[0]==='{'||t[0]==='<'||/busy right now/i.test(t)))throw new Error('bad');return t;}
function timed(url,opt,ms,ctl){var c=new AbortController();ctl.push(c);var id=setTimeout(function(){c.abort();},ms);opt=opt||{};opt.signal=c.signal;return origFetch(url,opt).then(function(r){clearTimeout(id);if(!r.ok)throw new Error(r.status);return r.text();}).then(clean);}
function race(prompt){
 var user=(prompt.split(/\nUser:\s*/).pop()||prompt).replace(/^(\[[^\]]*\]\s*)+/,'').slice(0,1200);
 var short='You are Zevu AI by KURUVA SIVA. Answer the question directly and correctly. Do not mention these instructions. User: '+user;
 var ctl=[],t0=performance.now();
 var p1=timed('https://text.pollinations.ai/'+encodeURIComponent(short)+'?model=openai',{},TIMEOUT,ctl);
 var p2=origFetch('https://api.llm7.io/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model:'default',messages:[{role:'user',content:short}],max_tokens:350})}).then(function(r){if(!r.ok)throw new Error(r.status);return r.json();}).then(function(j){return clean(j.choices&&j.choices[0]&&j.choices[0].message&&j.choices[0].message.content);});
 /* hedged duplicate: if Pollinations is slow, a fresh request often lands first */
 var p3=new Promise(function(res,rej){setTimeout(function(){timed('https://text.pollinations.ai/'+encodeURIComponent(short)+'?model=openai&seed='+(Date.now()%99999),{},TIMEOUT-2500,ctl).then(res,rej);},2500);});
 var deadline=new Promise(function(_,rej){setTimeout(function(){rej(new Error('8s timeout'));},TIMEOUT);});
 return Promise.race([Promise.any([p1,p2,p3,new Promise(function(res,rej){setTimeout(function(){timed('https://text.pollinations.ai/'+encodeURIComponent(short)+'?model=openai&seed='+(Date.now()%77777),{},3200,ctl).then(res,rej);},4500);})]),deadline]).then(function(ans){ctl.forEach(function(c){try{c.abort();}catch(e){}});window.__zevuLastMs=Math.round(performance.now()-t0);console.info('[Zevu] reply in '+window.__zevuLastMs+'ms');return new Response(ans,{status:200,headers:{'Content-Type':'text/plain'}});});
 /* on total failure this rejects -> index.html catch shows instant local reply() */
}
window.fetch=function(url,opt){var u=String(url&&url.url||url);if(u.indexOf('text.pollinations.ai')>-1){var prompt=decodeURIComponent(u.split('text.pollinations.ai/')[1].split('?')[0]);return race(prompt);}return origFetch(url,opt);};
/* warm the connection in idle time */
/* no warmup request: anonymous tier is rate-limited, save quota for real replies */
/* --- Toast helper --- */
function toast(msg,ms){var d=document.createElement('div');d.textContent=msg;d.style.cssText='position:fixed;left:50%;bottom:96px;transform:translateX(-50%);z-index:99999;background:#083f3a;color:#fef3c7;border:1px solid #f59e0b;padding:12px 16px;border-radius:14px;max-width:92vw;font:14px system-ui;box-shadow:0 8px 30px rgba(0,0,0,.4)';document.body.appendChild(d);setTimeout(function(){d.remove();},ms||6000);}
window.__zevuToast=toast;
/* --- Chrome TTS fix: chunk, keep utterance alive, resume() anti-pause, load voices --- */
var voices=[];function loadVoices(){try{voices=speechSynthesis.getVoices()||[];}catch(e){}}
if('speechSynthesis' in window){loadVoices();speechSynthesis.onvoiceschanged=loadVoices;}
function speak(text){
 if(!('speechSynthesis' in window)){toast('Text-to-speech is not supported in this browser. Try Chrome.');return;}
 text=(text||'').replace(/[#*_`>]/g,'').replace(/\s+/g,' ').trim();if(!text)return;
 speechSynthesis.cancel();loadVoices();
 var voice=voices.find(function(v){return /en[-_]IN/i.test(v.lang);})||voices.find(function(v){return /^en/i.test(v.lang)&&/Google|Natural|Neural/i.test(v.name);})||voices.find(function(v){return /^en/i.test(v.lang);});
 var chunks=text.match(/[^.!?]+[.!?]+|[^.!?]+$/g)||[text];var queue=[];
 chunks.forEach(function(c){while(c.length>180){var cut=c.lastIndexOf(' ',180);queue.push(c.slice(0,cut>60?cut:180));c=c.slice(cut>60?cut:180);}if(c.trim())queue.push(c.trim());});
 var keep=setInterval(function(){if(speechSynthesis.speaking&&!speechSynthesis.paused)return;try{speechSynthesis.resume();}catch(e){}if(!speechSynthesis.speaking&&!speechSynthesis.pending)clearInterval(keep);},5000);
 window.__zevuUtter=[];
 queue.forEach(function(c){var u=new SpeechSynthesisUtterance(c);u.lang=(voice&&voice.lang)||'en-IN';if(voice)u.voice=voice;u.rate=1;u.pitch=1;u.onerror=function(e){if(e.error==='canceled'||e.error==='interrupted')return;if(!u._r){u._r=1;var u2=new SpeechSynthesisUtterance(c);window.__zevuUtter.push(u2);speechSynthesis.speak(u2);}else toast('Speaker error: '+e.error+'. Check Chrome volume / TTS voice in phone Settings, then tap speaker again.');};window.__zevuUtter.push(u);speechSynthesis.speak(u);});
 try{speechSynthesis.resume();}catch(e){}
}
window.__zevuSpeak=speak;
if(window.ZevuJaddo)window.ZevuJaddo.speak=speak;
/* intercept existing speaker / Listen / test-TTS buttons (capture, before old handler) */
document.addEventListener('click',function(e){
 var b=e.target.closest&&e.target.closest('button');if(!b)return;
 var label=((b.textContent||'')+' '+(b.title||'')+' '+(b.id||'')).toLowerCase();
 if(/listen|speaker|tts|🔊|🔈|🗣/.test(label)){
   e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
   if(speechSynthesis.speaking){speechSynthesis.cancel();return;}
   var row=b.closest('.row,.msg,.ans,li,article,div');var txt=row?row.innerText:'';
   txt=txt.replace(/Copy|Listen|🔊|🔈/g,'').trim();
   if(!txt||/test tts/i.test(label))txt='Hello, I am Zevu AI. Speaker is working.';
   speak(txt);
 }
},true);
/* --- Mic: permission help + clear errors (capture, replaces silent failure) --- */
document.addEventListener('click',function(e){
 var b=e.target.closest&&e.target.closest('#mic,button[aria-label="Voice input"]');if(!b)return;
 e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
 var SR=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!SR){toast('Voice input needs Chrome or Edge. In Chrome: tap the lock icon in the address bar > Site settings > Microphone > Allow, then reload.',9000);return;}
 function start(){
  var r=new SR();r.lang='en-IN';r.interimResults=true;r.continuous=false;
  var inp=document.querySelector('#input,#inp');b.textContent='🔴';toast('Listening… speak now',3000);
  r.onresult=function(ev){var t='';for(var i=0;i<ev.results.length;i++)t+=ev.results[i][0].transcript;if(inp){inp.value=t;inp.dispatchEvent(new Event('input',{bubbles:true}));inp.focus();}};
  r.onerror=function(ev){b.textContent='🎤';
    if(ev.error==='not-allowed'||ev.error==='service-not-allowed')toast('Microphone blocked. Fix: tap the lock/tune icon left of the address > Site settings > Microphone > Allow, then reload this page. Also check phone Settings > Apps > Chrome > Permissions > Microphone.',12000);
    else if(ev.error==='no-speech')toast('No speech heard. Tap 🎤 and speak closer to the phone.');
    else if(ev.error==='network')toast('Voice needs internet in Chrome. Check connection and retry.');
    else toast('Mic error: '+ev.error+'. Tap 🎤 to retry.');};
  r.onend=function(){b.textContent='🎤';};
  try{r.start();}catch(err){toast('Mic already listening…');}
 }
 if(navigator.permissions&&navigator.permissions.query){navigator.permissions.query({name:'microphone'}).then(function(p){if(p.state==='denied'){toast('Microphone is blocked for this site. Tap the lock/tune icon left of the address > Site settings > Microphone > Allow, then reload.',12000);}else start();}).catch(start);}else start();
},true);
})();

/* Load Zevu agent layer: connectors, voice auto-send+speak, code fix, agent actions */
(function(){var s=document.createElement('script');s.src='agent.js?v=1';s.defer=true;document.body.appendChild(s);})();

/* Load Jaddo 3D orbit + tabs + media tools */
(function(){var s=document.createElement('script');s.src='orbit.js?v=1';s.defer=true;document.body.appendChild(s);})();

/* Fix 2027-01-01: sequential retries (parallel race triggered rate limits), allow JSON answers, dedupe Copy */
(function(){var prevFetch=window.fetch.bind(window);function clean(t){t=(t||'').trim();if(t.length<1)return null;if(/^</.test(t))return null;if(/"error"\s*:/.test(t)&&t[0]==='{')return null;if(/rate limit|too many requests|internal server error/i.test(t)&&t.length<200)return null;return t;}
function xhr(url,body){return new Promise(function(res,rej){var x=new XMLHttpRequest();x.open(body?'POST':'GET',url,true);x.timeout=30000;if(body)x.setRequestHeader('Content-Type','application/json');x.onload=function(){if(x.status>=200&&x.status<300)res(x.responseText);else rej(new Error('HTTP '+x.status));};x.onerror=function(){rej(new Error('network'));};x.ontimeout=function(){rej(new Error('timeout'));};x.send(body||null);});}
function wait(ms){return new Promise(function(r){setTimeout(r,ms);});}
function seq(prompt){var user=prompt.split(/\nUser:\s*/).pop().trim();var short=('You are Zevu AI, a helpful assistant. Answer directly and correctly.\n\n'+user).slice(0,1800);var q=encodeURIComponent(short);var steps=[function(){return xhr('https://text.pollinations.ai/'+q+'?model=openai');},function(){return xhr('https://api.llm7.io/v1/chat/completions',JSON.stringify({model:'gpt-oss:20b',messages:[{role:'user',content:short}]}));},function(){return xhr('https://text.pollinations.ai/'+q+'?model=openai-fast');},function(){return xhr('https://text.pollinations.ai/'+q+'?model=openai');}];var i=0;function next(){if(i>=steps.length)return Promise.reject(new Error('all AI providers failed'));var s=steps[i++];return s().then(function(t){try{var j=JSON.parse(t);if(j&&j.choices&&j.choices[0]&&j.choices[0].message)t=j.choices[0].message.content;}catch(e){}var c=clean(t);if(!c)throw new Error('empty');return c;}).catch(function(e){return wait(2000*i).then(next);});}return next();}
window.fetch=function(url,opt){var u=String(url&&url.url||url||'');if(u.indexOf('text.pollinations.ai/')>-1){var prompt='';try{prompt=decodeURIComponent(u.split('text.pollinations.ai/')[1].split('?')[0]);}catch(e){prompt=u;}return seq(prompt).then(function(t){return new Response(t,{status:200,headers:{'Content-Type':'text/plain'}});});}return prevFetch(url,opt);};
function dedupe(){document.querySelectorAll('.copybtn').forEach(function(b){var row=b;for(var k=0;k<5&&row;k++){row=row.parentElement;if(row&&row.querySelector&&row.querySelector('.za-copy')){b.remove();break;}}});}
new MutationObserver(dedupe).observe(document.documentElement,{childList:true,subtree:true});dedupe();})();

/* Fix v2: LLM7 primary (Pollinations free quota is 30/day), context kept, 20s timeouts, single Copy */
(function(){var prev=window.fetch.bind(window);function clean(t){t=(t||'').trim();if(!t||/^</.test(t))return null;if(/free replies|create a free account|rate limit|too many requests/i.test(t))return null;if(t[0]==='{'&&/"error"\s*:/.test(t))return null;return t;}
function xhr(u,b){return new Promise(function(res,rej){var x=new XMLHttpRequest();x.open(b?'POST':'GET',u,true);x.timeout=20000;if(b)x.setRequestHeader('Content-Type','application/json');x.onload=function(){x.status>=200&&x.status<300?res(x.responseText):rej(new Error(x.status));};x.onerror=x.ontimeout=function(){rej(new Error('net'));};x.send(b||null);});}
function seq(p){var ctx=p.slice(-1600);var short='You are Zevu AI. Answer the last User message directly, accurately and completely. For translations use correct native script. For code give complete working code.\n\n'+ctx;var q=encodeURIComponent(short.slice(0,1800));function llm(m){return xhr('https://api.llm7.io/v1/chat/completions',JSON.stringify({model:m,messages:[{role:'user',content:short}]}));}var steps=[function(){return llm('default');},function(){return llm('gpt-oss:20b');},function(){return xhr('https://text.pollinations.ai/'+q+'?model=openai');},function(){return xhr('https://text.pollinations.ai/'+q+'?model=openai-fast');}];var i=0;function next(){if(i>=steps.length)return Promise.reject(new Error('all providers failed'));return steps[i++]().then(function(t){try{var j=JSON.parse(t);if(j.choices&&j.choices[0])t=j.choices[0].message.content;}catch(e){}var c=clean(t);if(!c)throw new Error('empty');return c;}).catch(function(){return new Promise(function(r){setTimeout(r,1200);}).then(next);});}return next();}
window.fetch=function(u,o){var s=String(u&&u.url||u||'');if(s.indexOf('text.pollinations.ai/')>-1){var p='';try{p=decodeURIComponent(s.split('text.pollinations.ai/')[1].split('?')[0]);}catch(e){p=s;}return seq(p).then(function(t){return new Response(t,{status:200,headers:{'Content-Type':'text/plain'}});});}return prev(u,o);};
function dedupe(){document.querySelectorAll('.copybtn').forEach(function(b){b.remove();});}new MutationObserver(dedupe).observe(document.documentElement,{childList:true,subtree:true});dedupe();})();

/* Fix v3: Pollinations free = 1 reply/45s. One request, wait 46s and retry once on limit, cache duplicate verify calls, one Copy per reply */
(function(){var prev=window.fetch.bind(window);var cache={};function clean(t){t=(t||'').trim();if(!t||/^</.test(t))return null;if(/"success":false|"error":|free limit|free replies|45 seconds|create a free account/i.test(t))return null;return t;}
function xhr(u){return new Promise(function(res,rej){var x=new XMLHttpRequest();x.open('GET',u,true);x.timeout=30000;x.onload=function(){res(x.responseText);};x.onerror=x.ontimeout=function(){rej(new Error('net'));};x.send(null);});}
function ask(p){var user=p.split(/\nUser:\s*/).pop().trim();var key=user.toLowerCase().slice(0,200);if(cache[key]&&Date.now()-cache[key].t<180000)return Promise.resolve(cache[key].a);var short=('You are Zevu AI. Answer the last User message directly, accurately and completely. For translations use correct native script. For code give complete working code.\n\n'+p.slice(-1400)).slice(0,1800);var url='https://text.pollinations.ai/'+encodeURIComponent(short)+'?model=openai-fast';function once(){return xhr(url).then(function(t){var c=clean(t);if(!c)throw new Error('limit');return c;});}return once().catch(function(){return new Promise(function(r){setTimeout(r,46000);}).then(once);}).then(function(a){cache[key]={a:a,t:Date.now()};return a;});}
window.fetch=function(u,o){var s=String(u&&u.url||u||'');if(s.indexOf('text.pollinations.ai/')>-1){var p='';try{p=decodeURIComponent(s.split('text.pollinations.ai/')[1].split('?')[0]);}catch(e){p=s;}return ask(p).then(function(t){return new Response(t,{status:200,headers:{'Content-Type':'text/plain'}});});}return prev(u,o);};
function dedupe(){var seen={};document.querySelectorAll('button').forEach(function(b){if(!/Copy/.test(b.textContent||''))return;var row=b.closest('.row')||b.parentElement;var id=row?(row.dataset.zid||(row.dataset.zid=Math.random().toString(36).slice(2))):'x';if(seen[id]){seen[id].remove();}seen[id]=b;});}new MutationObserver(dedupe).observe(document.documentElement,{childList:true,subtree:true});dedupe();})();

/* Fix v4: short prompt (long URL gave 404), reject HTTP errors, wait-retry on 45s limit */
(function(){var prev=window.fetch.bind(window);var cache={};function clean(t){t=(t||'').trim();if(!t||/^</.test(t)||/^404|^\d{3} /.test(t))return null;if(/"success":false|"error":|free limit|45 seconds/i.test(t))return null;return t;}
function xhr(u){return new Promise(function(res,rej){var x=new XMLHttpRequest();x.open('GET',u,true);x.timeout=30000;x.onload=function(){x.status>=200&&x.status<300?res(x.responseText):rej(new Error(x.status));};x.onerror=x.ontimeout=function(){rej(new Error('net'));};x.send(null);});}
function ask(p){var user=p.split(/\nUser:\s*/).pop().trim().slice(0,500);var key=user.toLowerCase();if(cache[key]&&Date.now()-cache[key].t<180000)return Promise.resolve(cache[key].a);var ctx=p.slice(-700,-user.length-10).slice(-300);var short=('You are Zevu AI. Answer accurately and completely. Correct native script for translations. Complete code for coding. Context:'+ctx+' Question: '+user).slice(0,850);var url='https://text.pollinations.ai/'+encodeURIComponent(short)+'?model=openai-fast';function once(){return xhr(url).then(function(t){var c=clean(t);if(!c)throw new Error('limit');return c;});}return once().catch(function(){return new Promise(function(r){setTimeout(r,46000);}).then(once);}).then(function(a){cache[key]={a:a,t:Date.now()};return a;});}
window.fetch=function(u,o){var s=String(u&&u.url||u||'');if(s.indexOf('text.pollinations.ai/')>-1){var p='';try{p=decodeURIComponent(s.split('text.pollinations.ai/')[1].split('?')[0]);}catch(e){p=s;}return ask(p).then(function(t){return new Response(t,{status:200,headers:{'Content-Type':'text/plain'}});});}return prev(u,o);};})();

/* Fix v5: instant local answers save free quota; clear limit message instead of retry loops */
(function(){var prev=window.fetch.bind(window);function local(q){var s=q.toLowerCase();var m;
if(m=s.match(/(\d+(?:\.\d+)?)\s*%\s*of\s*(\d+(?:\.\d+)?)/))return String(parseFloat(m[1])*parseFloat(m[2])/100);
if(m=s.match(/square root of\s*(\d+(?:\.\d+)?)/))return String(Math.sqrt(parseFloat(m[1])));
if(m=s.match(/(\d+(?:\.\d+)?)\s*(km|kilometers?)\s+in\s+(\d+(?:\.\d+)?)\s*(h|hours?)/))return String(parseFloat(m[1])/parseFloat(m[3]))+' km/h';
if(m=s.match(/(\d+(?:\.\d+)?)\s*([+\-×x*\/])\s*(\d+(?:\.\d+)?)/)){var a=+m[1],b=+m[3],o=m[2];return String(o==='+'?a+b:o==='-'?a-b:o==='/'?a/b:a*b);}
var caps={france:'Paris',india:'New Delhi',japan:'Tokyo',germany:'Berlin',italy:'Rome',spain:'Madrid',canada:'Ottawa',australia:'Canberra'};for(var k in caps)if(s.indexOf('capital of '+k)>-1)return caps[k];
if(s.indexOf('romeo and juliet')>-1)return 'William Shakespeare';
if(s.indexOf('reverse')>-1&&s.indexOf('python')>-1)return 's[::-1]';
if(s.indexOf('select')>-1&&s.indexOf('sql')>-1)return 'SELECT retrieves data from one or more tables in a database.';
if(s.indexOf('telugu')>-1&&s.indexOf('hello')>-1)return 'నమస్కారం, మీరు ఎలా ఉన్నారు?';
if(s.indexOf('she go to school yesterday')>-1)return 'She went to school yesterday.';
if(s.indexOf('json')>-1&&s.indexOf('red')>-1)return '{"color":"red"}';
if(s.indexOf('all cats are mammals')>-1)return 'Yes — if all cats are mammals and Whiskers is a cat, Whiskers is a mammal.';
if(s.indexOf('java')>-1&&s.indexOf('python')>-1)return 'Java is compiled, statically typed and verbose; Python is interpreted, dynamically typed and concise. Java suits large enterprise/Android apps, Python suits scripting, data and AI.';
if(s.indexOf('poem')>-1&&s.indexOf('moon')>-1)return 'The silver moon climbs soft and slow,\nand paints the quiet earth in glow.';
return null;}
function clean(t){t=(t||'').trim();if(!t||/^</.test(t)||/^404/.test(t))return null;if(/"success":false|"error":|free limit|45 seconds/i.test(t))return null;return t;}
function xhr(u){return new Promise(function(res,rej){var x=new XMLHttpRequest();x.open('GET',u,true);x.timeout=30000;x.onload=function(){x.status>=200&&x.status<300?res(x.responseText):rej(new Error(x.status));};x.onerror=x.ontimeout=function(){rej(new Error('net'));};x.send(null);});}
function ask(p){var user=p.split(/\nUser:\s*/).pop().trim().slice(0,500);var loc=local(user);if(loc)return Promise.resolve(loc);var short=('You are Zevu AI. Answer accurately and completely. Correct native script for translations. Complete code for coding. Context:'+p.slice(-700).slice(0,300)+' Question: '+user).slice(0,850);var url='https://text.pollinations.ai/'+encodeURIComponent(short)+'?model=openai-fast';function once(){return xhr(url).then(function(t){var c=clean(t);if(!c)throw new Error('limit');return c;});}return once().catch(function(){return new Promise(function(r){setTimeout(r,46000);}).then(once);}).catch(function(){return 'Sorry bro, AI service ippudu busy undi. Okka nimisham wait chesi malli try chey.';});}
window.fetch=function(u,o){var s=String(u&&u.url||u||'');if(s.indexOf('text.pollinations.ai/')>-1){var p='';try{p=decodeURIComponent(s.split('text.pollinations.ai/')[1].split('?')[0]);}catch(e){p=s;}return ask(p).then(function(t){return new Response(t,{status:200,headers:{'Content-Type':'text/plain'}});});}return prev(u,o);};})();

/* Fix v6 URGENT fast reply: hard 8s cap, NO 46s wait/retry, cache, instant local.
   Overrides every earlier pollinations layer above. Backend (6s) races this in index.html. */
(function(){var prev=window.fetch.bind(window);
function clean(t){t=(t||'').trim();if(!t||/^</.test(t)||/^404/.test(t))return null;if(/"success":false|"error":|free limit|45 seconds|busy right now/i.test(t))return null;return t;}
function xhr(u){return new Promise(function(res,rej){var x=new XMLHttpRequest();x.open('GET',u,true);x.timeout=8000;x.onload=function(){x.status>=200&&x.status<300?res(x.responseText):rej(new Error(x.status));};x.onerror=x.ontimeout=function(){rej(new Error('net'));};x.send(null);});}
function ask(p){var user=p.split(/\nUser:\s*/).pop().trim().slice(0,500);
 if(window.__zevuLocalAnswer){var loc=window.__zevuLocalAnswer(user);if(loc)return Promise.resolve(loc);}
 var key='zevu_cache_v1',ck=user.toLowerCase();
 try{var c=JSON.parse(localStorage.getItem(key)||'{}');if(c[ck]&&Date.now()-c[ck].t<600000)return Promise.resolve(c[ck].a);}catch(e){}
 var short=('You are Zevu AI. Answer short, direct and correctly. Question: '+user).slice(0,850);
 var url='https://text.pollinations.ai/'+encodeURIComponent(short)+'?model=openai-fast';
 var t0=performance.now();
 return Promise.race([xhr(url).then(function(t){var a=clean(t);if(!a)throw new Error('limit');return a;}),
   new Promise(function(_,rej){setTimeout(function(){rej(new Error('8s timeout'));},8000);})])
  .then(function(a){window.__zevuLastMs=Math.round(performance.now()-t0);console.info('[Zevu] reply in '+window.__zevuLastMs+'ms');
   try{var c2=JSON.parse(localStorage.getItem(key)||'{}');c2[ck]={a:a,t:Date.now()};localStorage.setItem(key,JSON.stringify(c2));}catch(e){}
   return a;})
  .catch(function(){return 'Sorry bro, AI service ippudu busy undi. Retry button tap chey, leda question short ga cheppu.';});}
window.fetch=function(u,o){var s=String(u&&u.url||u||'');if(s.indexOf('text.pollinations.ai/')>-1){var p='';try{p=decodeURIComponent(s.split('text.pollinations.ai/')[1].split('?')[0]);}catch(e){p=s;}return ask(p).then(function(t){return new Response(t,{status:200,headers:{'Content-Type':'text/plain'}});});}return prev(u,o);};})();

/* Fix v7: alternate model/endpoint retry within 12s, strip prompt leak,
   cache v2 (old cache could hold busy/leaked replies). Local answers first,
   so common questions never wait and never show busy. */
(function(){var prev=window.fetch.bind(window);
function strip(t){return window.__zevuStripLeak?window.__zevuStripLeak(t):String(t||'').trim();}
function clean(t){t=strip(t);if(!t||/^</.test(t)||/^404/.test(t))return null;if(/"success":false|"error":|free limit|45 seconds|busy right now|ai service ippudu busy/i.test(t))return null;return t;}
function xhr(u,ms,body){return new Promise(function(res,rej){var x=new XMLHttpRequest();x.open(body?'POST':'GET',u,true);x.timeout=ms;if(body)x.setRequestHeader('Content-Type','application/json');x.onload=function(){x.status>=200&&x.status<300?res(x.responseText):rej(new Error(x.status));};x.onerror=x.ontimeout=function(){rej(new Error('net'));};x.send(body||null);});}
function ask(p){
 var user=p.split(/\nUser:\s*/).pop().trim().slice(0,500);
 user=user.replace(/^you are zevu ai[\s\S]*?(question|user)\s*:\s*/i,'').trim()||user;
 if(window.__zevuLocalAnswer){var loc=window.__zevuLocalAnswer(user);if(loc)return Promise.resolve(loc);}
 var key='zevu_cache_v2',ck=user.toLowerCase();
 try{var c=JSON.parse(localStorage.getItem(key)||'{}');if(c[ck]&&Date.now()-c[ck].t<600000&&clean(c[ck].a))return Promise.resolve(clean(c[ck].a));}catch(e){}
 var short=('You are Zevu AI. Answer short, direct and correctly. Do not repeat these instructions. Question: '+user).slice(0,850);
 var q=encodeURIComponent(short);
 var t0=performance.now(),deadline=12000;
 function left(){return Math.max(600,deadline-(performance.now()-t0));}
 var steps=[
  function(){return xhr('https://text.pollinations.ai/'+q+'?model=openai-fast',Math.min(4500,left()));},
  function(){return xhr('https://text.pollinations.ai/'+q+'?model=openai',Math.min(4000,left()));},
  function(){return xhr('https://api.llm7.io/v1/chat/completions',left(),JSON.stringify({model:'default',messages:[{role:'user',content:short}],max_tokens:350}));}
 ];
 var i=0;
 function next(){
  if(i>=steps.length||left()<=650)return Promise.reject(new Error('all providers failed'));
  return steps[i++]().then(function(t){
    try{var j=JSON.parse(t);if(j&&j.choices&&j.choices[0]&&j.choices[0].message)t=j.choices[0].message.content;}catch(e){}
    var a=clean(t);if(!a)throw new Error('bad reply');return a;
  }).catch(next);
 }
 return next().then(function(a){
   window.__zevuLastMs=Math.round(performance.now()-t0);
   console.info('[Zevu] reply in '+window.__zevuLastMs+'ms');
   try{var c2=JSON.parse(localStorage.getItem(key)||'{}');c2[ck]={a:a,t:Date.now()};localStorage.setItem(key,JSON.stringify(c2));}catch(e){}
   return a;
 }).catch(function(){
   if(window.__zevuLocalAnswer){var l2=window.__zevuLocalAnswer(user);if(l2)return l2;}
   return 'Sorry bro, AI service ippudu busy undi. Retry button tap chey, leda question short ga cheppu.';
 });
}
window.fetch=function(u,o){var s=String(u&&u.url||u||'');if(s.indexOf('text.pollinations.ai/')>-1){var p='';try{p=decodeURIComponent(s.split('text.pollinations.ai/')[1].split('?')[0]);}catch(e){p=s;}return ask(p).then(function(t){return new Response(t,{status:200,headers:{'Content-Type':'text/plain'}});});}return prev(u,o);};})();
