/* Sri voice assistant — Siri-style wake orb, listen, speak, commands.
   Tap the Sri orb (or say a command) -> listening overlay with live
   transcript -> routes through the normal Zevu send path (open / apply /
   LinkedIn / questions) -> speaks the reply aloud. Approval rules stay:
   voice never submits/posts/sends by itself. */
(function () {
  'use strict';
  function cleanCommand(t) {
    return String(t || '').trim()
      .replace(/^(hey|hi|hello|ok|okay)?\s*(sri|sree|shri|jaddo|jadoo|zevu)\b[,\s]*/i, '')
      .replace(/\s+/g, ' ').trim();
  }
  function speakText(t) {
    return String(t || '')
      .replace(/https?:\/\/\S+/g, 'link')
      .replace(/[#>*_`|]/g, ' ')
      .replace(/\s+/g, ' ').trim().slice(0, 600);
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { cleanCommand: cleanCommand, speakText: speakText };
    return;
  }
  if (window.SriVoice) return;

  var rec = null, listening = false, wakeOn = false, spokenFor = null, watchTimer = null;
  var css = document.createElement('style');
  css.textContent =
    '#jvOrb{position:fixed;left:16px;bottom:96px;z-index:9998;width:62px;height:62px;border-radius:50%;border:2px solid rgba(255,255,255,.65);cursor:pointer;padding:0;overflow:hidden;background:#1b2a6b;box-shadow:0 0 0 0 rgba(96,165,250,.55),0 10px 28px rgba(0,0,0,.45);animation:jvPulse 2.6s infinite}' +
    '#jvOrb img{width:100%;height:100%;object-fit:cover;display:block}' +
    '@keyframes jvPulse{0%{box-shadow:0 0 0 0 rgba(96,165,250,.55),0 10px 28px rgba(0,0,0,.45)}70%{box-shadow:0 0 0 18px rgba(96,165,250,0),0 10px 28px rgba(0,0,0,.45)}100%{box-shadow:0 0 0 0 rgba(96,165,250,0),0 10px 28px rgba(0,0,0,.45)}}' +
    '#jvPanel{position:fixed;inset:auto 12px 12px 12px;z-index:9999;max-width:560px;margin:0 auto;border-radius:26px;padding:20px 18px 16px;color:#fff;background:linear-gradient(160deg,rgba(10,16,48,.96),rgba(29,64,175,.94) 70%,rgba(37,99,235,.92));border:1px solid rgba(255,255,255,.28);box-shadow:0 24px 60px rgba(0,0,0,.55);display:none;text-align:center;font-family:inherit}' +
    '#jvPanel.open{display:block}' +
    '#jvAvatar{width:84px;height:84px;border-radius:50%;object-fit:cover;border:3px solid rgba(255,255,255,.7)}' +
    '#jvState{font-size:20px;font-weight:700;margin:10px 0 2px}' +
    '#jvHint{opacity:.85;font-size:13px;margin:0 0 8px}' +
    '#jvTranscript{min-height:26px;font-size:17px;font-weight:600;margin:8px 4px;word-wrap:break-word}' +
    '#jvWave{display:flex;gap:5px;justify-content:center;align-items:center;height:44px;margin:6px 0}' +
    '#jvWave i{width:6px;border-radius:4px;background:linear-gradient(#f9a8d4,#60a5fa,#34d399);height:10px}' +
    '#jvPanel.listening #jvWave i{animation:jvBar .9s ease-in-out infinite}' +
    '#jvPanel.speaking #jvWave i{animation:jvBar 1.3s ease-in-out infinite}' +
    '#jvWave i:nth-child(2){animation-delay:.12s}#jvWave i:nth-child(3){animation-delay:.24s}#jvWave i:nth-child(4){animation-delay:.36s}#jvWave i:nth-child(5){animation-delay:.48s}#jvWave i:nth-child(6){animation-delay:.6s}#jvWave i:nth-child(7){animation-delay:.72s}' +
    '@keyframes jvBar{0%,100%{height:10px}50%{height:42px}}' +
    '.jvBtn{border:1px solid rgba(255,255,255,.4);background:rgba(255,255,255,.14);color:#fff;border-radius:999px;padding:9px 16px;margin:4px;cursor:pointer;font-weight:700}' +
    '.jvBtn.main{background:#fff;color:#1d4ed8}' +
    '.jvChip{border:1px solid rgba(255,255,255,.35);background:rgba(255,255,255,.1);color:#fff;border-radius:999px;padding:7px 12px;margin:3px;cursor:pointer;font-size:13px}';
  document.head.appendChild(css);

  var orb = document.createElement('button');
  orb.id = 'jvOrb'; orb.title = 'Talk to Sri'; orb.setAttribute('aria-label', 'Talk to Sri voice assistant');
  orb.innerHTML = '<img src="jaddo-avatar.webp" alt="Sri">';
  var panel = document.createElement('div');
  panel.id = 'jvPanel'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Sri voice assistant');
  panel.innerHTML =
    '<img id="jvAvatar" src="jaddo-avatar.webp" alt="Sri">' +
    '<div id="jvState">Hey Siva, I\'m Sri</div>' +
    '<p id="jvHint">Tap Listen, then say: “Open YouTube”, “Apply for a job TCS Data Scientist”, “LinkedIn message reply”, or ask anything.</p>' +
    '<div id="jvWave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>' +
    '<div id="jvTranscript"></div>' +
    '<div><button class="jvBtn main" id="jvListen">🎙 Listen</button>' +
    '<button class="jvBtn" id="jvStop">⏹ Stop</button>' +
    '<button class="jvBtn" id="jvWake">“Hey Sri” wake: Off</button>' +
    '<button class="jvBtn" id="jvClose">✕ Close</button></div>' +
    '<div style="margin-top:8px">' +
    ['Open YouTube', 'Apply for a job TCS Data Scientist', 'LinkedIn message reply', 'What is data science'].map(function (c) {
      return '<button class="jvChip" data-cmd="' + c + '">' + c + '</button>';
    }).join('') + '</div>';
  document.body.appendChild(orb); document.body.appendChild(panel);

  var stateEl = panel.querySelector('#jvState'), trEl = panel.querySelector('#jvTranscript');
  function setState(s, label) { panel.className = 'open ' + s; stateEl.textContent = label; }
  function open() { panel.classList.add('open'); }
  function close() { stopAll(); panel.classList.remove('open'); }

  function speak(text) {
    var clean = speakText(text);
    if (!clean || !('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(clean);
    u.lang = 'en-IN'; u.rate = 1;
    u.onstart = function () { setState('speaking', 'Sri speaking…'); };
    u.onend = u.onerror = function () { if (panel.classList.contains('open')) setState('', 'Hey Siva, I\'m Sri'); };
    speechSynthesis.speak(u);
  }

  function watchReply() {
    clearInterval(watchTimer);
    var started = Date.now();
    watchTimer = setInterval(function () {
      var rows = document.querySelectorAll('#msgs .ans');
      var last = rows[rows.length - 1];
      if (last && last.querySelector('.copy,button')) {
        var text = (last.innerText || '').replace(/⧉ Copy|↻ Retry/g, '').trim();
        if (text && text !== spokenFor) { spokenFor = text; clearInterval(watchTimer); speak(text); return; }
      }
      if (Date.now() - started > 30000) clearInterval(watchTimer);
    }, 600);
  }

  function command(raw) {
    var text = cleanCommand(raw);
    if (!text) { setState('', 'Say it again bro'); return; }
    open(); trEl.textContent = '“' + text + '”';
    setState('thinking', 'Sri working…');
    spokenFor = null;
    var input = document.querySelector('#input');
    if (!input) { speak('Chat box not found bro.'); return; }
    input.value = text;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    var btn = document.querySelector('#agentSend') || document.querySelector('#send');
    if (btn) btn.click();
    watchReply();
    setTimeout(function () { if (panel.classList.contains('open')) panel.classList.remove('open'); }, 2500);
  }

  function listen() {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    open();
    if (!SR) {
      setState('', 'Voice needs Chrome/Edge bro');
      trEl.textContent = 'Mic speech is not supported in this browser — type the command or tap a chip below.';
      speak('Voice needs Chrome bro. Type the command instead.');
      return;
    }
    stopRec();
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    rec = new SR();
    rec.lang = 'en-IN'; rec.interimResults = true; rec.continuous = false;
    var finalText = '';
    rec.onstart = function () { listening = true; setState('listening', 'Listening… speak now'); trEl.textContent = ''; };
    rec.onresult = function (e) {
      var interim = '';
      for (var i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) finalText += e.results[i][0].transcript;
        else interim += e.results[i][0].transcript;
      }
      trEl.textContent = '“' + (finalText || interim) + '”';
    };
    rec.onerror = function (e) {
      listening = false;
      setState('', e.error === 'not-allowed' ? 'Mic blocked — allow microphone bro' : 'Did not catch that bro');
      if (wakeOn) setTimeout(wakeListen, 800);
    };
    rec.onend = function () {
      listening = false;
      var q = cleanCommand(finalText);
      if (q) { command(q); if (wakeOn) setTimeout(wakeListen, 4000); }
      else if (wakeOn) setTimeout(wakeListen, 500);
    };
    try { rec.start(); } catch (e) { /* already running */ }
  }

  function wakeListen() {
    if (!wakeOn || listening) return;
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return;
    rec = new SR(); rec.lang = 'en-IN'; rec.interimResults = false; rec.continuous = false;
    rec.onresult = function (e) {
      var t = e.results[0][0].transcript || '';
      if (/\b(sri|sree|shri|jaddo|jadoo|zevu)\b/i.test(t)) { open(); command(t); }
    };
    rec.onend = function () { listening = false; if (wakeOn) setTimeout(wakeListen, 600); };
    rec.onerror = function () { listening = false; if (wakeOn) setTimeout(wakeListen, 1500); };
    listening = true;
    try { rec.start(); } catch (e) { listening = false; }
  }

  function stopRec() { if (rec) { try { rec.onend = null; rec.stop(); } catch (e) {} rec = null; } listening = false; }
  function stopAll() {
    wakeOn = false;
    panel.querySelector('#jvWake').textContent = '“Hey Sri” wake: Off';
    stopRec(); clearInterval(watchTimer);
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    if (panel.classList.contains('open')) setState('', 'Stopped bro');
  }

  orb.addEventListener('click', function () { open(); listen(); });
  panel.querySelector('#jvListen').addEventListener('click', listen);
  panel.querySelector('#jvStop').addEventListener('click', stopAll);
  panel.querySelector('#jvClose').addEventListener('click', close);
  panel.querySelector('#jvWake').addEventListener('click', function () {
    wakeOn = !wakeOn;
    this.textContent = '“Hey Sri” wake: ' + (wakeOn ? 'On' : 'Off');
    if (wakeOn) { setState('listening', 'Say “Hey Sri …”'); wakeListen(); }
    else stopRec();
  });
  panel.querySelectorAll('.jvChip').forEach(function (c) {
    c.addEventListener('click', function () { command(c.dataset.cmd); });
  });

  window.SriVoice = { open: open, close: close, listen: listen, speak: speak, stop: stopAll, command: command, cleanCommand: cleanCommand };
  window.JaddoVoice = window.SriVoice; /* legacy alias */
})();
