"use client";
import { cn } from "@/lib/cn";
import { useEffect, useRef, type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode } from "react";

export function Button({ variant = "primary", size = "md", className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "outline" | "danger"; size?: "sm" | "md" }) {
  return (
    <button
      {...p}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        size === "md" ? "min-h-11 px-4 py-2 text-sm" : "min-h-9 px-3 py-1.5 text-[13px]",
        variant === "primary" && "bg-primary text-primary-foreground hover:opacity-90",
        variant === "outline" && "border border-border bg-card hover:bg-muted",
        variant === "ghost" && "hover:bg-muted",
        variant === "danger" && "border border-bad/40 bg-bad-bg text-bad hover:opacity-90",
        className,
      )}
    />
  );
}
export function Card({ className, ...p }: HTMLAttributes<HTMLDivElement>) {
  return <div {...p} className={cn("rounded-sm border border-border bg-card p-5", className)} />;
}
type Tone = "neutral" | "ok" | "warn" | "bad" | "info" | "accent";
const TONES: Record<Tone, string> = { neutral: "text-muted-foreground", ok: "text-ok", warn: "text-warn", bad: "text-bad", info: "text-info", accent: "text-accent" };
export function Badge({ tone = "neutral", className, ...p }: HTMLAttributes<HTMLSpanElement> & { tone?: Tone }) {
  return <span {...p} className={cn("num inline-flex items-center gap-1 whitespace-nowrap rounded-sm border border-current bg-transparent px-1.5 py-0.5 text-[11px] font-medium uppercase tracking-wider", TONES[tone], className)} />;
}
export const Skeleton = ({ className }: { className?: string }) => <div aria-hidden className={cn("skeleton h-4 w-full", className)} />;

export const inputCls = "min-h-11 w-full rounded-sm border border-border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground";
export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return <label className="block text-sm"><span className="mb-1 block font-medium">{label}</span>{children}{hint && <span className="mt-1 block text-xs text-muted-foreground">{hint}</span>}</label>;
}

export function PageHeader({ title, sub, actions }: { title: string; sub?: string; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0"><h1 className="font-display text-2xl sm:text-3xl">{title}</h1>{sub && <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{sub}</p>}</div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
export function Empty({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="rounded-sm border border-dashed border-border p-8 text-center">
      <p className="font-display text-lg">{title}</p>
      <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">{body}</p>
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}
export function ErrorBox({ children, onRetry }: { children: ReactNode; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-bad/40 bg-bad-bg p-3 text-sm text-bad">
      <span>{children}</span>{onRetry && <Button size="sm" variant="outline" onClick={onRetry}>Try again</Button>}
    </div>
  );
}

/** Modal built on the native <dialog>: focus is trapped and Esc closes it. */
export function Dialog({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }} aria-label={title}
      className={cn("m-auto w-[calc(100%-24px)] rounded-sm border border-border bg-card p-0 text-foreground shadow-xl backdrop:bg-black/50", wide ? "max-w-2xl" : "max-w-md")}>
      {open && <div className="p-5"><div className="mb-3 flex items-start justify-between gap-3"><h2 className="font-display text-xl">{title}</h2>
        <button onClick={onClose} aria-label="Close dialog" className="-m-2 min-h-11 min-w-11 rounded-sm hover:bg-muted">×</button></div>{children}</div>}
    </dialog>
  );
}
