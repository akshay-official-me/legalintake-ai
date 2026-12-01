// Browser-only LLM client for OpenAI / Anthropic / Gemini. The key never leaves the browser
// except in the request to the chosen provider itself.
export type Provider = "openai" | "anthropic" | "gemini";
export type Msg = { role: "system" | "user" | "assistant"; content: string };
export type LLMConfig = { provider: Provider; apiKey: string; model?: string };

export const DEFAULT_MODELS: Record<Provider, string> = {
  openai: "gpt-4o-mini",
  anthropic: "claude-haiku-4-5",
  gemini: "gemini-2.0-flash",
};

export function buildRequest(cfg: LLMConfig, msgs: Msg[], stream: boolean): { url: string; headers: Record<string, string>; body: unknown } {
  const model = cfg.model || DEFAULT_MODELS[cfg.provider];
  const system = msgs.filter((m) => m.role === "system").map((m) => m.content).join("\n\n");
  const turns = msgs.filter((m) => m.role !== "system");
  if (cfg.provider === "openai") {
    return {
      url: "https://api.openai.com/v1/chat/completions",
      headers: { "content-type": "application/json", authorization: `Bearer ${cfg.apiKey}` },
      body: { model, messages: msgs, stream },
    };
  }
  if (cfg.provider === "anthropic") {
    return {
      url: "https://api.anthropic.com/v1/messages",
      headers: {
        "content-type": "application/json",
        "x-api-key": cfg.apiKey,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true",
      },
      body: { model, max_tokens: 2048, system, messages: turns, stream },
    };
  }
  const method = stream ? "streamGenerateContent?alt=sse" : "generateContent";
  return {
    url: `https://generativelanguage.googleapis.com/v1beta/models/${model}:${method}`,
    headers: { "content-type": "application/json", "x-goog-api-key": cfg.apiKey },
    body: {
      systemInstruction: system ? { parts: [{ text: system }] } : undefined,
      contents: turns.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })),
    },
  };
}

/** Extract text delta from one parsed SSE JSON event (or full response). */
export function extractText(provider: Provider, j: unknown): string {
  const o = j as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  if (provider === "openai") return o?.choices?.[0]?.delta?.content ?? o?.choices?.[0]?.message?.content ?? "";
  if (provider === "anthropic") {
    if (o?.type === "content_block_delta") return o.delta?.text ?? "";
    return Array.isArray(o?.content) ? o.content.map((c: { text?: string }) => c.text ?? "").join("") : "";
  }
  return (o?.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? "").join("");
}

/** Split a streamed SSE buffer into complete `data:` payloads and the unfinished remainder. */
export function parseSSE(buffer: string): { events: string[]; rest: string } {
  const parts = buffer.split(/\r?\n\r?\n/);
  const rest = parts.pop() ?? "";
  const events: string[] = [];
  for (const p of parts) {
    for (const line of p.split(/\r?\n/)) {
      if (line.startsWith("data:")) {
        const d = line.slice(5).trim();
        if (d && d !== "[DONE]") events.push(d);
      }
    }
  }
  return { events, rest };
}

async function ensureOk(res: Response) {
  if (res.ok) return;
  let detail = "";
  try { detail = (await res.text()).slice(0, 300); } catch { /* ignore */ }
  throw new Error(`${res.status} from provider${res.status === 401 || res.status === 403 ? " (check your API key)" : ""}. ${detail}`);
}

export async function* streamChat(cfg: LLMConfig, msgs: Msg[], signal?: AbortSignal): AsyncGenerator<string> {
  const r = buildRequest(cfg, msgs, true);
  const res = await fetch(r.url, { method: "POST", headers: r.headers, body: JSON.stringify(r.body), signal });
  await ensureOk(res);
  const reader = res.body!.getReader();
  const dec = new TextDecoder();
  let buf = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    const { events, rest } = parseSSE(buf);
    buf = rest;
    for (const e of events) {
      try { const t = extractText(cfg.provider, JSON.parse(e)); if (t) yield t; } catch { /* partial */ }
    }
  }
}

export async function completeChat(cfg: LLMConfig, msgs: Msg[], signal?: AbortSignal): Promise<string> {
  const r = buildRequest(cfg, msgs, false);
  const res = await fetch(r.url, { method: "POST", headers: r.headers, body: JSON.stringify(r.body), signal });
  await ensureOk(res);
  return extractText(cfg.provider, await res.json());
}

/** Pull the first JSON object out of a model reply (handles ```json fences and prose). */
export function extractJSON<T = unknown>(text: string): T {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const src = fenced ? fenced[1] : text;
  const start = src.indexOf("{");
  const end = src.lastIndexOf("}");
  if (start < 0 || end < start) throw new Error("No JSON found in model reply");
  return JSON.parse(src.slice(start, end + 1)) as T;
}
