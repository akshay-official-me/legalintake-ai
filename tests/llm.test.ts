import { describe, it, expect } from "vitest";
import { buildRequest, extractJSON, extractText, parseSSE } from "../src/lib/llm";

describe("llm", () => {
  it("parses SSE across chunk boundaries", () => {
    const a = parseSSE('data: {"a":1}\n\ndata: {"b"');
    expect(a.events).toEqual(['{"a":1}']);
    expect(parseSSE(a.rest + ':2}\n\ndata: [DONE]\n\n').events).toEqual(['{"b":2}']);
  });
  it("extracts text per provider", () => {
    expect(extractText("openai", { choices: [{ delta: { content: "hi" } }] })).toBe("hi");
    expect(extractText("anthropic", { type: "content_block_delta", delta: { text: "yo" } })).toBe("yo");
    expect(extractText("gemini", { candidates: [{ content: { parts: [{ text: "hey" }] } }] })).toBe("hey");
  });
  it("builds provider requests with key only in headers", () => {
    const r = buildRequest({ provider: "anthropic", apiKey: "K" }, [{ role: "system", content: "s" }, { role: "user", content: "u" }], false);
    expect(r.headers["x-api-key"]).toBe("K");
    expect(JSON.stringify(r.body)).not.toContain("K\"");
  });
  it("extracts JSON from fenced replies", () => {
    expect(extractJSON('Sure:\n```json\n{"x":1}\n```')).toEqual({ x: 1 });
    expect(() => extractJSON("none")).toThrow();
  });
});
