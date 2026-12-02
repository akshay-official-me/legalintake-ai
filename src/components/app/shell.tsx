"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useDb } from "@/lib/use-db";
import { ROLE_LABEL, allowed, me, nowMs, type Member, type State } from "@/lib/db";
import { defaultFilters, filterMatters, span } from "@/lib/queue";
import { cn } from "@/lib/cn";
import { typeLabel } from "@/lib/queue";
import { Icon, Mark } from "@/components/kit/icons";
import { ThemeToggle } from "@/components/kit/theme-toggle";
import { Dialog, Skeleton } from "@/components/kit/ui";
import { ToastProvider, useToast } from "@/components/kit/toast";
import { WorkspaceCtx } from "./workspace";
import { ResetDialog } from "./parts";

const NAV = [
  { href: "/app/", label: "Overview", icon: "home" },
  { href: "/app/queue/", label: "Intake queue", icon: "inbox" },
  { href: "/app/history/", label: "History", icon: "clock" },
  { href: "/app/analytics/", label: "Analytics", icon: "chart" },
  { href: "/app/rules/", label: "Rules", icon: "scale" },
  { href: "/app/activity/", label: "Activity", icon: "shield" },
];
const NAV2 = [
  { href: "/app/team/", label: "Team", icon: "users" },
  { href: "/app/integrations/", label: "Integrations & API", icon: "plug" },
  { href: "/app/billing/", label: "Usage & billing", icon: "card" },
  { href: "/app/settings/", label: "Settings", icon: "gear" },
];
const LABELS: Record<string, string> = { app: "Workspace", matter: "Matter", ...Object.fromEntries([...NAV, ...NAV2].slice(1).map((n) => [n.href.split("/")[2], n.label])) };

export function AppShell({ children }: { children: ReactNode }) {
  return <ToastProvider><Inner>{children}</Inner></ToastProvider>;
}

const typing = (t: EventTarget | null) => /INPUT|TEXTAREA|SELECT/.test((t as HTMLElement | null)?.tagName ?? "");

