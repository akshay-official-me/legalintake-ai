"use client";
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

type T = { id: number; text: string; tone: "ok" | "bad" | "info"; undo?: () => void };
const Ctx = createContext<{ toast: (text: string, o?: { tone?: T["tone"]; undo?: () => void }) => void }>({ toast: () => {} });
export const useToast = () => useContext(Ctx).toast;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [list, setList] = useState<T[]>([]);
  const toast = useCallback((text: string, o: { tone?: T["tone"]; undo?: () => void } = {}) => {
    const id = Date.now() + Math.random();
    setList((l) => [...l.slice(-3), { id, text, tone: o.tone ?? "ok", undo: o.undo }]);
    setTimeout(() => setList((l) => l.filter((x) => x.id !== id)), o.undo ? 7000 : 4000);
  }, []);
  const value = useMemo(() => ({ toast }), [toast]);
  return (
    <Ctx.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-3 bottom-3 z-[60] flex flex-col items-end gap-2 sm:inset-x-auto sm:right-4" role="region" aria-label="Notifications" aria-live="polite">
        {list.map((t) => (
          <div key={t.id} className={cn("slidein pointer-events-auto flex max-w-sm items-center gap-3 rounded-sm border px-4 py-3 text-sm shadow-lg",
            t.tone === "ok" ? "border-ok/40 bg-card" : t.tone === "bad" ? "border-bad/50 bg-bad-bg text-bad" : "border-border bg-card")}>
            <span>{t.text}</span>
            {t.undo && <button className="min-h-9 rounded px-2 font-medium text-accent underline" onClick={() => { t.undo?.(); setList((l) => l.filter((x) => x.id !== t.id)); }}>Undo</button>}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
