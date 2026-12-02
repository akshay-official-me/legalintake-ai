"use client";
import { createContext, useCallback, useContext } from "react";
import { undoChange, type Result } from "@/lib/actions";
import type { State } from "@/lib/db";
import { useToast } from "@/components/kit/toast";

export type Workspace = { s: State; update: (f: (s: State) => State) => void; now: number; setCrumb: (c: string | null) => void };
export const WorkspaceCtx = createContext<Workspace | null>(null);
export function useWorkspace() {
  const v = useContext(WorkspaceCtx);
  if (!v) throw new Error("useWorkspace outside the app shell");
  return v;
}

/** Runs a state action against the latest saved state, shows its error or success, and offers undo when asked. */
export function useAct() {
  const { s, update } = useWorkspace();
  const toast = useToast();
  return useCallback((fn: (s: State) => Result, ok?: string, undoable?: boolean): boolean => {
    const r = fn(s);
    if (r.error) { toast(r.error, { tone: "bad" }); return false; }
    let before = s, after = r.s;
    update((x) => { before = x; after = fn(x).s; return after; });
    const undo = () => {
      let error: string | undefined, skipped = 0;
      update((x) => { const u = undoChange(x, before, after); error = u.error; skipped = u.skipped ?? 0; return u.s; });
      const done = skipped ? `Undone, except newer changes on ${skipped} ${skipped === 1 ? "matter" : "matters"}, which were kept.` : "Undone";
      toast(error ?? done, error ? { tone: "bad" } : undefined);
    };
    if (ok) toast(ok, undoable ? { undo } : undefined);
    return true;
  }, [s, update, toast]);
}
