"use client";
import { useCallback, useMemo, useSyncExternalStore } from "react";
import { KEY, parseState, type State } from "./store";

const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => { listeners.add(cb); window.addEventListener("storage", cb); return () => { listeners.delete(cb); window.removeEventListener("storage", cb); }; };
const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };

/** localStorage-backed state (audit log, decisions). Falls back to memory-only if storage is blocked. */
let memory: string | null = null;
export function useStore(): [State, (f: (s: State) => State) => void] {
  const raw = useSyncExternalStore(subscribe, () => memory ?? read(), () => null);
  const state = useMemo(() => parseState(raw), [raw]);
  const update = useCallback((f: (s: State) => State) => {
    const next = JSON.stringify(f(parseState(memory ?? read())));
    try { localStorage.setItem(KEY, next); memory = null; } catch { memory = next; }
    listeners.forEach((l) => l());
  }, []);
  return [state, update];
}
