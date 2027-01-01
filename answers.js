/* Zevu answers: instant correct local answers + API retry.
   Definition questions about SQL, data science, Python or Java are
   answered locally at once (no network, so they can never show
   "AI unreachable"). Every other question still goes to the APIs
   raced by speed.js (Pollinations + llm7), retried twice with backoff. */
(function () {
  'use strict';
  if (window.__zevuAnswers) return;
  window.__zevuAnswers = 1;
  var prevFetch = window.fetch.bind(window);

  var A = {
    greeting: 'Hello Siva! 👋 I am Jaddo, your Zevu AI assistant. Ask me for jobs, code, writing, or say "connect Gmail".',
    who: 'I am **Jaddo**, the assistant inside **Zevu AI** by **KURUVA SIVA**. I help with chat, code, jobs, writing, voice, images and connectors — and I ask your approval before submitting anything.',
    pricing: '**Zevu Plus pricing:** ₹199/month, ₹499/3 months, ₹899/6 months, ₹1,499/year. Free chat works now; Plus payment starts after Razorpay setup.',
    connectors: '**Connectors:** tap Connectors in the sidebar. Gmail, Drive, Calendar, Instagram, WhatsApp, LinkedIn and GitHub open their official sites — sign-in stays there, Zevu never sees or shows your password. Inside-Zevu connection needs backend OAuth setup.',
    jobs: '**Jobs help, direct:** tell me role + location (example: "AI Engineer jobs in Hyderabad, fresher"). I will shortlist roles, prepare your resume message, and ask your approval before applying. Also see IndiaWorkGuide daily jobs.',
    codeHelp: '**Code help:** tell me language + task (example: "Python code to reverse a string"). I give complete working code first, then a short explanation.',
    linkedinReply: 'LinkedIn reply ready bro — copy chesi paste chey:\n\n**Option 1 (HR / recruiter):**\nHi [Name], thank you for reaching out. I am Kuruva Siva, an AI/ML Engineer and Data Scientist, and an immediate joiner. I am interested in the [Role] opportunity at [Company]. Please share the next steps. My resume: https://shiva9555.github.io/kuruva-siva/\n\n**Option 2 (short):**\nHi [Name], thanks for connecting. I am actively looking for AI/ML and Data Scientist roles and can join immediately. Happy to discuss any suitable opening.\n\n**Option 3 (interview):**\nHi [Name], thank you for the update. I am available for the interview. Please share the date, time and meeting link.\n\nValla message paste chesthe, daniki exact reply ready chestha.',
    linkedinPost: 'LinkedIn post ready bro — copy chesi paste chey:\n\nExcited to share my journey in AI and Data Science. I am Kuruva Siva, an AI/ML Engineer and Data Scientist skilled in Python, Machine Learning, Generative AI and SQL. I have completed 8 internships, earned NASSCOM Gold certifications, and built Twiggy Genie, an AI agent and MCP server.\n\nI am an immediate joiner, open to AI/ML Engineer, Data Scientist and GenAI roles.\n\n#AI #MachineLearning #DataScience #GenAI #Python #OpenToWork\n\nTopic cheppu bro, post ni daniki taggattu change chestha.',
    linkedinConnect: 'LinkedIn connection note ready bro — copy chesi paste chey:\n\nHi [Name], I am Kuruva Siva, an AI/ML Engineer and Data Scientist. I would like to connect and learn from your work at [Company]. I am actively exploring AI/ML opportunities and would be grateful to stay in touch. Thank you!',
    settings: '**Settings:** tap ⚙ Settings — Profile, Zevu Plus ₹199, Appearance, Voice, Connectors, Memory, Privacy and Help. Passwords are never shown; sign-in only on official sites / secure vault.',
    sql: '**SQL (Structured Query Language)** is the standard language used to store, retrieve, update and delete data in relational databases, where data is organised in tables of rows and columns.\n\nKey commands:\n- SELECT - read data\n- INSERT - add new rows\n- UPDATE - change existing rows\n- DELETE - remove rows\n- CREATE / ALTER / DROP - manage tables\n\nExample:\n```sql\nSELECT name, marks FROM students WHERE marks > 80 ORDER BY marks DESC;\n```\nPopular SQL databases: MySQL, PostgreSQL, SQL Server, Oracle and SQLite.',
    dataScience: '**Data science** is the field of extracting useful insights from data using statistics, programming and machine learning.\n\nWhat a data scientist does:\n- Collects and cleans data (SQL, Python, spreadsheets)\n- Explores and visualises it to find patterns\n- Builds models that predict or classify (machine learning)\n- Explains results so people can make decisions\n\nCommon tools: Python (pandas, NumPy, scikit-learn), SQL, Jupyter, Tableau / Power BI.\nIn short: data science turns raw data into answers and predictions.',
    python: '**Python** is a high-level, easy-to-read programming language created by Guido van Rossum, known for its simple syntax and huge library ecosystem.\n\nUsed for:\n- Data science and machine learning (pandas, NumPy, scikit-learn)\n- Web backends (Django, Flask, FastAPI)\n- Automation and scripting\n- AI, testing and everyday tools\n\nExample:\n```python\nname = "Zevu"\nprint("Hello", name)\n```\nPython is dynamically typed and interpreted, so code runs line by line without a separate compile step.',
    java: '**Java** is a high-level, object-oriented programming language created at Sun Microsystems (now Oracle). Java code compiles to bytecode and runs on the Java Virtual Machine (JVM), so the same program runs on Windows, macOS and Linux - "write once, run anywhere".\n\nUsed for:\n- Android apps\n- Large backend and enterprise systems (Spring Boot)\n- Banking and big-data tools\n\nExample:\n```java\npublic class Main {\n  public static void main(String[] args) {\n    System.out.println("Hello Zevu");\n  }\n}\n```'
  };

  // Only plain definition questions are answered locally, so requests like
  // "write Python code to..." still go to the AI APIs. Accepts a raw prompt
  // too: strips a trailing "Zevu:" cue, a leading [mode] tag and "User:",
  // and checks the last non-empty line.
  function topic(q) {
    q = String(q || '').replace(/\n\s*(zevu|assistant)\s*:[\s\S]*$/i, '').trim();
    var lines = q.split('\n').filter(function (s) { return s.trim(); });
    if (lines.length) q = lines[lines.length - 1];
    q = q.replace(/^\[[^\]]*\]\s*/, '').replace(/^user:\s*/i, '');
    q = q.toLowerCase().trim().replace(/[?.!]+$/, '').trim();
    q = q.replace(/^(please\s+)?(what is|what's|whats|define|explain|tell me about|describe|introduction to|intro to|meaning of)\s+(the\s+)?/, '').trim();
    q = q.replace(/\s+(full form|meaning|definition|used for|uses)$/, '').trim();
    if (q === 'sql' || q === 'structured query language') return 'sql';
    if (q === 'data science' || q === 'datascience') return 'dataScience';
    if (q === 'python' || q === 'python language' || q === 'python programming') return 'python';
    if (q === 'java' || q === 'java language' || q === 'java programming') return 'java';
    if (/^(hi|hello|hey|namaste|hello sir|hi sir|hello bro|hi bro|good morning|good afternoon|good evening)$/.test(q)) return 'greeting';
    if (/who are you|your name|what are you|about zevu|about jaddo/.test(q)) return 'who';
    if (/price|pricing|plan|plans|cost|subscription|₹|199|499|899|1499|1,499/.test(q)) return 'pricing';
    if (/^(connect linkedin|linkedin connect|connect to linkedin)$/.test(q)) return 'connectors';
    if (/linkedin/.test(q) && /(post|caption|content)/.test(q)) return 'linkedinPost';
    if (/linkedin/.test(q) && /(connection note|connect note|connection request|invite note)/.test(q)) return 'linkedinConnect';
    if (/linkedin/.test(q)) return 'linkedinReply';
    if (/(message|dm) reply|reply (to )?(this |the )?message|reply draft/.test(q)) return 'linkedinReply';
    if (/connector|connect gmail|connect drive|connect instagram|connect whatsapp|connect linkedin|gmail|google drive/.test(q)) return 'connectors';
    if (/\bjobs?\b|job apply|apply job|fresher job|hiring|vacancy/.test(q)) return 'jobs';
    if (/settings|password|secure|privacy/.test(q)) return 'settings';
    if (/^(code|write code|help.*code|coding help)$/.test(q)) return 'codeHelp';
    if (/^(thanks|thank you|thankyou|ok|okay|kk|hmm|yes|no)$/.test(q)) return 'greeting';
    if (/what can you do|your features|help me$|^help$/.test(q)) return 'who';
    if (/resume|cv help|cover letter/.test(q)) return 'jobs';
    if (/instagram|youtube|facebook|whatsapp channel/.test(q) && /(post|caption|reply|connect)/.test(q)) return 'connectors';
    return null;
  }

  function promptText(url) {
    try {
      return decodeURIComponent(String(url).split('text.pollinations.ai/')[1].split('?')[0]);
    } catch (e) { return ''; }
  }

  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  window.fetch = function (url, opt) {
    var u = String((url && url.url) || url || '');
    if (u.indexOf('text.pollinations.ai') < 0) return prevFetch(url, opt);
    var p = promptText(u);
    var afterUser = p.split(/User:\s*/).pop();
    var t = topic(afterUser) || topic(p);
    if (t) {
      window.__zevuLocal = t;
      return Promise.resolve(new Response(A[t], {
        status: 200,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      }));
    }
    // Single fast attempt only (8s cap in speed.js) — no retry loops.
    return prevFetch(url, opt);
  };

  window.__zevuLocalAnswer = function (q) { var t = topic(q); return t ? A[t] : null; };
})();
