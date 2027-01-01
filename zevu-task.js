/* Zevu task routing ENGINE — Zevu AI is an engine you can route a task to:
   forward/route any task ("route this task: apply TCS", "forward this:
   LinkedIn reply") and the engine picks the right lane — direct open,
   draft card, PDF, search, reminder or the approval task loop — then
   runs it with plan -> draft -> approval -> official site -> proof.
   "muse ai directly take a task and do you work you", "take a task: apply
   TCS", "directly do X", "search X", "remind me X" are routed as TASKS
   (plan -> draft -> approval -> official site -> proof), never sent to
   chat where they used to time out into the busy error. Normal questions
   still go to chat. Nothing is submitted/posted/sent without approval. */
(function () {
  'use strict';

  var FILLER = /^(and\s+)?(do\s+(you|your|the)\s+work(\s+you)?|work\s*(chey|cheyyi|bro|yaa)?|do\s+it|please|bro|yaa|now|directly|direct\s+ga|overall|complete\s+chey|chey|cheyyi|kavali|please\s+do\s+it)[\s.!]*$/i;

  function cleanInner(s) {
    return String(s || '').replace(/^[:,\-\s]+/, '').replace(/\s+/g, ' ').trim();
  }

  // Returns null for normal chat/questions, else a task route object.
  function routeTask(raw) {
    var text = String(raw || '').trim();
    if (!text) return null;
    var q = text.toLowerCase().replace(/[?.!]+$/, '').trim();
    // Strict: questions always chat, never become a task card.
    if (/^(explain|what|how|why|when|where|who|which|describe|define|tell me|meaning|difference)\b/.test(q)) return null;

    // Backup direct routes (screenshot "opean broswer" fell to chat):
    // typo-normalised browser panel + PDF create/download.
    var nq = q.replace(/\b(opean|opan|opne|oppan|openn)\b/g, 'open')
      .replace(/\b(broswer|broser|bowser|brower|browsery|browsry|brosery|browserr|browzer)\b/g, 'browser')
      .replace(/^(hey\s+)?(sri|sree|shri|jaddo|zevu)[,\s]+/, '')
      .replace(/^((yesterday|today|now|please|bro|yaa|directly)[,\s]+)+/, '').trim();
    if (/^((open|show|launch|start)\s+(the\s+)?browser(\s+panel)?|browser\s+(open|panel)|browser)(\s+(chey|cheyyi|bro|yaa|please))?$/.test(nq))
      return { kind: 'browser' };
    // Backup: "check my gmail" / "open my drive files" direct open.
    var sites = { gmail: ['Gmail', 'https://mail.google.com/'], mail: ['Gmail', 'https://mail.google.com/'],
      email: ['Gmail', 'https://mail.google.com/'], inbox: ['Gmail', 'https://mail.google.com/'],
      drive: ['Google Drive', 'https://drive.google.com/'], calendar: ['Google Calendar', 'https://calendar.google.com/'],
      youtube: ['YouTube', 'https://www.youtube.com/'], linkedin: ['LinkedIn', 'https://www.linkedin.com/feed/'],
      instagram: ['Instagram', 'https://www.instagram.com/'], whatsapp: ['WhatsApp', 'https://web.whatsapp.com/'],
      github: ['GitHub', 'https://github.com/'], facebook: ['Facebook', 'https://www.facebook.com/'] };
    var cm = nq.match(/^(?:check|show|see|view|open|launch)\s+(?:my\s+|the\s+)?(gmail|mail|email|inbox|drive|calendar|youtube|linkedin|instagram|whatsapp|github|facebook)(?:\s+(?:files|inbox|messages))?(?:\s+for\s+(.+))?$/);
    if (cm) { var dest = sites[cm[1]][1];
      if (cm[2] && sites[cm[1]][0] === 'Gmail') dest = 'https://mail.google.com/mail/u/0/#search/' + encodeURIComponent(cm[2].trim());
      return { kind: 'open', platform: sites[cm[1]][0], dest: dest }; }
    if (/\bpdf\b/.test(nq) && /\b(create|make|generate|download|give|send|chey|cheyyi|kavali|book|file|resume|notes?)\b/.test(nq)) {
      var topic = (text.match(/\b(?:about|on|for|of)\s+(.+)$/i) || [])[1] || '';
      if (!topic) { var pm = nq.match(/^(.+?)\s+(?:book\s+)?pdf\b/); if (pm && !/^(create|make|generate|download|give|send|please|the|a)$/.test(pm[1].trim())) topic = pm[1]; }
      topic = String(topic).replace(/\b(create|make|generate|download|chey|cheyyi|kavali|please|bro|yaa|file|book|pdf)\b/ig, ' ').replace(/\s+/g, ' ').trim();
      return { kind: 'pdf', topic: topic || 'Zevu AI Notes' };
    }

    // Search: "search AI jobs", "google search TCS careers", "google TCS jobs"
    var m = q.match(/^(?:please\s+)?(?:google\s+search|search\s+online|search|find\s+online)\s+(.+)$/)
      || q.match(/^google\s+(.{3,})$/);
    if (m && !/^(open|browser)\b/.test(m[1])) {
      var query = cleanInner(text.slice(text.toLowerCase().indexOf(m[1])));
      return { kind: 'search', query: query || m[1],
        dest: 'https://www.google.com/search?q=' + encodeURIComponent(query || m[1]) };
    }

    // Reminder: "remind me to apply BEL tomorrow"
    m = text.match(/^(?:please\s+)?remind\s+me\s+(?:to\s+)?(.+)$/i)
      || text.match(/^reminder\s*[:\-]\s*(.+)$/i);
    if (m) return { kind: 'reminder', goal: cleanInner(m[1]) };

    // Route/forward a task to the engine: "route this task: apply TCS",
    // "forward this task LinkedIn reply", "route a task to zevu: X"
    m = text.match(/^(?:please\s+)?(?:route|forward|send|give)\s+(?:this\s+|a\s+|the\s+|my\s+)?task\b\s*(?:to\s+(?:zevu|sri|jaddo|muse(?:\s*ai)?|the\s+engine))?\s*[:,-]?\s*(.*)$/i)
      || text.match(/^(?:please\s+)?(?:route|forward)\s+(?:this\s+)?(?:to\s+(?:zevu|sri|jaddo|the\s+engine))?\s*[:,-]\s*(.+)$/i);
    if (m) {
      var routed = cleanInner(m[1]);
      if (!routed || FILLER.test(routed)) return { kind: 'task-menu', engine: ENGINE.name };
      return { kind: 'delegate', goal: routed, engine: ENGINE.name };
    }
    if (/^(zevu\s+)?(task\s+)?(routing\s+)?engine$/.test(q) || /route a task/.test(q)) return { kind: 'task-menu', engine: ENGINE.name };

    // Delegated task with content: "take a task: X", "directly do X", "task: X"
    m = text.match(/^(?:please\s+)?(?:take|do|start|complete|finish|handle)\s+(?:a\s+|the\s+|this\s+|my\s+)?task\b\s*[:,\-]?\s*(.*)$/i)
      || text.match(/^(?:please\s+)?directly\s+(?:do|work\s+on|handle|complete)\s+(.+)$/i)
      || text.match(/^task\s*[:\-]\s*(.+)$/i)
      || text.match(/^(?:please\s+)?(?:work\s+chey|chey\s+direct\s+ga)\s*[:,\-]?\s*(.+)$/i);
    if (m) {
      var inner = cleanInner(m[1]);
      if (!inner || FILLER.test(inner)) return { kind: 'task-menu' };
      return { kind: 'delegate', goal: inner };
    }

    // Meta task request (screenshot): "muse ai directly take a task and
    // do you work you", "directly work chey", "task teesko", "do my work"
    if (/\b(muse\s*ai|zevu|sri|jaddo)\b/.test(q) && /\b(task|directly|direct|work|chey)\b/.test(q)) return { kind: 'task-menu' };
    if (/^(please\s+)?(directly\s+work|direct\s+ga\s+work|work\s+chey|task\s+teesko|do\s+my\s+work|overall\s+work|complete\s+chey)(\s+(bro|yaa|please|now|directly|chey|cheyyi))*$/.test(q)) return { kind: 'task-menu' };

    // Platform action the agent layer missed: "send resume to TCS",
    // "post this on linkedin ..." -> task loop draft + approval.
    if (/^(please\s+)?(send|post|apply|reply|message|forward|share)\b/.test(q)
      && /\b(linkedin|instagram|whatsapp|gmail|mail|email|tcs|infosys|wipro|accenture|cognizant|hr|recruiter|resume)\b/.test(q)) {
      return { kind: 'delegate', goal: text };
    }
    return null;
  }

  var ENGINE = {
    name: 'Zevu Task Routing Engine',
    description: 'Zevu AI is an engine you can route a task to. Forward any task — job apply, LinkedIn reply/post, mail draft, PDF, search, reminder, open a site — and the engine routes it to the right lane, prepares the draft/plan, asks your approval, opens the official site and saves proof. Nothing is submitted, posted or sent without your approval.',
    lanes: ['direct-open', 'draft-card', 'pdf', 'search', 'reminder', 'browser-panel', 'approval-task-loop']
  };

  function planFor(goal) {
    return [
      'Understand: ' + goal,
      'Prepare draft / plan (Gemini task loop)',
      'Your approval — nothing submits before this',
      'Open official site / connector',
      'Proof saved in Zevu'
    ];
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { routeTask: routeTask, planFor: planFor, ENGINE: ENGINE };
    return;
  }
  if (window.ZevuTask) return;

  var $ = function (s) { return document.querySelector(s); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  function addRow(userText, html) {
    var home = $('#home'); if (home) home.style.display = 'none';
    var msgs = $('#msgs'); if (!msgs) return null;
    msgs.style.display = 'flex';
    if (userText) {
      var me = document.createElement('div'); me.className = 'row me';
      me.innerHTML = '<div class="bubble">' + esc(userText) + '</div>';
      msgs.appendChild(me);
    }
    var row = document.createElement('div'); row.className = 'row';
    row.innerHTML = '<div class="ava"><img src="jaddo-avatar.webp" alt="Sri" style="width:100%;height:100%;object-fit:cover;border-radius:50%"></div>'
      + '<div class="ans" style="flex:1;min-width:0">' + html + '</div>';
    msgs.appendChild(row);
    row.scrollIntoView({ behavior: 'smooth', block: 'end' });
    return row;
  }

  var MENU = [
    ['💼 Apply TCS Data Scientist', 'Apply for a job TCS Data Scientist'],
    ['💬 LinkedIn message reply', 'LinkedIn message reply'],
    ['✍️ LinkedIn post', 'LinkedIn post about Zevu AI'],
    ['✉️ Mail reply draft', 'Mail reply draft'],
    ['🌐 Open browser', 'open browser'],
    ['📄 Create PDF', 'create pdf about data science'],
    ['✦ Task loop: apply TCS', '__taskloop__']
  ];

  function showMenu(userText) {
    var row = addRow(userText,
      '<div class="zevu-inline"><button type="button" class="zevu-x" aria-label="Close">×</button>'
      + '<div class="zevu-card"><h2>Task teeskunna bro ✓</h2>'
      + '<p><b>Zevu is a task routing engine</b> — route/forward any task to me, nenu right lane ki pampi draft ready chesi, nee approval tarvata official site open chestha. '
      + 'Submit/post/send nee approval lekunda cheyyanu. Edi start cheyyali? Leda task type chey: '
      + '<b>“take a task: apply for a job Infosys Data Scientist”</b></p>'
      + '<div class="zevu-row">' + MENU.map(function (x) {
          return '<button type="button" data-cmd="' + esc(x[1]) + '">' + esc(x[0]) + '</button>';
        }).join('') + '</div></div></div>');
    if (!row) return;
    row.querySelector('.zevu-x').onclick = function () { row.remove(); };
    row.querySelectorAll('[data-cmd]').forEach(function (b) {
      b.onclick = function () {
        if (b.dataset.cmd === '__taskloop__') {
          if (window.ZevuTasks) window.ZevuTasks.run('Apply for a job TCS Data Scientist', ['gmail', 'drive']);
          return;
        }
        if (window.ZevuAgent && window.ZevuAgent.runCommand(b.dataset.cmd)) return;
        handle(b.dataset.cmd);
      };
    });
  }

  function showTask(userText, goal) {
    var steps = planFor(goal).map(function (s, i) {
      return '<div style="padding:7px 10px;border:1px solid #ffffff22;border-radius:10px;margin:6px 0">'
        + (i === 0 ? '✓ ' : '○ ') + esc(s) + '</div>';
    }).join('');
    var row = addRow(userText,
      '<div class="zevu-inline"><button type="button" class="zevu-x" aria-label="Close">×</button>'
      + '<div class="zevu-card"><h2>✦ Zevu Task</h2><p><b>' + esc(goal) + '</b></p>' + steps
      + '<p>Task loop start chesthunna — draft card vastundi, approve chesthe ne next step.</p>'
      + '<div class="zevu-row"><button type="button" data-a="run">Run task loop</button>'
      + '<button type="button" class="ghost" data-a="browser">🌐 Browser panel</button></div></div></div>');
    if (!row) return;
    row.querySelector('.zevu-x').onclick = function () { row.remove(); };
    var run = function () { if (window.ZevuTasks) window.ZevuTasks.run(goal, ['gmail', 'drive']); };
    row.querySelector('[data-a="run"]').onclick = run;
    row.querySelector('[data-a="browser"]').onclick = function () {
      if (window.ZevuBrowser) window.ZevuBrowser.open();
    };
    if (window.zevuProof) window.zevuProof('task_started', goal, '');
    run(); // Muse-like: take the task and start, approval gate inside
  }

  function handle(text) {
    var route = routeTask(text);
    if (!route) return false;
    var input = $('#input');
    if (input) { input.value = ''; input.dispatchEvent(new Event('input', { bubbles: true })); }
    if (route.kind === 'task-menu') { showMenu(text); return true; }
    if (route.kind === 'browser') {
      addRow(text, '<p>Browser panel open chesthunna bro \u2713</p>');
      if (window.ZevuBrowser) window.ZevuBrowser.open();
      return true;
    }
    if (route.kind === 'pdf') {
      if (window.ZevuAgent && window.ZevuAgent.runCommand(text)) return true;
      if (window.ZevuAgent && window.ZevuAgent.createPdf) {
        var made = window.ZevuAgent.createPdf(route.topic, true);
        addRow(text, '<p>PDF create chesina bro \u2713 Download avuthundi \u2014 ' + esc(route.topic)
          + ' <a href="' + esc(made.url) + '" download="' + esc(made.name) + '" style="color:#7dd3fc;font-weight:700">\u2b07 Download PDF</a></p>');
        return true;
      }
      return false;
    }
    if (route.kind === 'open') {
      addRow(text, '<p>Opening ' + esc(route.platform) + ' bro \u2713 <a href="' + esc(route.dest)
        + '" target="_blank" rel="noopener" style="color:#7dd3fc;font-weight:700">Open ' + esc(route.platform) + ' \u2192</a></p>');
      if (window.zevuProof) window.zevuProof('site_opened', route.platform + ' opened directly', route.dest);
      window.open(route.dest, '_blank', 'noopener');
      return true;
    }
    if (route.kind === 'search') {
      addRow(text, '<p>Searching bro ✓ <a href="' + esc(route.dest) + '" target="_blank" rel="noopener" '
        + 'style="color:#7dd3fc;font-weight:700">Open results →</a></p>');
      if (window.zevuProof) window.zevuProof('search_opened', route.query, route.dest);
      window.open(route.dest, '_blank', 'noopener');
      return true;
    }
    if (route.kind === 'reminder') {
      try {
        var list = JSON.parse(localStorage.getItem('zevu_reminders') || '[]');
        list.push({ text: route.goal, at: Date.now() });
        localStorage.setItem('zevu_reminders', JSON.stringify(list.slice(-50)));
      } catch (e) {}
      addRow(text, '<p>Reminder save chesina bro ✓ — <b>' + esc(route.goal) + '</b></p>');
      return true;
    }
    // delegate: existing agent commands first (apply/post/reply/open),
    // anything else becomes a task-loop card.
    if (window.ZevuAgent && window.ZevuAgent.parseCommand(route.goal)) {
      return window.ZevuAgent.runCommand(route.goal);
    }
    showTask(text, route.goal);
    return true;
  }

  // Capture phase, registered after agent.js: agent commands win first,
  // task phrasing the agent missed is handled here instead of chat.
  document.addEventListener('click', function (e) {
    if (!e.target.closest('#send,#agentSend')) return;
    var input = $('#input');
    if (input && routeTask(input.value)) {
      e.preventDefault(); e.stopImmediatePropagation(); handle(input.value.trim());
    }
  }, true);
  document.addEventListener('keydown', function (e) {
    if (e.target.id === 'input' && e.key === 'Enter' && !e.shiftKey && routeTask(e.target.value)) {
      e.preventDefault(); e.stopImmediatePropagation(); handle(e.target.value.trim());
    }
  }, true);

  window.ZevuTask = { routeTask: routeTask, planFor: planFor, handle: handle, ENGINE: ENGINE };
})();
