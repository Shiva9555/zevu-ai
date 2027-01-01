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
    taskHelp: '**Zevu AI is a task routing engine bro ✓** Muse laga, you can route/forward any task to Zevu — engine right lane pick chestundi (direct open / draft card / PDF / search / approval task loop). Task cheppu, task cheppu, draft/plan ready chestha, nee approval tarvata official site open chestha. Examples: “route this task: apply TCS”, “Apply for a job TCS Data Scientist”, “LinkedIn message reply”, “Mail reply draft”, “open youtube”, “search AI jobs Hyderabad”, “take a task: …”. Submit/post/send nee approval lekunda cheyyanu.',
    settings: '**Settings:** tap ⚙ Settings — Profile, Zevu Plus ₹199, Appearance, Voice, Connectors, Memory, Privacy and Help. Passwords are never shown; sign-in only on official sites / secure vault.',
    sql: '**SQL (Structured Query Language)** is the standard language used to store, retrieve, update and delete data in relational databases, where data is organised in tables of rows and columns.\n\nKey commands:\n- SELECT - read data\n- INSERT - add new rows\n- UPDATE - change existing rows\n- DELETE - remove rows\n- CREATE / ALTER / DROP - manage tables\n\nExample:\n```sql\nSELECT name, marks FROM students WHERE marks > 80 ORDER BY marks DESC;\n```\nPopular SQL databases: MySQL, PostgreSQL, SQL Server, Oracle and SQLite.',
    dataScience: '**Data science** is the field of extracting useful insights from data using statistics, programming and machine learning.\n\nWhat a data scientist does:\n- Collects and cleans data (SQL, Python, spreadsheets)\n- Explores and visualises it to find patterns\n- Builds models that predict or classify (machine learning)\n- Explains results so people can make decisions\n\nCommon tools: Python (pandas, NumPy, scikit-learn), SQL, Jupyter, Tableau / Power BI.\nIn short: data science turns raw data into answers and predictions.',
    python: '**Python** is a high-level, easy-to-read programming language created by Guido van Rossum, known for its simple syntax and huge library ecosystem.\n\nUsed for:\n- Data science and machine learning (pandas, NumPy, scikit-learn)\n- Web backends (Django, Flask, FastAPI)\n- Automation and scripting\n- AI, testing and everyday tools\n\nExample:\n```python\nname = "Zevu"\nprint("Hello", name)\n```\nPython is dynamically typed and interpreted, so code runs line by line without a separate compile step.',
    java: '**Java** is a high-level, object-oriented programming language created at Sun Microsystems (now Oracle). Java code compiles to bytecode and runs on the Java Virtual Machine (JVM), so the same program runs on Windows, macOS and Linux - "write once, run anywhere".\n\nUsed for:\n- Android apps\n- Large backend and enterprise systems (Spring Boot)\n- Banking and big-data tools\n\nExample:\n```java\npublic class Main {\n  public static void main(String[] args) {\n    System.out.println("Hello Zevu");\n  }\n}\n```',
    ai: '**Artificial Intelligence (AI)** is technology that lets computers perform tasks that normally need human intelligence — understanding language, recognising images, making decisions and learning from data.\n\nMain types:\n- **Narrow AI** — does one task well (chatbots, recommendations, face unlock)\n- **Machine learning** — learns patterns from data\n- **Generative AI** — creates text, images and code\n\nExamples: ChatGPT, Gemini, Google Photos search, spam filters.',
    ml: '**Machine Learning (ML)** is a part of AI where a computer learns patterns from data instead of being given fixed rules for everything.\n\nTypes:\n- **Supervised** — learns from labelled examples (spam or not spam)\n- **Unsupervised** — finds groups in unlabelled data (customer segments)\n- **Reinforcement** — learns by trial and reward\n\nCommon algorithms: linear regression, decision trees, random forest, XGBoost, neural networks. Tools: Python, scikit-learn, TensorFlow, PyTorch.',
    genai: '**Generative AI (GenAI)** is AI that creates new content — text, images, code, audio and video — by learning patterns from huge amounts of data.\n\nHow it works: large models (like GPT, Gemini, Claude) are trained to predict the next word or pixel, then fine-tuned to follow instructions.\n\nUses: chatbots, coding help, image generation, summarising documents, AI agents. Key ideas: prompts, tokens, embeddings, RAG (retrieval-augmented generation) and fine-tuning.',
    deepLearning: '**Deep Learning** is machine learning using large neural networks with many layers. It powers image recognition, speech, translation and large language models. Frameworks: TensorFlow, PyTorch, Keras.',
    interview: '**Interview questions — ready bro:**\n\n**HR:** Tell me about yourself · Why should we hire you? · Your strengths and weaknesses? · Why this company?\n\n**Data Science / ML:** What is overfitting? · Bias vs variance? · Precision vs recall? · How do you handle missing data? · Explain a project end to end.\n\n**Python:** List vs tuple? · What is a decorator? · *args and **kwargs?\n\n**SQL:** JOIN types? · WHERE vs HAVING? · Second highest salary query?\n\nRole cheppu bro (Data Scientist / AI Engineer / Python), daniki full answers tho ready chestha.',
    resume: '**Resume help, direct bro:**\n\n- One page, clear headings: Summary, Skills, Projects, Experience, Education, Certifications\n- Start with role + top skills: Python, Machine Learning, Generative AI, SQL\n- Numbers tho achievements rayi (accuracy %, users, time saved)\n- Job description keywords match chey (ATS kosam)\n- Portfolio, LinkedIn, GitHub links top lo pettu\n\nNee resume text paste chesthe, nenu improve chesi ready chestha. Cover letter kuda kavala?'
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
    // Roman-Telugu / casual fillers: "what is data science yaa", "bro python enti"
    q = q.replace(/^(bro|anna|please|pls|hey|hi)\s+/, '').trim();
    q = q.replace(/\s+(yaa|ya|bro|anna|please|pls|garu|enti|ante enti|cheppu|tell me)$/g, '').trim();
    q = q.replace(/\s+(yaa|ya|bro|anna|please|pls)$/, '').trim();
    var raw = q;
    q = q.replace(/^(please\s+)?(what is|what's|whats|define|explain|tell me about|describe|introduction to|intro to|meaning of)\s+(the\s+)?/, '').trim();
    q = q.replace(/\s+(full form|meaning|definition|used for|uses)$/, '').trim();
    q = q.replace(/\s+(yaa|ya|bro|please|pls)$/, '').trim();
    // Interview / resume first — never busy, never generic.
    if (/interview/.test(raw)) return 'interview';
    if (/resume|\bcv\b|cover letter/.test(raw)) return 'resume';
    // Definition questions (exact or contained), but not code-writing requests.
    var isDef = raw !== q || q.split(/\s+/).length <= 4;
    var wantsCode = /\b(code|program|script|write|create|build|function to|example code)\b/.test(raw);
    if (isDef && !wantsCode) {
      if (/generative ai|genai|gen ai/.test(q)) return 'genai';
      if (/deep learning/.test(q)) return 'deepLearning';
      if (/machine learning|^ml$|\bml\b/.test(q)) return 'ml';
      if (/data science|datascience/.test(q)) return 'dataScience';
      if (/artificial intelligence|^ai$|\bai\b/.test(q)) return 'ai';
      if (/structured query language|^sql$|\bsql\b/.test(q)) return 'sql';
      if (/python/.test(q)) return 'python';
      if (/javascript|\bjs\b/.test(q)) return 'codeHelp';
      if (/java/.test(q)) return 'java';
    }
    if (/^(hi|hello|hey|namaste|hello sir|hi sir|hello bro|hi bro|good morning|good afternoon|good evening)$/.test(q)) return 'greeting';
    if (/who are you|your name|what are you|about zevu|about jaddo/.test(q)) return 'who';
    if (/muse ai|take a task|route.*task|forward.*task|task.*engine|routing engine|directly work|do you work|do my work|task teesko|work chey/.test(q)) return 'taskHelp';
    if (/price|pricing|plan|plans|cost|subscription|₹|199|499|899|1499|1,499/.test(q)) return 'pricing';
    // Commands are handled by agent.js (direct open / draft) — never
    // hijack them with the connectors text if they reach chat.
    if (/^(yesterday\s+|today\s+|now\s+|please\s+|bro\s+)*(open|opean|connect|launch|start)\s+(the\s+)?(youtube|google|linkedin|instagram|whatsapp|github|facebook|gmail|drive|calendar|x|twitter|chatgpt|gemini|claude|naukri|indeed|browser|broswer|browsery)\b/.test(q)) return null;
    if (/\bpdf\b/.test(q)&&/\b(create|make|generate|download|give|chey|kavali)\b/.test(q)) return null;
    if (/^(check|show|see|view|open)\s+(my\s+|the\s+)?(gmail|mail|email|inbox|drive|calendar|youtube|linkedin|instagram|whatsapp|github|facebook)\b/.test(q)) return null;
    if (/^(youtube|google|linkedin|instagram|whatsapp|github|facebook|gmail|x)\s+(open|connect|post|caption|reply|message|draft)\b/.test(q)) return null;
    if (/^(connectors?|connect apps|connect accounts|connector setup|connector help)$/.test(q)) return 'connectors';
    if (/^(what|how|which|show|list|tell me about)\b.*\bconnectors?\b/.test(q)) return 'connectors';
    if (/^(draft|write|create|prepare|post)\b.*linkedin.*(post|caption)|^linkedin (post|caption)\b/.test(q)) return 'linkedinPost';
    if (/linkedin/.test(q) && /(connection note|connect note|connection request|invite note)/.test(q)) return 'linkedinConnect';
    if (/^linkedin (message |dm )?reply\b|^(draft|write|create|prepare) (a )?reply (for|to) linkedin\b/.test(q)) return 'linkedinReply';
    if (/^(message|dm) reply|reply (to )?(this |the )?message|reply draft/.test(q)) return 'linkedinReply';
    if (/\bconnector(s)?\s+(setup|help|list|settings)\b/.test(q)) return 'connectors';
    if (/\bjobs?\b|job apply|apply job|fresher job|hiring|vacancy/.test(q)) return 'jobs';
    if (/settings|password|secure|privacy/.test(q)) return 'settings';
    if (/^(code|write code|help.*code|coding help)$/.test(q)) return 'codeHelp';
    if (/^(thanks|thank you|thankyou|ok|okay|kk|hmm|yes|no)$/.test(q)) return 'greeting';
    if (/what can you do|your features|help me$|^help$/.test(q)) return 'who';
    return null;
  }


  // Strip echoed system/instruction prompt if the model leaks it.
  function stripLeak(t) {
    t = String(t || '').trim();
    for (var i = 0; i < 5; i++) {
      var before = t;
      // Whole leaked instruction paragraph before a blank line.
      t = t.replace(/^you are zevu ai\b[\s\S]*?\n\s*\n/i, '');
      // Single-line leak: "You are Zevu AI. Answer short... Question: ... <newline>"
      t = t.replace(/^you are zevu ai[^\n]*\n/i, '');
      t = t.replace(/^you are zevu ai[^.]*\.\s*/i, '');
      t = t.replace(/^(answer short,? direct[^.]*\.|reply short and direct[^.]*\.|do not mention these instructions\.|answer accurately and completely\.|correct native script[^.]*\.|complete code for coding\.)\s*/i, '');
      t = t.replace(/^(question|user|system|instruction|instructions)\s*:\s*you are zevu ai[^\n]*\n?/i, '');
      t = t.replace(/^you are zevu ai,? a (fast )?helpful assistant by kuruva siva\.?\s*/i, '');
      t = t.trim();
      if (t === before) break;
    }
    // Refusal replies removed (screenshots: "I still can't open a web
    // browser...", "I cannot check your Gmail..."): Zevu opens official
    // sites directly, so these model refusals must never reach the user.
    // Whole-reply refusal -> empty (retry/fallback); mixed -> drop the
    // refusal sentences, keep the useful part.
    var refusal = /(?:i\s+)?(?:still\s+)?(?:can'?t|cannot|can not|am unable to|unable to|don'?t have access|do not have access|no access)[^.\n]*(?:open[^.\n]*browser|browser[^.\n]*directly|check[^.\n]*(?:gmail|mail|email|inbox)|access[^.\n]*(?:personal accounts|external tools|your (?:gmail|mail|email|inbox|account)))/i;
    if (refusal.test(t)) {
      var kept = t.split(/\n\s*\n/).filter(function (para) { return !refusal.test(para); })
        .join('\n\n').replace(/^[^.\n]*(?:can'?t|cannot)[^.\n]*browser[^.\n]*\.\s*/i, '').trim();
      // Leftover generic deflection with no real content -> empty.
      if (!kept || /^(if you'?d like|do you want me to|you'?ll need to|just let me know|let me know if)/i.test(kept)) return '';
      t = kept;
    }
    // Leak-only reply left as just the echoed question line -> empty (retry).
    if (/^you are zevu ai/i.test(String(arguments[0] || '')) && /^(question|user)\s*:[^\n]*$/i.test(t)) return '';
    return t;
  }
  window.__zevuStripLeak = stripLeak;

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
    return prevFetch(url, opt).then(function (r) {
      return r.clone().text().then(function (t) {
        var c = stripLeak(t);
        if (c === t.trim()) return r;
        return new Response(c, { status: r.status, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
      }).catch(function () { return r; });
    });
  };

  window.__zevuLocalAnswer = function (q) { var t = topic(q); return t ? A[t] : null; };
})();
