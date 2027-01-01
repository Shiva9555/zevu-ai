/* Zevu Jaddo 3D orbit + Feed/Ideas/Goals/Library/WhatsApp tabs + image/video/design/music tools */
(function(){
'use strict';
if(window.__zevuOrbit)return;window.__zevuOrbit=1;
var $=function(s,r){return (r||document).querySelector(s)};
var $$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function ls(k,d){try{var v=JSON.parse(localStorage.getItem(k));return v==null?d:v}catch(e){return d}}
function save(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
var prefs=Object.assign({orbit:true,blink:true,motion:true},ls('zevu_orbit_prefs',{}));
var css=document.createElement('style');css.textContent=[
'.zo-wrap{position:relative;width:340px;height:340px;max-width:88vw;aspect-ratio:1;margin:6px auto 2px;perspective:900px}',
'.zo-ring{position:absolute;inset:14px;border:2px dashed rgba(124,92,255,.45);border-radius:50%;animation:zoSpin 26s linear infinite}',
'.zo-wrap:hover .zo-ring{animation-play-state:paused}',
'.zo-chip{position:absolute;left:50%;top:50%;width:64px;height:64px;margin:-32px;border:0;border-radius:50%;background:linear-gradient(145deg,#fff,#e9e4ff);box-shadow:0 10px 24px rgba(60,40,160,.25),inset 0 2px 3px #fff;cursor:pointer;font:700 11px system-ui;color:#3b2a86;transform:rotate(var(--a)) translate(146px) rotate(calc(-1*var(--a)));transition:scale .15s}',
'.zo-chip:hover{scale:1.14}.zo-chip b{display:block;font-size:21px;line-height:1.15}',
'.zo-chip span{display:block;animation:zoSpinR 26s linear infinite}',
'.zo-wrap:hover .zo-chip span{animation-play-state:paused}',
'@keyframes zoSpin{to{transform:rotate(360deg)}}@keyframes zoSpinR{to{transform:rotate(-360deg)}}',
'.zo-jaddo{position:absolute;left:50%;top:50%;translate:-50% -50%;transform-style:preserve-3d;transition:transform .18s ease-out;filter:drop-shadow(0 22px 22px rgba(70,45,180,.35))}',
'.zo-jaddo .mark{width:168px!important;height:168px!important;animation:zoFloat 3.6s ease-in-out infinite}',
'@keyframes zoFloat{0%,100%{transform:translateY(0) rotate(-1.5deg)}50%{transform:translateY(-13px) rotate(1.5deg)}}',
'.zo-eye{transform-box:fill-box;transform-origin:center;animation:zoBlink 4.2s infinite}',
'@keyframes zoBlink{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.08)}}',
'.zo-blush{transform-box:fill-box;transform-origin:center;animation:zoBlush 2.8s ease-in-out infinite}',
'@keyframes zoBlush{0%,100%{opacity:.55;transform:scale(1)}50%{opacity:1;transform:scale(1.22)}}',
'.zo-smile{transform-box:fill-box;transform-origin:center;animation:zoSmile 3.6s ease-in-out infinite}',
'@keyframes zoSmile{0%,100%{transform:scale(1)}50%{transform:scale(1.09) translateY(1px)}}',
'.zo-noanim *{animation:none!important}',
'#zoPanel{position:fixed;top:0;right:0;bottom:0;width:min(460px,94vw);z-index:9998;background:var(--bg,#fff);color:var(--text,#16122b);box-shadow:-18px 0 44px rgba(20,10,60,.28);padding:20px;overflow:auto;font-family:system-ui}',
'#zoPanel h2{margin:0 40px 4px 0;font-size:24px}#zoPanel .zo-sub{opacity:.72;margin:0 0 16px}',
'#zoClose{position:absolute;top:14px;right:14px;width:36px;height:36px;border-radius:50%;border:1px solid #ccc;background:transparent;color:inherit;font-size:18px;cursor:pointer}',
'.zo-card{border:1px solid rgba(124,92,255,.35);border-radius:16px;padding:14px;margin:10px 0;background:rgba(124,92,255,.06)}',
'.zo-card h3{margin:0 0 6px}.zo-card p{margin:4px 0;opacity:.85}',
'#zoPanel input,#zoPanel textarea,#zoPanel select{width:100%;box-sizing:border-box;padding:11px;border-radius:12px;border:1px solid #bbb;margin:6px 0;background:transparent;color:inherit;font:inherit}',
'.zo-btn{display:inline-block;border:0;border-radius:999px;padding:10px 16px;margin:6px 6px 6px 0;background:linear-gradient(135deg,#7c5cff,#ff7ac8);color:#fff;font-weight:700;cursor:pointer;text-decoration:none}',
'.zo-btn.alt{background:rgba(124,92,255,.14);color:inherit}',
'#zoPanel canvas{width:100%;border-radius:16px;background:#17112e;margin:8px 0}',
'.zo-row{display:flex;gap:8px;align-items:center}.zo-row input[type=checkbox]{width:auto}',
'@media(max-width:560px){.zo-chip{width:54px;height:54px;margin:-27px;transform:rotate(var(--a)) translate(118px) rotate(calc(-1*var(--a)))}.zo-jaddo .mark{width:132px!important;height:132px!important}}'
].join('');document.head.appendChild(css);
function applyPrefs(){document.body.classList.toggle('zo-noanim',!prefs.motion);var r=$('.zo-ring');if(r)r.style.display=prefs.orbit?'':'none';$$('.zo-eye').forEach(function(e){e.style.animation=prefs.blink?'':'none'});save('zevu_orbit_prefs',prefs)}
/* --- 3D animated Jaddo: blink, blush, smile, tilt --- */
function faceParts(root){$$('circle',root).forEach(function(c){var cy=+c.getAttribute('cy'),r=+c.getAttribute('r');if(cy>30&&cy<36&&r>3&&r<6)c.classList.add('zo-eye');if(cy>37&&cy<42)c.classList.add('zo-blush')});$$('path',root).forEach(function(p){var d=p.getAttribute('d')||'';if(d.indexOf('M26 42')===0||d.indexOf('M27 41')===0)p.classList.add('zo-smile')})}
var TOOLS=[['image','🖼️','Image'],['video','🎬','Video'],['design','🎨','Design'],['music','🎵','Music'],['feed','📰','Feed'],['ideas','💡','Ideas'],['goals','🎯','Goals'],['library','📚','Library']];
function buildOrbit(){
 var hero=$('.hero');if(!hero||$('.zo-wrap'))return false;
 var mark=$('.mark',hero);if(!mark)return false;
 var wrap=document.createElement('div');wrap.className='zo-wrap';wrap.setAttribute('aria-label','Jaddo with orbiting AI tools');
 var ring=document.createElement('div');ring.className='zo-ring';
 TOOLS.forEach(function(t,i){var b=document.createElement('button');b.type='button';b.className='zo-chip';b.style.setProperty('--a',(i*45)+'deg');b.title=t[2]+' tool';b.innerHTML='<span><b>'+t[1]+'</b>'+t[2]+'</span>';b.onclick=function(){openPanel(t[0])};ring.appendChild(b)});
 var j=document.createElement('div');j.className='zo-jaddo';
 mark.parentNode.insertBefore(wrap,mark);j.appendChild(mark);wrap.appendChild(ring);wrap.appendChild(j);
 faceParts(j);
 wrap.addEventListener('pointermove',function(e){if(!prefs.motion)return;var r=wrap.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;j.style.transform='rotateY('+(x*26)+'deg) rotateX('+(-y*22)+'deg) scale(1.04)'});
 wrap.addEventListener('pointerleave',function(){j.style.transform=''});
 j.addEventListener('click',function(){openPanel('ideas')});
 applyPrefs();return true;
}
/* --- Tabs: Feed, Ideas, Goals, Library, WhatsApp --- */
var TABS=[['feed','📰 Feed'],['ideas','💡 Ideas'],['goals','🎯 Goals'],['library','📚 Library'],['whatsapp','💬 WhatsApp']];
function buildTabs(){
 var tabs=$('.tabs');if(!tabs||$('[data-zo-tab]'))return false;
 var sample=$('button',tabs);
 TABS.forEach(function(t){var b=document.createElement('button');b.type='button';b.className=sample?sample.className:'';b.setAttribute('data-zo-tab',t[0]);b.textContent=t[1];b.onclick=function(e){e.preventDefault();e.stopPropagation();openPanel(t[0])};tabs.appendChild(b)});
 return true;
}
/* --- Panel --- */
function panel(){var p=$('#zoPanel');if(!p){p=document.createElement('section');p.id='zoPanel';p.hidden=true;document.body.appendChild(p)}return p}
function closePanel(){panel().hidden=true;stopMusic()}
function shell(title,sub,body){var p=panel();p.innerHTML='<button id="zoClose" aria-label="Close">✕</button><h2>'+esc(title)+'</h2><p class="zo-sub">'+esc(sub)+'</p>'+body;p.hidden=false;$('#zoClose').onclick=closePanel;return p}
function openPanel(name){({feed:feed,ideas:ideas,goals:goals,library:library,whatsapp:whatsapp,image:imageTool,video:videoTool,design:designTool,music:musicTool}[name]||feed)()}
var FEED=[['✨ Jaddo is alive','3D tilt, blinking eyes, blush and a smile — tap Jaddo for ideas.'],['🖼️ Image tool','Turn any prompt into downloadable art, right in your browser.'],['🎬 Video tool','Animate a prompt and export a WebM clip.'],['🎵 Music tool','Pick a mood and Zevu plays a melody for you.'],['🎯 Goals','Small steps daily. Add a goal and tick it off.'],['💬 WhatsApp','Draft a message and open it in WhatsApp in one tap.']];
function feed(){var items=FEED.slice().sort(function(){return Math.random()-.5});shell('📰 Feed','Fresh from Zevu — tools, tips and ideas.',items.map(function(f){return '<div class="zo-card"><h3>'+esc(f[0])+'</h3><p>'+esc(f[1])+'</p></div>'}).join('')+'<button class="zo-btn" id="zoRefresh">↻ Refresh feed</button>');$('#zoRefresh').onclick=feed}
function listTool(key,title,sub,ph,seed){
 var items=ls(key,seed);
 function render(){shell(title,sub,'<div class="zo-row"><input id="zoNew" placeholder="'+esc(ph)+'"><button class="zo-btn" id="zoAdd">Add</button></div>'+(items.length?items.map(function(it,i){return '<div class="zo-card zo-row"><input type="checkbox" data-i="'+i+'" '+(it.done?'checked':'')+'><span style="flex:1;'+(it.done?'text-decoration:line-through;opacity:.6':'')+'">'+esc(it.text)+'</span><button class="zo-btn alt" data-del="'+i+'">✕</button></div>'}).join(''):'<p>Nothing here yet — add your first one.</p>'));
  $('#zoAdd').onclick=function(){var v=$('#zoNew').value.trim();if(!v)return;items.unshift({text:v,done:false});save(key,items);render()};
  $$('#zoPanel [data-del]').forEach(function(b){b.onclick=function(){items.splice(+b.getAttribute('data-del'),1);save(key,items);render()}});
  $$('#zoPanel input[type=checkbox]').forEach(function(c){c.onchange=function(){items[+c.getAttribute('data-i')].done=c.checked;save(key,items);render()}});}
 render();
}
function ideas(){listTool('zevu_ideas','💡 Ideas','Capture ideas; they stay saved on this device.','New idea…',[{text:'Build a tiny app this weekend',done:false}]);var b=document.createElement('button');b.className='zo-btn alt';b.textContent='🎲 Spark an idea';b.onclick=function(){var s=['A habit tracker with Jaddo cheering you on','AI recipe cards from fridge photos','A 7-day sketch challenge','WhatsApp reminders for study goals','A music loop maker for reels'];var items=ls('zevu_ideas',[]);items.unshift({text:s[Math.floor(Math.random()*s.length)],done:false});save('zevu_ideas',items);ideas()};panel().appendChild(b)}
function goals(){listTool('zevu_goals','🎯 Goals','Set goals and tick them off as you finish.','New goal…',[{text:'Learn something new today',done:false}])}
function library(){var arts=ls('zevu_artifacts_v1',[]);var tpl=['Write a poem about {topic}','Explain {topic} like I am five','Plan a 3-day trip to {place}','Debug my code: {paste code}','Business name ideas for {idea}'];
 shell('📚 Library','Your saved artifacts and ready prompt templates.','<input id="zoSearch" placeholder="Search library…"><div id="zoLib">'+(arts.length?arts.map(function(a){return '<div class="zo-card"><h3>'+esc(a.title||a.name||'Artifact')+'</h3><p>'+esc(String(a.code||a.content||'').slice(0,140))+'</p></div>'}).join(''):'<div class="zo-card"><h3>No artifacts yet</h3><p>Create one in the Artifacts tab and it appears here.</p></div>')+tpl.map(function(t){return '<div class="zo-card"><p>'+esc(t)+'</p><button class="zo-btn alt" data-tpl="'+esc(t)+'">Use prompt</button></div>'}).join('')+'</div>');
 $$('#zoPanel [data-tpl]').forEach(function(b){b.onclick=function(){var inp=$('#promptInput')||$('textarea');if(inp){inp.value=b.getAttribute('data-tpl');inp.dispatchEvent(new Event('input',{bubbles:true}));inp.focus()}closePanel()}});
 $('#zoSearch').oninput=function(e){var q=e.target.value.toLowerCase();$$('#zoLib .zo-card').forEach(function(c){c.style.display=c.textContent.toLowerCase().indexOf(q)>-1?'':'none'})};}
function whatsapp(){shell('💬 WhatsApp','Write a message and open it in WhatsApp.','<label>Phone (with country code)<input id="zoPhone" inputmode="tel" placeholder="919876543210"></label><label>Message<textarea id="zoMsg" rows="4" placeholder="Hi! Sent from Zevu AI ✨"></textarea></label><button class="zo-btn" id="zoWa">Open in WhatsApp</button><a class="zo-btn alt" target="_blank" rel="noopener" href="https://wa.me/?text='+encodeURIComponent('Try Zevu AI: '+location.href)+'">Share Zevu</a>');
 $('#zoWa').onclick=function(){var ph=$('#zoPhone').value.replace(/[^0-9]/g,'');var url='https://wa.me/'+ph+'?text='+encodeURIComponent($('#zoMsg').value);window.open(url,'_blank','noopener')};}
/* --- Media tools --- */
function hash(s){var h=2166136261;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
function rng(seed){var a=seed;return function(){a=Math.imul(a^a>>>15,2246822519);a^=a>>>13;return(a>>>0)/4294967296}}
function drawArt(ctx,w,h,prompt,t){var r=rng(hash(prompt||'zevu'));var hues=[r()*360,r()*360,r()*360];var g=ctx.createLinearGradient(0,0,w,h);g.addColorStop(0,'hsl('+hues[0]+',85%,62%)');g.addColorStop(.55,'hsl('+hues[1]+',85%,55%)');g.addColorStop(1,'hsl('+hues[2]+',85%,45%)');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
 for(var i=0;i<42;i++){var x=r()*w,y=r()*h,rad=14+r()*120;ctx.beginPath();ctx.arc(x+Math.sin((t||0)+i)*18,y+Math.cos((t||0)+i*1.3)*18,rad,0,7);ctx.fillStyle='hsla('+(r()*360)+',90%,'+(55+r()*35)+'%,.32)';ctx.fill()}
 ctx.fillStyle='rgba(255,255,255,.92)';ctx.font='700 '+Math.round(w/17)+'px system-ui';ctx.textAlign='center';ctx.fillText((prompt||'Zevu AI').slice(0,34),w/2,h-42);}
function download(canvas,name){var a=document.createElement('a');a.download=name;a.href=canvas.toDataURL('image/png');a.click()}
function imageTool(){shell('🖼️ Image tool','Describe it — Zevu paints downloadable art instantly.','<input id="zoPrompt" placeholder="A purple robot under stars"><button class="zo-btn" id="zoGen">Generate image</button><canvas id="zoCanvas" width="800" height="800"></canvas><button class="zo-btn alt" id="zoDl">⬇ Download PNG</button>');var c=$('#zoCanvas');drawArt(c.getContext('2d'),800,800,'Zevu AI',0);$('#zoGen').onclick=function(){drawArt(c.getContext('2d'),800,800,$('#zoPrompt').value,Math.random()*6)};$('#zoDl').onclick=function(){download(c,'zevu-image.png')}}
function videoTool(){shell('🎬 Video tool','Animate a prompt, then export a WebM clip.','<input id="zoPrompt" placeholder="Ocean waves at sunset"><button class="zo-btn" id="zoPlay">▶ Preview</button><button class="zo-btn alt" id="zoRec">⏺ Record 3s WebM</button><canvas id="zoCanvas" width="640" height="640"></canvas><p id="zoVidMsg"></p>');var c=$('#zoCanvas'),ctx=c.getContext('2d'),raf;
 function anim(){var t0=performance.now();cancelAnimationFrame(raf);(function f(now){drawArt(ctx,640,640,$('#zoPrompt').value||'Zevu video',(now-t0)/450);if(now-t0<6000)raf=requestAnimationFrame(f)})(t0)}
 drawArt(ctx,640,640,'Zevu video',0);$('#zoPlay').onclick=anim;
 $('#zoRec').onclick=function(){if(!c.captureStream||!window.MediaRecorder){$('#zoVidMsg').textContent='Recording is not supported in this browser — preview still works.';return}var rec=new MediaRecorder(c.captureStream(30),{mimeType:'video/webm'}),chunks=[];rec.ondataavailable=function(e){chunks.push(e.data)};rec.onstop=function(){var a=document.createElement('a');a.href=URL.createObjectURL(new Blob(chunks,{type:'video/webm'}));a.download='zevu-video.webm';a.click()};anim();rec.start();setTimeout(function(){rec.stop()},3000)};}
function designTool(){shell('🎨 Design tool','Make a poster: headline, subtext and a color theme.','<input id="zoHead" placeholder="Headline" value="Dream Big"><input id="zoSub" placeholder="Subtext" value="Made with Zevu AI"><select id="zoTheme"><option value="purple">Purple</option><option value="sunset">Sunset</option><option value="ocean">Ocean</option><option value="forest">Forest</option></select><canvas id="zoCanvas" width="800" height="1000"></canvas><button class="zo-btn" id="zoDl">⬇ Download poster</button>');var c=$('#zoCanvas'),ctx=c.getContext('2d');
 function draw(){var themes={purple:['#7c5cff','#ff7ac8'],sunset:['#ff7a59','#ffb347'],ocean:['#0ea5e9','#22d3ee'],forest:['#16a34a','#a3e635']};var th=themes[$('#zoTheme').value];var g=ctx.createLinearGradient(0,0,800,1000);g.addColorStop(0,th[0]);g.addColorStop(1,th[1]);ctx.fillStyle=g;ctx.fillRect(0,0,800,1000);ctx.fillStyle='rgba(255,255,255,.25)';[140,660,400].forEach(function(x,i){ctx.beginPath();ctx.arc(x,180+i*300,150,0,7);ctx.fill()});ctx.fillStyle='#fff';ctx.textAlign='center';ctx.font='800 84px system-ui';ctx.fillText($('#zoHead').value.slice(0,22),400,470);ctx.font='400 38px system-ui';ctx.fillText($('#zoSub').value.slice(0,40),400,545);ctx.font='700 30px system-ui';ctx.fillText('✨ Zevu AI',400,920)}
 ['zoHead','zoSub','zoTheme'].forEach(function(id){$('#'+id).addEventListener('input',draw)});draw();$('#zoDl').onclick=function(){download(c,'zevu-poster.png')};}
var audioCtx=null,musicTimer=null;
function stopMusic(){if(musicTimer){clearInterval(musicTimer);musicTimer=null}}
function musicTool(){shell('🎵 Music tool','Pick a mood — Zevu plays a melody live.','<select id="zoMood"><option value="happy">😊 Happy</option><option value="calm">🌙 Calm</option><option value="energetic">⚡ Energetic</option></select><button class="zo-btn" id="zoPlay">▶ Play</button><button class="zo-btn alt" id="zoStop">⏹ Stop</button><p>Tip: hum along, then ask Zevu in chat for lyrics.</p>');
 $('#zoStop').onclick=stopMusic;
 $('#zoPlay').onclick=function(){stopMusic();audioCtx=audioCtx||new (window.AudioContext||window.webkitAudioContext)();var moods={happy:{notes:[523,587,659,784,659,587],ms:300},calm:{notes:[392,440,494,587,494,440],ms:560},energetic:{notes:[659,784,880,1047,880,784],ms:190}};var m=moods[$('#zoMood').value],i=0;
  function note(){var o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type='sine';o.frequency.value=m.notes[i++%m.notes.length];g.gain.setValueAtTime(.22,audioCtx.currentTime);g.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+m.ms/1000);o.connect(g);g.connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+m.ms/1000)}
  note();musicTimer=setInterval(note,m.ms)};}
/* --- Full Settings: orbit section inside existing Settings --- */
function settingsExtra(){if($('#zoSettings'))return;var btns=$$('button').filter(function(b){return b.textContent.trim()==='Done'||b.textContent.trim()==='Reset all settings'});if(!btns.length)return;var host=btns[0].parentNode;if(btns[0].textContent.trim()==='Done')host=host.parentNode;var s=document.createElement('div');s.id='zoSettings';s.className='zo-card';s.innerHTML='<h3>🪐 Jaddo orbit & tools</h3>'+[['orbit','AI tools orbit around Jaddo'],['blink','Jaddo blinking eyes'],['motion','3D tilt & floating motion']].map(function(o){return '<label class="zo-row"><input type="checkbox" data-pref="'+o[0]+'" '+(prefs[o[0]]?'checked':'')+'> '+o[1]+'</label>'}).join('')+'<p>Tabs: Feed · Ideas · Goals · Library · WhatsApp. Tools: Image · Video · Design · Music.</p>';if(btns[0].parentNode===host)host.insertBefore(s,btns[0]);else host.insertBefore(s,btns[0].parentNode);
 $$('[data-pref]',s).forEach(function(c){c.onchange=function(){prefs[c.getAttribute('data-pref')]=c.checked;applyPrefs()}});}
function init(){$$('.mark').forEach(faceParts);var ok1=buildOrbit(),ok2=buildTabs();settingsExtra();return ok1&&ok2}
var tries=0;var iv=setInterval(function(){if(init()||++tries>40)clearInterval(iv)},300);
new MutationObserver(function(){settingsExtra();if(!$('.zo-wrap')||!$('[data-zo-tab]'))init()}).observe(document.body,{childList:true,subtree:true});
window.ZevuOrbit={open:openPanel,version:'1.0'};
})();
