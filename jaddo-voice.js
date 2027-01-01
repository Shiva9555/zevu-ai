/* Sri voice assistant — Siri-style wake orb, listen, speak, commands.
   Tap the Sri orb (or say "Hey Sri …") -> listening overlay with live
   transcript -> routes through the normal Zevu send path (open / apply /
   LinkedIn / PDF / questions) -> speaks the NEW reply aloud.
   Approval rules stay: voice never submits/posts/sends by itself.
   Settings (zevu_settings_v2) drive it: assistant name, wake word on/off,
   mic language, speaker voice / rate / pitch, avatar. */
(function () {
  'use strict';
  var NAMES = 'sri|sree|shri|jaddo|jadoo|zevu';
  function cleanCommand(t) {
    return String(t || '').trim()
      .replace(new RegExp('^(hey|hi|hello|ok|okay)?[\\s,]*(' + NAMES + ')\\b[,\\s]*', 'i'), '')
      .replace(/\s+/g, ' ').trim();
  }
  /* Wake only on "Hey Sri …" / "Sri, …" at the start — never on a passing
     mention ("tell Sri…", "what is Zevu") so normal talk can't trigger it. */
  function wakeMatch(t) {
    var s = String(t || '').trim();
    var m = s.match(new RegExp('^(?:hey|hi|hello|ok|okay)[\\s,]+(' + NAMES + ')\\b[,\\s]*(.*)$', 'i')) ||
            s.match(new RegExp('^(' + NAMES + ')\\b[,\\s]+(.+)$', 'i')) ||
            s.match(new RegExp('^(' + NAMES + ')\\s*[.!]?$', 'i'));
    if (!m) return null;
    return { command: cleanCommand(s) };
  }
  function speakText(t) {
    return String(t || '')
      .replace(/https?:\/\/\S+/g, 'link')
      .replace(/[#>*_`|]/g, ' ')
      .replace(/\s+/g, ' ').trim().slice(0, 600);
  }
  function micErrorMessage(code) {
    switch (code) {
      case 'not-allowed':
      case 'service-not-allowed':
        return 'Mic blocked bro — browser address bar lo 🔒 / mic icon tap chesi Microphone Allow chey, tarvata Listen tap chey.';
      case 'audio-capture':
        return 'Mic kanipinchaledu bro — headset/mic connect chesi malli try chey.';
      case 'network':
        return 'Voice service ki internet kavali bro — connection check chesi malli try chey.';
      case 'no-speech':
        return 'Vinapadaledu bro — Listen tap chesi clear ga cheppu.';
      case 'language-not-supported':
        return 'Ee mic language support ledu bro — Settings lo English (India) select chey.';
      default:
        return 'Voice error bro (' + (code || 'unknown') + ') — Listen malli tap chey, leda type chey.';
    }
  }
  /* Fatal = retrying in a loop will never fix it; stop wake instead of
     hammering the mic every second (the old "error error" loop). */
  function isFatalMicError(code) {
    return code === 'not-allowed' || code === 'service-not-allowed' ||
           code === 'audio-capture' || code === 'language-not-supported';
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { cleanCommand: cleanCommand, speakText: speakText, wakeMatch: wakeMatch,
                       micErrorMessage: micErrorMessage, isFatalMicError: isFatalMicError };
    return;
  }
  if (window.SriVoice) return;

  function settings() {
    var d = { name: 'Siva', assistant: 'Sri', wakeWord: true, micLang: 'en-IN',
              voice: '', rate: 1, pitch: 1.05, avatar: 'pink' };
    try { return Object.assign(d, JSON.parse(localStorage.getItem('zevu_settings_v2') || '{}')); }
    catch (e) { return d; }
  }
  function aName() { return settings().assistant === 'Jaddo' ? 'Jaddo' : 'Sri'; }

  var rec = null, mode = null; /* null | 'listen' | 'wake' */
  var wakeOn = false, wakeArmed = false, wakeFails = 0, wakeTimer = null;
  var watchTimer = null, closeTimer = null, userStopped = false;

  var css = document.createElement('style');
  css.textContent =
    '#jvOrb{position:fixed;left:292px;bottom:150px;z-index:35;width:62px;height:62px;border-radius:50%;border:2px solid rgba(255,255,255,.65);cursor:pointer;padding:0;overflow:hidden;background:#1b2a6b;box-shadow:0 0 0 0 rgba(96,165,250,.55),0 10px 28px rgba(0,0,0,.45);animation:jvPulse 2.6s infinite}@media(max-width:860px){#jvOrb{left:14px;bottom:150px}}' +
    '#jvOrb img{width:100%;height:100%;object-fit:cover;display:block}' +
    '#jvOrb.wake{border-color:#34d399}' +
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
  orb.id = 'jvOrb';
  orb.innerHTML = '<img alt="">';
  var panel = document.createElement('div');
  panel.id = 'jvPanel'; panel.setAttribute('role', 'dialog');
  panel.innerHTML =
    '<img id="jvAvatar" alt="">' +
    '<div id="jvState"></div>' +
    '<p id="jvHint"></p>' +
    '<div id="jvWave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>' +
    '<div id="jvTranscript"></div>' +
    '<div><button class="jvBtn main" id="jvListen">🎙 Listen</button>' +
    '<button class="jvBtn" id="jvStop">⏹ Stop</button>' +
    '<button class="jvBtn" id="jvWake"></button>' +
    '<button class="jvBtn" id="jvClose">✕ Close</button></div>' +
    '<div style="margin-top:8px">' +
    ['Open YouTube', 'Check my Gmail', 'Apply for a job TCS Data Scientist', 'Create PDF about data science', 'LinkedIn message reply'].map(function (c) {
      return '<button class="jvChip" data-cmd="' + c + '">' + c + '</button>';
    }).join('') + '</div>';
  document.body.appendChild(orb); document.body.appendChild(panel);

  var stateEl = panel.querySelector('#jvState'), trEl = panel.querySelector('#jvTranscript'),
      hintEl = panel.querySelector('#jvHint'), wakeBtn = panel.querySelector('#jvWake');

  function refresh() {
    var s = settings(), n = aName();
    var img = s.avatar === 'spark' ? 'zevu-logo.webp' : 'jaddo-avatar.webp';
    orb.querySelector('img').src = img;
    panel.querySelector('#jvAvatar').src = img;
    orb.title = 'Talk to ' + n;
    orb.setAttribute('aria-label', 'Talk to ' + n + ' voice assistant');
    panel.setAttribute('aria-label', n + ' voice assistant');
    hintEl.textContent = 'Tap Listen, then say: “Open YouTube”, “Check my Gmail”, “Apply for a job TCS Data Scientist”, or ask anything.';
    wakeBtn.textContent = '“Hey ' + n + '” wake: ' + (wakeOn ? 'On' : 'Off');
    orb.classList.toggle('wake', wakeOn);
    if (!mode && !panel.classList.contains('speaking')) stateEl.textContent = 'Hey ' + (s.name || 'Siva') + ", I'm " + n;
  }
  function setState(cls, label) { panel.className = 'open ' + cls; stateEl.textContent = label; }
  function open() { clearTimeout(closeTimer); refresh(); panel.classList.add('open'); }
  function close() { stopCurrent(); panel.classList.remove('open'); }
  function scheduleClose(ms) {
    clearTimeout(closeTimer);
    closeTimer = setTimeout(function () { panel.classList.remove('open'); }, ms || 4000);
  }

  function speak(text, thenClose) {
    var clean = speakText(text), s = settings();
    if (!clean || !('speechSynthesis' in window)) { if (thenClose) scheduleClose(2500); return; }
    speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(clean);
    u.lang = s.micLang || 'en-IN';
    u.rate = Math.min(2, Math.max(0.5, Number(s.rate) || 1));
    u.pitch = Math.min(2, Math.max(0, Number(s.pitch) || 1));
    if (s.voice) {
      var v = speechSynthesis.getVoices().filter(function (x) { return x.name === s.voice; })[0];
      if (v) u.voice = v;
    }
    u.onstart = function () { open(); setState('speaking', aName() + ' speaking…'); };
    u.onend = u.onerror = function () {
      if (panel.classList.contains('open')) { setState('', 'Hey ' + (settings().name || 'Siva') + ", I'm " + aName()); }
      if (thenClose) scheduleClose(1500);
      resumeWake();
    };
    speechSynthesis.speak(u);
  }

  /* Speak only the reply that appears AFTER this command — the old code
     read the previous answer off the page and spoke that instead. */
  function watchReply(beforeCount, beforeText) {
    clearInterval(watchTimer);
    var started = Date.now();
    watchTimer = setInterval(function () {
      var rows = document.querySelectorAll('#msgs .ans');
      var last = rows[rows.length - 1];
      var isNew = rows.length > beforeCount;
      if (last && (isNew || (last.innerText || '') !== beforeText) && last.querySelector('.copy,button')) {
        var text = (last.innerText || '').replace(/⧉ Copy|↻ Retry|🔊 Listen/g, '').trim();
        if (text && text !== beforeText) {
          clearInterval(watchTimer);
          trEl.textContent = text.slice(0, 220);
          speak(text, true);
          return;
        }
      }
      if (Date.now() - started > 35000) { clearInterval(watchTimer); resumeWake(); }
    }, 500);
  }

  function command(raw) {
    var text = cleanCommand(raw);
    open();
    if (!text) { /* just "Hey Sri" — prompt for the actual command */
      trEl.textContent = '';
      setState('listening', 'Yes bro, cheppu…');
      speak('Yes bro, cheppu');
      setTimeout(listen, 900);
      return;
    }
    trEl.textContent = '“' + text + '”';
    setState('thinking', aName() + ' working…');
    var rows = document.querySelectorAll('#msgs .ans');
    var beforeText = rows.length ? (rows[rows.length - 1].innerText || '') : '';
    var input = document.querySelector('#input');
    if (!input) { trEl.textContent = 'Chat box dorakaledu bro — page refresh chey.'; speak('Chat box dorakaledu bro'); return; }
    input.value = text;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    var btn = document.querySelector('#agentSend') || document.querySelector('#send');
    if (btn) btn.click();
    else input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    watchReply(rows.length, beforeText);
  }

  function stopRec() {
    if (rec) { var r = rec; rec = null; mode = null; r.onend = r.onerror = r.onresult = null; try { r.stop(); } catch (e) {} }
    else mode = null;
  }
  function stopCurrent() {
    userStopped = true;
    stopRec(); clearInterval(watchTimer);
    if ('speechSynthesis' in window) speechSynthesis.cancel();
  }
  function resumeWake() { if (wakeOn && !mode) setTimeout(wakeListen, 600); }

  function showMicError(code) {
    open();
    setState('', 'Mic problem bro');
    trEl.textContent = micErrorMessage(code);
    speak('Mic problem bro. Screen meeda steps chudu.');
  }

  function listen() {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    open(); userStopped = false;
    if (!window.isSecureContext) { showMicError('not-allowed'); return; }
    if (!SR) {
      setState('', 'Voice needs Chrome/Edge bro');
      trEl.textContent = 'Ee browser lo mic speech ledu — Chrome/Edge lo open chey, leda kinda chip tap chey / type chey.';
      speak('Voice needs Chrome bro. Type the command instead.');
      return;
    }
    stopRec();
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    var r = new SR(); rec = r; mode = 'listen';
    r.lang = settings().micLang || 'en-IN';
    r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
    var finalText = '', interimText = '', gotError = '';
    var noSpeechTimer = setTimeout(function () {
      if (mode === 'listen' && !finalText && !interimText) { try { r.stop(); } catch (e) {} }
    }, 12000);
    r.onstart = function () { setState('listening', 'Listening… speak now'); trEl.textContent = ''; };
    r.onresult = function (e) {
      interimText = '';
      for (var i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) finalText += e.results[i][0].transcript;
        else interimText += e.results[i][0].transcript;
      }
      trEl.textContent = '“' + (finalText || interimText) + '”';
    };
    r.onerror = function (e) { gotError = e.error || 'unknown'; };
    r.onend = function () {
      clearTimeout(noSpeechTimer);
      if (rec === r) { rec = null; mode = null; }
      if (userStopped) { userStopped = false; resumeWake(); return; }
      var q = cleanCommand(finalText || interimText);
      if (q) { command(q); return; }
      if (gotError && gotError !== 'aborted') {
        if (isFatalMicError(gotError)) setWake(false, true);
        showMicError(gotError);
        return;
      }
      setState('', 'Vinapadaledu bro');
      trEl.textContent = 'Listen tap chesi clear ga cheppu — “Open YouTube” laga.';
      resumeWake();
    };
    try { r.start(); }
    catch (e) { rec = null; mode = null; showMicError('unknown'); }
  }

  function wakeListen() {
    if (!wakeOn || mode) return;
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR || !window.isSecureContext) { setWake(false, true); return; }
    var r = new SR(); rec = r; mode = 'wake';
    r.lang = settings().micLang || 'en-IN';
    r.interimResults = true; r.continuous = true; r.maxAlternatives = 1;
    var handled = false;
    r.onresult = function (e) {
      if (handled) return;
      for (var i = e.resultIndex; i < e.results.length; i++) {
        var t = e.results[i][0].transcript || '';
        var hit = wakeMatch(t);
        /* Interim can fire mid-sentence ("hey sri open…"): wait for final,
           unless the command already looks complete. */
        if (hit && (e.results[i].isFinal || hit.command.split(/\s+/).length >= 3)) {
          handled = true; wakeFails = 0;
          stopRec(); open(); command(t);
          return;
        }
      }
    };
    r.onerror = function (e) {
      if (handled) return;
      var code = e.error || 'unknown';
      if (isFatalMicError(code)) { handled = true; stopRec(); setWake(false, true); showMicError(code); }
      /* no-speech/network/aborted: onend restarts with backoff */
    };
    r.onend = function () {
      if (rec === r) { rec = null; mode = null; }
      if (handled || !wakeOn) return;
      wakeFails++;
      var wait = Math.min(15000, 700 * Math.pow(2, Math.min(wakeFails, 4)));
      clearTimeout(wakeTimer); wakeTimer = setTimeout(wakeListen, wait);
    };
    try { r.start(); wakeFails = 0; }
    catch (e) {
      rec = null; mode = null;
      clearTimeout(wakeTimer); wakeTimer = setTimeout(wakeListen, 2000);
    }
  }

  function setWake(on, silent) {
    wakeOn = !!on;
    refresh();
    if (wakeOn) { wakeArmed = true; if (!mode) wakeListen(); }
    else { clearTimeout(wakeTimer); if (mode === 'wake') stopRec(); }
    if (!silent && panel.classList.contains('open')) {
      setState(wakeOn ? 'listening' : '', wakeOn ? 'Say “Hey ' + aName() + ' …”' : 'Wake off bro');
    }
  }

  orb.addEventListener('click', function () {
    if (mode === 'listen') { stopCurrent(); setState('', 'Stopped bro'); resumeWake(); return; }
    open(); listen();
  });
  panel.querySelector('#jvListen').addEventListener('click', listen);
  panel.querySelector('#jvStop').addEventListener('click', function () {
    stopCurrent(); setState('', 'Stopped bro'); resumeWake();
  });
  panel.querySelector('#jvClose').addEventListener('click', close);
  wakeBtn.addEventListener('click', function () {
    var on = !wakeOn;
    /* Keep Settings in sync so the toggle there tells the truth. */
    try {
      var s = JSON.parse(localStorage.getItem('zevu_settings_v2') || '{}');
      s.wakeWord = on; localStorage.setItem('zevu_settings_v2', JSON.stringify(s));
    } catch (e) {}
    open(); setWake(on);
  });
  panel.querySelectorAll('.jvChip').forEach(function (c) {
    c.addEventListener('click', function () { command(c.dataset.cmd); });
  });

  /* Wake word: browsers need one user gesture before mic can start, so arm
     on first tap/keypress when Settings has wake on (default). */
  refresh();
  if (settings().wakeWord !== false) {
    wakeOn = true; refresh();
    var arm = function () {
      if (wakeArmed) return; wakeArmed = true;
      document.removeEventListener('pointerdown', arm);
      document.removeEventListener('keydown', arm);
      if (wakeOn && !mode) wakeListen();
    };
    document.addEventListener('pointerdown', arm);
    document.addEventListener('keydown', arm);
  }
  /* Settings changed in another tab / by the settings page. */
  window.addEventListener('storage', function (e) {
    if (e.key !== 'zevu_settings_v2') return;
    var want = settings().wakeWord !== false;
    if (want !== wakeOn) setWake(want, true); else refresh();
  });
  if ('speechSynthesis' in window) speechSynthesis.getVoices();

  window.SriVoice = { open: open, close: close, listen: listen, speak: speak,
                      stop: stopCurrent, command: command, cleanCommand: cleanCommand,
                      wakeMatch: wakeMatch, setWake: setWake, refresh: refresh,
                      isWakeOn: function () { return wakeOn; } };
  window.JaddoVoice = window.SriVoice; /* legacy alias */
})();
