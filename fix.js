/* Zevu fix layer: auto-speak OFF by default, real Add Account sign-in links,
   LinkedIn post share, and no context-prefix mixing in displayed text. */
(function () {
  'use strict';

  /* ---- Auto-speak: OFF by default (one-time migration + guard) ---- */
  try {
    var st = JSON.parse(localStorage.getItem('zevu3') || '{}');
    if (!localStorage.getItem('zevu_fix_v2')) {
      st.autoSpeak = false;
      localStorage.setItem('zevu3', JSON.stringify(st));
      localStorage.setItem('zevu_fix_v2', '1');
    } else if (st.autoSpeak === undefined) {
      st.autoSpeak = false;
      localStorage.setItem('zevu3', JSON.stringify(st));
    }
  } catch (e) {}

  function autoSpeakOn() {
    try { return JSON.parse(localStorage.getItem('zevu3') || '{}').autoSpeak === true; }
    catch (e) { return false; }
  }

  /* Manual Listen / speaker taps may still speak; automatic replies may not
     unless the user explicitly turned Auto-speak ON in Settings. */
  var allowSpeakUntil = 0;
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('button,a') : null;
    if (!b) return;
    var t = (b.textContent || '') + ' ' + (b.getAttribute('aria-label') || '') + ' ' + (b.title || '');
    if (/listen|speak/i.test(t)) allowSpeakUntil = Date.now() + 4000;
  }, true);

  if (window.speechSynthesis && speechSynthesis.speak) {
    var origSpeak = speechSynthesis.speak.bind(speechSynthesis);
    speechSynthesis.speak = function (u) {
      if (autoSpeakOn() || Date.now() < allowSpeakUntil) return origSpeak(u);
    };
    try { speechSynthesis.cancel(); } catch (e) {}
  }

  /* ---- Real sign-in pages for Add Account ---- */
  var ACCOUNTS = {
    'LinkedIn': 'https://www.linkedin.com/login',
    'Gmail': 'https://accounts.google.com/signin/v2/identifier?service=mail',
    'Google Drive': 'https://accounts.google.com/signin/v2/identifier?service=drive',
    'Drive': 'https://accounts.google.com/signin/v2/identifier?service=drive',
    'Google Calendar': 'https://accounts.google.com/signin/v2/identifier?service=cl',
    'Calendar': 'https://accounts.google.com/signin/v2/identifier?service=cl',
    'Instagram': 'https://www.instagram.com/accounts/login/',
    'GitHub': 'https://github.com/login',
    'YouTube': 'https://accounts.google.com/signin/v2/identifier?service=youtube',
    'Notion': 'https://www.notion.so/login',
    'Slack': 'https://slack.com/signin',
    'X': 'https://x.com/i/flow/login',
    'Twitter': 'https://x.com/i/flow/login',
    'Facebook': 'https://www.facebook.com/login/',
    'WhatsApp': 'https://web.whatsapp.com/',
    'Telegram': 'https://web.telegram.org/',
    'Spotify': 'https://accounts.spotify.com/login',
    'Zoom': 'https://zoom.us/signin'
  };

  function visible(el) {
    var r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }

  function addAccountButtons() {
    var heads = document.querySelectorAll('h1,h2,h3,h4');
    var inConnectors = false;
    heads.forEach(function (h) { if (/connectors/i.test(h.textContent || '') && visible(h)) inConnectors = true; });
    if (!inConnectors) return;
    var names = Object.keys(ACCOUNTS);
    document.querySelectorAll('div,li,section,article,label').forEach(function (card) {
      if (card.querySelector('a[data-zevu-add]')) return;
      var text = (card.textContent || '').replace(/\s+/g, ' ').trim();
      if (text.length > 220) return;
      var key = names.find(function (k) {
        return new RegExp('(^|\\s)' + k.replace(/ /g, '\\s') + '(\\s|$)').test(text);
      });
      if (!key) return;
      /* Only the smallest card containing the name (not a parent list). */
      var childHas = Array.prototype.some.call(card.children, function (c) {
        return (c.textContent || '').indexOf(key) !== -1 && c.querySelector && c.querySelector('button,input');
      });
      if (childHas && card.children.length > 4) return;
      if (!card.querySelector('button,input,[role="switch"]')) return;
      var a = document.createElement('a');
      a.dataset.zevuAdd = key;
      a.textContent = 'Add account';
      a.href = ACCOUNTS[key];
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.setAttribute('aria-label', 'Add ' + key + ' account - opens the real ' + key + ' sign-in page in a new tab');
      a.style.cssText = 'display:inline-block;margin:8px 0 4px;padding:7px 14px;border-radius:999px;background:#6d5cff;color:#fff;font-size:13px;font-weight:600;text-decoration:none';
      card.appendChild(a);
    });
  }

  /* ---- LinkedIn post share: open the real LinkedIn composer ---- */
  function addLinkedInShare() {
    document.querySelectorAll('button').forEach(function (b) {
      if (b.dataset.zevuShare || !visible(b)) return;
      if (!/save (post|draft)/i.test(b.textContent || '')) return;
      b.dataset.zevuShare = '1';
      var s = document.createElement('button');
      s.type = 'button';
      s.textContent = 'Share on LinkedIn';
      s.style.cssText = 'margin-left:8px;padding:9px 16px;border-radius:999px;background:#0a66c2;color:#fff;border:0;font-weight:600;cursor:pointer';
      s.addEventListener('click', function () {
        var scope = b.closest('.modal,.sheet,[role="dialog"]') || document;
        var ta = scope.querySelector('textarea');
        var text = ta ? ta.value : '';
        try { navigator.clipboard.writeText(text); } catch (err) {} window.open('https://www.linkedin.com/feed/?shareActive=true&text=' + encodeURIComponent(text), '_blank', 'noopener');
      });
      b.insertAdjacentElement('afterend', s);
    });
  }

  /* ---- Strip injected context prefixes from anything displayed ---- */
  function cleanDisplayed() {
    document.querySelectorAll('#hist button,.msg,.bubble').forEach(function (el) {
      if (el.children.length && el.tagName !== 'BUTTON') return;
      var t = el.textContent || '';
      var c = t.replace(/^(\s*[^\w\s]*\s*)\[[^\]]*\]\s*/, '$1').replace(/\[.*$/, '').trim(); if (c.length < 3) c = 'Chat';
      if (c !== t) el.textContent = c;
    });
  }

  var queued = false;
  function enhance() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(function () {
      queued = false;
      try { addAccountButtons(); } catch (e) {}
      try { addLinkedInShare(); } catch (e) {}
      try { cleanDisplayed(); } catch (e) {}
    });
  }

  new MutationObserver(enhance).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class','style','hidden'] });
  document.addEventListener('DOMContentLoaded', enhance); setInterval(enhance, 1500); setInterval(addByToggle, 1500); function addByToggle(){document.querySelectorAll('button[aria-label^="Toggle "]').forEach(function(b){var name=b.getAttribute('aria-label').slice(7).trim();var url=ACCOUNTS[name];if(!url)return;var row=b.parentElement;if(!row||row.querySelector('a[data-zevu-add]'))return;var a=document.createElement('a');a.dataset.zevuAdd=name;a.textContent='Add account';a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.setAttribute('aria-label','Add '+name+' account - opens the real '+name+' sign-in page in a new tab');a.style.cssText='display:inline-block;margin:8px 0 4px 12px;padding:7px 14px;border-radius:999px;background:#6d5cff;color:#fff;font-size:13px;font-weight:600;text-decoration:none;flex:none';row.appendChild(a);});} document.addEventListener('click', function () { setTimeout(enhance, 300); }, true);
  enhance();
})();
