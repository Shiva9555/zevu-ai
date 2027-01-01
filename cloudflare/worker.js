// Zevu AI multi-model router (Cloudflare Worker)
// Keys live ONLY as Worker secrets: GEMINI_API_KEY, ANTHROPIC_API_KEY, OPENAI_API_KEY,
// GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET (OAuth exchange, never returned to browser)
// Never put keys in GitHub Pages JS. See README.md in this folder.
import {parseAllowedOrigins,buildCorsHeaders,enforceGuardrails} from "./worker-guard.js";

export default {
  async fetch(request, env) {
    const allowedOrigins = parseAllowedOrigins(env);
    const origin = request.headers.get("Origin") || "";
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: buildCorsHeaders(origin, allowedOrigins) });
    }
    if (request.method !== "POST") {
      return new Response("Method Not Allowed", { status: 405, headers: buildCorsHeaders(origin, allowedOrigins) });
    }
    const { blocked, cors } = await enforceGuardrails(request, env, origin, allowedOrigins);
    if (blocked) return blocked;
    let body;
    try { body = await request.json(); }
    catch { return Response.json({ error: "Invalid JSON" }, { status: 400, headers: cors }); }

    const pathname = new URL(request.url).pathname;
    if (pathname === "/oauth/google/exchange") {
      return exchangeGoogleCode(body, env, cors);
    }
    const modelRoute = body.model || "zevu-spark";
    const messages = Array.isArray(body.messages) ? body.messages : [];
    if (messages.length > Number(env.MAX_MESSAGES || 30))
      return Response.json({ error: "Too many messages" }, { status: 413, headers: cors });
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
        headers: { ...cors, "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform", "Connection": "keep-alive" },
      });
    } catch (err) {
      return Response.json({ error: err?.message || "Upstream provider error" }, { status: 502, headers: cors });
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
  // OpenAI-compatible endpoint + Bearer auth: works with new AQ-style keys
  // (native generateContent + x-goog-api-key 404s with those keys).
  const models = ["gemini-3-flash-preview", "gemini-2.5-flash", "gemini-flash-latest", "gemini-2.5-flash-lite", "gemini-3.1-flash-lite"];
  let lastStatus = 0;
  for (const model of models) {
    const res = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${apiKey}` },
        body: JSON.stringify({
          model, stream: true, max_tokens: 4096,
          messages: [{ role: "system", content: systemPrompt }, ...messages],
        }),
      }
    );
    if (res.ok) {
      return toSseStream((emit) => readSse(res, (j) => emit(j.choices?.[0]?.delta?.content)));
    }
    lastStatus = res.status; // try next model on any failure (404/429/5xx/auth differs per model)
  }
  throw new Error(`Gemini ${lastStatus}`);
}

// POST /oauth/google/exchange {code, codeVerifier, redirectUri}
// GOOGLE_CLIENT_SECRET stays server-side; tokens are NEVER returned to browser.
// Optional: bind KV as ZEVU_TOKENS to persist tokens server-side for later use.
async function exchangeGoogleCode(body, env, cors) {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET)
    return Response.json({ connected: false, configured: false, error: "Google OAuth not configured on Worker" }, { status: 503, headers: cors });
  const code = body.code, verifier = body.codeVerifier || body.code_verifier;
  const redirectUri = body.redirectUri || body.redirect_uri || "";
  const allowedRedirects = new Set([
    "https://shiva9555.github.io/zevu-ai/oauth-callback.html",
    "http://localhost:5173/oauth-callback.html",
    "http://127.0.0.1:5500/oauth-callback.html",
  ]);
  if (!code || !verifier) return Response.json({ connected: false, error: "Missing code or codeVerifier" }, { status: 400, headers: cors });
  if (!allowedRedirects.has(redirectUri)) return Response.json({ connected: false, error: "Redirect URI not allowed" }, { status: 400, headers: cors });
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: redirectUri, grant_type: "authorization_code", code_verifier: verifier,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token)
    return Response.json({ connected: false, error: "Google token exchange failed" }, { status: 502, headers: cors });
  if (env.ZEVU_TOKENS) {
    await env.ZEVU_TOKENS.put("google_tokens", JSON.stringify({
      access_token: data.access_token, refresh_token: data.refresh_token || null,
      scope: data.scope || "", expires_at: Date.now() + (data.expires_in || 3600) * 1000,
    }));
  }
  return Response.json({ connected: true, stored: !!env.ZEVU_TOKENS }, { headers: cors });
}
