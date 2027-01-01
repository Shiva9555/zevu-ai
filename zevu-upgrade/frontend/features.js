// Zevu Phase 2 features UI — personality, memory, goals, spaces,
// calendar, voice (Web Speech API), plans. Plain JS, no build step.
// Add to index.html: <link rel="stylesheet" href="features.css">
//                    <script src="features.js"></script>
// Backend URL comes from config.js (window.ZEVU_BACKEND) if present.
(function () {
  var API = (window.ZEVU_BACKEND || "").replace(/\/$/, "");
  var userId = localStorage.getItem("zevu_user") || "siva";

  function el(html) { var d = document.createElement("div"); d.innerHTML = html; return d.firstChild; }
  function api(path, body) {
    if (!API) return Promise.resolve({ note: "Backend URL not set in config.js — demo mode" });
    return fetch(API + path, { method: body ? "POST" : "GET",
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined }).then(function (r) { return r.json(); });
  }

  var panel = el('<section class="zevu-features">' +
    '<h2>Zevu Features</h2>' +
    '<div class="zf-card"><h3>Agent personality</h3>' +
    '<label>Name <input id="zf-name" value="Zevu"></label>' +
    '<label>Style <select id="zf-style"><option>simple</option><option>detailed</option></select></label>' +
    '<button id="zf-save-personality">Save</button></div>' +
    '<div class="zf-card"><h3>Memory</h3><input id="zf-fact" placeholder="Remember this...">' +
    '<button id="zf-add-fact">Remember</button><ul id="zf-facts"></ul></div>' +
    '<div class="zf-card"><h3>Goals &amp; today tasks</h3>' +
    '<input id="zf-goal" placeholder="New goal"><button id="zf-add-goal">Add goal</button>' +
    '<input id="zf-task" placeholder="Today task"><button id="zf-add-task">Add task</button>' +
    '<ul id="zf-goals"></ul></div>' +
    '<div class="zf-card"><h3>Spaces</h3>' +
    '<select id="zf-template"><option>job_tracker</option><option>study</option>' +
    '<option>dashboard</option><option>checklist</option></select>' +
    '<button id="zf-add-space">Create space</button><ul id="zf-spaces"></ul></div>' +
    '<div class="zf-card"><h3>Calendar</h3><input id="zf-event" placeholder="Event title">' +
    '<input id="zf-when" type="datetime-local"><button id="zf-add-event">Add event</button></div>' +
    '<div class="zf-card"><h3>Voice</h3><button id="zf-mic">🎤 Talk</button>' +
    '<button id="zf-speak">🔊 Listen to reply</button><p id="zf-voice-note"></p></div>' +
    '<div class="zf-card"><h3>Plans</h3><p>Free ₹0 · Plus ₹199/month · ' +
    '₹499/3 months · ₹1,499/year</p><p>Payment gateway coming soon.</p></div>' +
    '<div class="zf-card"><h3>Mobile &amp; WhatsApp</h3>' +
    '<p>Add this site to phone home screen for app feel. ' +
    'WhatsApp chat needs WhatsApp Business API account — coming later.</p></div>' +
    '</section>');
  document.body.appendChild(panel);

  function li(listId, text) {
    var ul = document.getElementById(listId);
    if (ul) ul.appendChild(el("<li></li>")).textContent = text;
  }
  document.getElementById("zf-save-personality").onclick = function () {
    api("/memory/personality", { user_id: userId,
      agent_name: document.getElementById("zf-name").value,
      style: document.getElementById("zf-style").value, language: "English" });
  };
  document.getElementById("zf-add-fact").onclick = function () {
    var v = document.getElementById("zf-fact").value; if (!v) return;
    li("zf-facts", v); api("/memory", { user_id: userId, fact: v });
  };
  document.getElementById("zf-add-goal").onclick = function () {
    var v = document.getElementById("zf-goal").value; if (!v) return;
    li("zf-goals", "🎯 " + v); api("/goals", { user_id: userId, title: v });
  };
  document.getElementById("zf-add-task").onclick = function () {
    var v = document.getElementById("zf-task").value; if (!v) return;
    li("zf-goals", "✅ " + v); api("/goals/tasks", { user_id: userId, title: v });
  };
  document.getElementById("zf-add-space").onclick = function () {
    var v = document.getElementById("zf-template").value;
    li("zf-spaces", v); api("/spaces", { user_id: userId, template: v });
  };
  document.getElementById("zf-add-event").onclick = function () {
    api("/calendar", { user_id: userId,
      title: document.getElementById("zf-event").value,
      when: document.getElementById("zf-when").value });
  };
  // Voice: Web Speech API, no key needed. Chrome/Edge best.
  document.getElementById("zf-mic").onclick = function () {
    var Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
    var note = document.getElementById("zf-voice-note");
    if (!Rec) { note.textContent = "Voice not supported in this browser. Try Chrome."; return; }
    var rec = new Rec(); rec.lang = "en-IN";
    rec.onresult = function (e) { note.textContent = e.results[0][0].transcript; };
    rec.start();
  };
  document.getElementById("zf-speak").onclick = function () {
    var text = document.getElementById("zf-voice-note").textContent || "Hello, I am Zevu.";
    var u = new SpeechSynthesisUtterance(text); u.lang = "en-IN";
    speechSynthesis.speak(u);
  };
})();
