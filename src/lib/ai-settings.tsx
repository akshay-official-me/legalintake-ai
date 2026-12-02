"use client";
import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { DEFAULT_MODELS, type LLMConfig, type Provider } from "./llm";
import { useDb } from "./use-db";

type Mode = "demo" | "byok";
type Ctx = {
  mode: Mode; setMode: (m: Mode) => void;
  provider: Provider; setProvider: (p: Provider) => void;
  apiKey: string; setApiKey: (k: string) => void;
  model: string; setModel: (m: string) => void;
  /** Non-null only when in BYOK mode with a key entered. */
  config: LLMConfig | null;
};
const C = createContext<Ctx | null>(null);

/** Key is held in React state only (memory). It is never written to storage, logs or any server. */
export function AISettingsProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<Mode>("demo");
  const [provider, setProviderRaw] = useState<Provider>("openai");
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState("");
  // The key belongs to one session: sign-out, a switch of person or a reset forgets it, whichever screen caused it.
  const [db] = useDb();
  const session = db ? db.me : undefined;
  const [owner, setOwner] = useState(session);
  if (session !== undefined && session !== owner) {
    setOwner(session);
    if (owner) { setMode("demo"); setProviderRaw("openai"); setApiKey(""); setModel(""); }
  }
  const setProvider = (p: Provider) => { setProviderRaw(p); setModel(""); };
  const value = useMemo<Ctx>(() => ({
    mode, setMode, provider, setProvider, apiKey, setApiKey, model, setModel,
    config: mode === "byok" && apiKey.trim() ? { provider, apiKey: apiKey.trim(), model: model || DEFAULT_MODELS[provider] } : null,
    }), [mode, provider, apiKey, model]);
  return <C.Provider value={value}>{children}</C.Provider>;
}
export function useAISettings() {
  const v = useContext(C);
  if (!v) throw new Error("useAISettings outside provider");
  return v;
}