function Inner({ children }: { children: ReactNode }) {
  const [s, update] = useDb();
  const router = useRouter();
  const path = usePathname();
  const [crumb, setCrumb] = useState<string | null>(null);
  const [navAt, setNavAt] = useState<string | null>(null);
  const [bellAt, setBellAt] = useState<string | null>(null);
  const [palette, setPalette] = useState(false);
  const [help, setHelp] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [tick, setTick] = useState(0);
  // Menus remember the page they were opened on, so any navigation closes them.
  const navOpen = navAt === path, bell = bellAt === path;
  useEffect(() => { const t = setInterval(() => setTick((x) => x + 1), 30_000); return () => clearInterval(t); }, []);
  useEffect(() => { if (s && !s.me) router.replace("/signin/"); }, [s, router]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPalette((p) => !p); }
      else if (e.key === "?" && !typing(e.target)) setHelp(true);
      else if (e.key === "Escape") { setNavAt(null); setBellAt(null); }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);
  const now = useMemo(() => (s ? nowMs(s) : 0), [s, tick]); // eslint-disable-line react-hooks/exhaustive-deps

  const user = s ? me(s) : null;
  if (!s || !user) {
    return (
      <div className="flex min-h-screen" aria-busy="true">
        <p className="sr-only" role="status">Loading workspace</p>
        <div className="hidden w-60 shrink-0 border-r border-border bg-sidebar p-4 lg:block">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="mb-3 h-8" />)}</div>
        <div className="flex-1 space-y-4 p-6"><Skeleton className="h-8 w-1/3" /><Skeleton className="h-28" /><Skeleton className="h-64" /></div>
      </div>
    );
  }
  const unread = s.notices.filter((n) => !n.read).length;
  const openCount = filterMatters(s, defaultFilters()).length;
  const segs = path.split("/").filter(Boolean);
  const crumbs = segs.map((seg, i) => ({ label: LABELS[seg] ?? seg, href: seg === "matter" ? "/app/queue/" : "/" + segs.slice(0, i + 1).join("/") + "/" }));
  const active = (h: string) => (h === "/app/" ? path === "/app/" : path.startsWith(h) || (h === "/app/queue/" && path.startsWith("/app/matter")));

  const navLink = (n: (typeof NAV)[number]) => (
    <Link key={n.href} href={n.href} aria-current={active(n.href) ? "page" : undefined} onClick={() => setNavAt(null)}
      className={cn("flex min-h-11 items-center gap-3 rounded-sm px-3 text-sm", active(n.href) ? "bg-card font-semibold shadow-[inset_3px_0_0_var(--primary)]" : "hover:bg-muted")}>
      <Icon name={n.icon} /><span className="flex-1">{n.label}</span>
      {n.href === "/app/queue/" && openCount > 0 && <span className="num rounded-sm bg-primary px-1.5 py-0.5 text-xs text-primary-foreground">{openCount}<span className="sr-only"> open</span></span>}
    </Link>
  );
  const sidebar = (
    <nav aria-label="Main" className="flex h-full flex-col gap-0.5 overflow-y-auto p-3">
      <Link href="/app/" className="mb-3 flex min-h-11 items-center gap-2.5 px-2"><Mark /><span className="font-display text-2xl">LegalIntake</span></Link>
      {NAV.map(navLink)}
      <p className="num mt-4 px-3 pb-1 text-[11px] uppercase tracking-widest text-muted-foreground">Workspace</p>
      {NAV2.map(navLink)}
      <div className="mt-auto rounded-sm border border-border bg-card p-3 text-xs text-muted-foreground">
        <p className="break-words font-medium text-foreground">{s.settings.desk}</p>
        <p>Sample data · fictional firm · not legal advice</p>
        <p className="mt-1"><button className="min-h-9 underline underline-offset-4" onClick={() => setHelp(true)}>Keyboard shortcuts</button></p>
      </div>
    </nav>
  );

  return (
    <WorkspaceCtx.Provider value={{ s, update, now, setCrumb }}>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[70] focus:rounded-sm focus:bg-card focus:px-4 focus:py-2">Skip to content</a>
      <div className="flex min-h-screen">
        <aside className="sticky top-0 hidden h-screen w-60 shrink-0 border-r border-border bg-sidebar lg:block">{sidebar}</aside>
        <NavDrawer open={navOpen} onClose={() => setNavAt(null)}>{sidebar}</NavDrawer>
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex min-h-14 items-center gap-2 border-b border-border bg-background px-3 sm:px-5">
            <button className="flex min-h-11 min-w-11 items-center justify-center rounded-sm border border-border bg-card lg:hidden" aria-label="Open navigation" onClick={() => setNavAt(path)}><Icon name="menu" /></button>
            <nav aria-label="Breadcrumb" className="hidden min-w-0 flex-1 text-sm sm:block">
              <ol className="flex items-center gap-1.5 text-muted-foreground">
                {crumbs.map((c, i) => (
                  <li key={c.href + i} className="flex min-w-0 items-center gap-1.5">
                    {i > 0 && <Icon name="chevron" size={12} />}
                    {i === crumbs.length - 1 && !crumb ? <span aria-current="page" className="truncate font-medium text-foreground">{c.label}</span> : <Link href={c.href} className="truncate hover:text-foreground hover:underline">{i === crumbs.length - 1 ? "Intake queue" : c.label}</Link>}
                  </li>
                ))}
                {crumb && <li className="flex min-w-0 items-center gap-1.5"><Icon name="chevron" size={12} /><span aria-current="page" className="truncate font-medium text-foreground">{crumb}</span></li>}
              </ol>
            </nav>
            <div className="flex-1 sm:hidden" />
            <button onClick={() => setPalette(true)} className="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-sm border border-border bg-card px-3 text-sm text-muted-foreground hover:bg-muted" aria-label="Open command palette">
              <Icon name="search" size={16} /><span className="hidden md:inline">Search or jump to</span><kbd className="num hidden rounded border border-border px-1.5 text-xs md:inline">⌘K</kbd>
            </button>
            <div className="relative">
              <button onClick={() => setBellAt(bell ? null : path)} className="relative flex min-h-11 min-w-11 items-center justify-center rounded-sm border border-border bg-card hover:bg-muted" aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`} aria-expanded={bell}>
                <Icon name="bell" />{unread > 0 && <span className="num absolute -right-1 -top-1 min-w-5 rounded-sm bg-primary px-1 text-center text-[11px] text-primary-foreground">{unread}</span>}
              </button>
              {bell && <NoticePanel s={s} update={update} now={now} close={() => setBellAt(null)} />}
            </div>
            <ThemeToggle />
            <UserMenu user={user} update={update} />
          </header>
          <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-3 py-6 sm:px-6" tabIndex={-1}>{children}<p className="no-print mt-8 border-t border-border pt-3 text-xs text-muted-foreground lg:hidden">Demo · fictional firm and sample data · not legal advice</p></main>
        </div>
      </div>
      <Palette open={palette} onClose={() => setPalette(false)} s={s} onReset={() => setResetting(true)} />
      <ResetDialog open={resetting} onClose={() => setResetting(false)} />
      <Dialog open={help} onClose={() => setHelp(false)} title="Keyboard shortcuts">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          {[["⌘K / Ctrl K", "Command palette: jump anywhere, find a matter"], ["?", "This list"], ["j / k", "Next / previous matter in the queue"], ["Enter", "Open the focused matter"], ["/", "Focus the queue search"], ["Esc", "Close dialogs and menus"]].map(([k, v]) => (
            <div key={k} className="contents"><dt><kbd className="num rounded border border-border bg-muted px-1.5 py-0.5 text-xs">{k}</kbd></dt><dd className="text-muted-foreground">{v}</dd></div>
          ))}
        </dl>
      </Dialog>
    </WorkspaceCtx.Provider>
  );
}

/** A native modal dialog: focus moves in, stays in, and returns to the menu button on close. */
function NavDrawer({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) { d.showModal(); d.querySelector("a")?.focus(); }
    if (!open && d.open) d.close();
  }, [open]);
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 1024px)");
    const h = () => { if (wide.matches) ref.current?.close(); };
    wide.addEventListener("change", h);
    return () => wide.removeEventListener("change", h);
  }, []);
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }} aria-label="Navigation"
      className="m-0 h-dvh max-h-none w-72 max-w-[85%] bg-sidebar p-0 text-foreground shadow-xl backdrop:bg-black/50 lg:hidden">
      {open && <div className="slidein flex h-full flex-col">
        <button className="min-h-11 min-w-11 self-end px-3 text-xl" aria-label="Close navigation" onClick={onClose}>×</button>
        <div className="min-h-0 flex-1">{children}</div>
      </div>}
    </dialog>
  );
}

function UserMenu({ user, update }: { user: Member; update: (f: (s: State) => State) => void }) {
  const path = usePathname();
  const [at, setAt] = useState<string | null>(null);
  const open = at === path;
  const router = useRouter();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setAt(null); };
    const k = (e: KeyboardEvent) => e.key === "Escape" && setAt(null);
    document.addEventListener("mousedown", h); document.addEventListener("keydown", k);
    return () => { document.removeEventListener("mousedown", h); document.removeEventListener("keydown", k); };
  }, [open]);
  const initials = user.name.split(" ").map((w) => w[0]).join("").slice(0, 2);
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setAt(open ? null : path)} aria-expanded={open} aria-label={`Account menu for ${user.name}`} className="num flex min-h-11 min-w-11 items-center justify-center rounded-sm bg-primary text-sm text-primary-foreground">{initials}</button>
      {open && (
        <div className="absolute right-0 top-12 z-40 w-64 max-w-[calc(100vw-24px)] rounded-sm border border-border bg-card p-2 shadow-xl">
          <div className="px-3 py-2"><p className="text-sm font-semibold">{user.name}</p><p className="break-words text-xs text-muted-foreground">{user.email}</p><p className="mt-1 text-xs">Role: {ROLE_LABEL[user.role]}</p></div>
          <Link href="/app/settings/" className="flex min-h-11 items-center gap-2 rounded-sm px-3 text-sm hover:bg-muted"><Icon name="gear" size={16} />Settings</Link>
          {/* Clears the session directly: the shell then redirects to sign-in, with no query flag left behind to sign the next user out. */}
          <button className="flex min-h-11 w-full items-center gap-2 rounded-sm px-3 text-sm hover:bg-muted" onClick={() => { update((x) => ({ ...x, me: null })); router.replace("/signin/"); }}><Icon name="logout" size={16} />Sign out</button>
        </div>
      )}
    </div>
  );
}

function NoticePanel({ s, update, now, close }: { s: State; update: (f: (s: State) => State) => void; now: number; close: () => void }) {
  const router = useRouter();
  return (
    <div className="fixed inset-x-3 top-14 z-40 rounded-sm border border-border bg-card shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-80" role="region" aria-label="Notification list">
      <div className="flex items-center justify-between border-b border-border px-4 py-2"><p className="text-sm font-semibold">Notifications</p>
        <button className="min-h-9 text-xs underline" onClick={() => update((x) => ({ ...x, notices: x.notices.map((n) => ({ ...n, read: true })) }))}>Mark all read</button></div>
      <ul className="max-h-80 overflow-y-auto">
        {s.notices.length === 0 && <li className="p-4 text-sm text-muted-foreground">No notifications.</li>}
        {s.notices.map((n) => (
          <li key={n.id} className="border-b border-border last:border-0">
            <button className="block min-h-11 w-full px-4 py-2.5 text-left hover:bg-muted" onClick={() => { update((x) => ({ ...x, notices: x.notices.map((m) => (m.id === n.id ? { ...m, read: true } : m)) })); close(); if (n.href?.startsWith("/app/")) router.push(n.href); }}>
              <span className="flex items-center gap-2 text-sm font-medium">{!n.read && <><span aria-hidden className="h-2 w-2 shrink-0 rounded-sm bg-primary" /><span className="sr-only">Unread:</span></>}{n.title}</span>
              <span className="mt-0.5 block break-words text-xs text-muted-foreground">{n.body} · {span(now - Date.parse(n.at))} ago</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

type Cmd = { id: string; label: string; hint: string; run: () => void };
type PaletteProps = { onClose: () => void; s: State; onReset: () => void };
function Palette({ open, ...p }: PaletteProps & { open: boolean }) {
  return <Dialog open={open} onClose={p.onClose} title="Command palette"><PaletteBody {...p} /></Dialog>;
}
/** Mounted only while the dialog is open, so the query resets each time. */
function PaletteBody({ onClose, s, onReset }: PaletteProps) {
  const router = useRouter();
  const toast = useToast();
  const [q, setQ] = useState("");
  const [i, setI] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => { const t = setTimeout(() => inputRef.current?.focus(), 30); return () => clearTimeout(t); }, []);
  const go = (href: string) => () => router.push(href);
  const cmds: Cmd[] = [
    ...[...NAV, ...NAV2].map((n) => ({ id: n.href, label: `Go to ${n.label}`, hint: "Page", run: go(n.href) })),
    ...(allowed(s, "edit") ? [{ id: "new", label: "Add an enquiry", hint: "Action", run: go("/app/queue/?new=1") }] : []),
    { id: "theme", label: "Toggle light / dark", hint: "Action", run: () => { const d = !document.documentElement.classList.contains("dark"); document.documentElement.classList.toggle("dark", d); try { localStorage.setItem("theme", d ? "dark" : "light"); } catch { /* private mode */ } } },
    { id: "reset", label: "Reset demo data", hint: "Action", run: () => { if (allowed(s, "reset")) onReset(); else toast("Only a partner can reset the workspace.", { tone: "bad" }); } },
    ...s.order.map((id) => s.matters[id]).map((m) => ({ id: m.id, label: `${m.id} · ${m.name} · ${typeLabel(m.matterType)}`, hint: m.run.triage.tier, run: go(`/app/matter/?id=${encodeURIComponent(m.id)}`) })),
  ];
  const t = q.trim().toLowerCase();
  const shown = (t ? cmds.filter((c) => `${c.label} ${c.hint}`.toLowerCase().includes(t)) : cmds).slice(0, 12);
  const run = (c?: Cmd) => { if (!c) return; onClose(); c.run(); };
  return (
    <>
      <input ref={inputRef} value={q} onChange={(e) => { setQ(e.target.value); setI(0); }} role="combobox" aria-expanded="true" aria-controls="pal-list" aria-label="Search pages, matters and actions" aria-activedescendant={shown[i] ? `pal-${i}` : undefined}
        placeholder="Search pages, matters, actions" className="min-h-11 w-full rounded-sm border border-border bg-background px-3 text-sm"
        onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); setI((x) => Math.min(shown.length - 1, x + 1)); } else if (e.key === "ArrowUp") { e.preventDefault(); setI((x) => Math.max(0, x - 1)); } else if (e.key === "Enter") { e.preventDefault(); run(shown[i]); } }} />
      <ul id="pal-list" role="listbox" aria-label="Results" className="mt-2 max-h-72 overflow-y-auto">
        {shown.map((c, n) => (
          <li key={c.id} id={`pal-${n}`} role="option" aria-selected={n === i} onMouseMove={() => setI(n)} onClick={() => run(c)}
            className={cn("flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-sm px-3 text-sm", n === i && "bg-muted")}>
            <span className="min-w-0 truncate">{c.label}</span><span className="num shrink-0 text-xs text-muted-foreground">{c.hint}</span>
          </li>
        ))}
      </ul>
      {shown.length === 0 && <p role="status" className="p-3 text-sm text-muted-foreground">No match. Try a name, a matter type or “settings”.</p>}
    </>
  );
}
