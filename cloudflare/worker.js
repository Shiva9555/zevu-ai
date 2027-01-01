// Zevu AI multi-model router (Cloudflare Worker)
// Keys live ONLY as Worker secrets: GEMINI_API_KEY, ANTHROPIC_API_KEY, OPENAI_API_KEY
// Never put keys in GitHub Pages JS. See README.md in this folder.
const ALLOWED_ORIGINS = new Set([
  "https://shiva9555.github.io",
  "http://localhost:5173",
  "http://127.0.0.1:5500",
]);

function corsHeaders(origin) {
  const allowOrigin = ALLOWED_ORIGINS.has(origin) ? origin : "https://shiva9555.github.io";
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Vary": "Origin",
  };
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }
    if (request.method !== "POST") {
      return new Response("Method Not Allowed", { status: 405, headers: corsHeaders(origin) });
    }
    let body;
    try { body = await request.json(); }
    catch { return Response.json({ error: "Invalid JSON" }, { status: 400, headers: corsHeaders(origin) }); }

    const modelRoute = body.model || "zevu-spark";
    const messages = Array.isArray(body.messages) ? body.messages : [];
    const systemPrompt = body.system ||
      "You are Zevu AI, friendly personal agent. Answer detailed and clear, simple Telugu-English mix if user uses it. If asked to save a task, include ONE ```zevu-task JSON block at the end: {\"title\":\"...\",\"priority\":\"Low|Medium|High\",\"due\":\"YYYY-MM-DD or empty\"}";

    try {
      let upstream;
      if (modelRoute === "gemini" || modelRoute === "zevu-spark") {
        upstream = env.GEMINI_API_KEY
          ? await streamGemini(messages, systemPrompt, env.GEMINI_API_KEY)
          : await streamOpenAI(messages, systemPrompt, env.OPENAI_API_KEY);
      } else if (modelRoute === "claude") {
        upstream = await streamClaude(messages, systemPrompt, env.ANTHROPIC_API_KEY);
      } else if (modelRoute === "muse-agent") {
        // Muse has no public API key; agent mode runs on Gemini/Claude/OpenAI
        // with approval-gated tools in the Zevu UI.
        upstream = env.GEMINI_API_KEY
          ? await streamGemini(messages, systemPrompt, env.GEMINI_API_KEY)
          : await streamOpenAI(messages, systemPrompt, env.OPENAI_API_KEY);
      } else { // chatgpt
        upstream = await streamOpenAI(messages, systemPrompt, env.OPENAI_API_KEY);
      }
      return new Response(upstream, {
        status: 200,
        headers: { ...corsHeaders(origin), "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform", "Connection": "keep-alive" },
      });
    } catch (err) {
      return Response.json({ error: err?.message || "Upstream provider error" }, { status: 502, headers: corsHeaders(origin) });
    }
  },
};

function toSseStream(pullFn) {
  const encoder = new TextEncoder();
  return new ReadableStream({
    async start(controller) {
      try {
        await pullFn((delta) => {
          if (delta) controller.enqueue(encoder.encode(`data: ${JSON.stringify({ delta })}\n\n`));
        });
        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
        controller.close();
      } catch (e) {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: e.message })}\n\n`));
        controller.close();
      }
    },
  });
}

async function readSse(res, onLine) {
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    const lines = buf.split("\n");
    buf = lines.pop() || "";
    for (const line of lines) {
      if (!line.startsWith("data: ")) continue;
      const payload = line.slice(6).trim();
      if (payload === "[DONE]") return;
      try { onLine(JSON.parse(payload)); } catch {}
    }
  }
}

async function streamOpenAI(messages, systemPrompt, apiKey) {
  if (!apiKey) throw new Error("OPENAI_API_KEY secret not set");
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "Authorization": `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "gpt-4o-mini", stream: true, max_tokens: 4096,
      messages: [{ role: "system", content: systemPrompt }, ...messages],
    }),
  });
  if (!res.ok) throw new Error(`OpenAI ${res.status}`);
  return toSseStream((emit) => readSse(res, (j) => emit(j.choices?.[0]?.delta?.content)));
}

async function streamClaude(messages, systemPrompt, apiKey) {
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY secret not set");
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model: "claude-3-5-haiku-latest", max_tokens: 4096, stream: true, system: systemPrompt,
      messages: messages.map((m) => ({ role: m.role === "assistant" ? "assistant" : "user", content: m.content })),
    }),
  });
  if (!res.ok) throw new Error(`Claude ${res.status}`);
  return toSseStream((emit) => readSse(res, (j) => {
    if (j.type === "content_block_delta" && j.delta?.text) emit(j.delta.text);
  }));
}

async function streamGemini(messages, systemPrompt, apiKey) {
  if (!apiKey) throw new Error("GEMINI_API_KEY secret not set");
  // Key in header, never in URL.
  const res = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:streamGenerateContent?alt=sse",
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: messages.map((m) => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: m.content }],
        })),
        generationConfig: { maxOutputTokens: 4096 },
      }),
    }
  );
  if (!res.ok) throw new Error(`Gemini ${res.status}`);
  return toSseStream((emit) => readSse(res, (j) => {
    const parts = j.candidates?.[0]?.content?.parts || [];
    emit(parts.map((p) => p.text || "").join(""));
  }));
}
