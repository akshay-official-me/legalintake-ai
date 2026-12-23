import type { ReactNode } from "react";
import { ThemeToggle } from "./theme-toggle";
import { GitHubIcon, Mark } from "./icons";

export function SiteShell({ name, tagline, repo, children }: { name: string; tagline: string; repo: string; children: ReactNode }) {
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground">Skip to content</a>
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <div className="flex items-center gap-3">
            <Mark />
            <div>
              <p className="font-display whitespace-nowrap text-base font-semibold leading-tight sm:text-lg">{name}</p>
              <p className="hidden text-xs text-muted-foreground sm:block">{tagline}</p>
            </div>
          </div>
          <nav aria-label="Site" className="flex items-center gap-2">
            <a href={repo} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded-sm px-3 py-2 text-sm gap-2 hover:bg-muted"><GitHubIcon />GitHub</a>
            <ThemeToggle />
          </nav>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>
      <footer className="border-t border-border py-6 text-center text-xs text-muted-foreground">
        Built by <a className="inline-flex min-h-11 items-center underline" href="https://akshay.ceo/" target="_blank" rel="noopener">Akshay Kumar</a> — available for freelance AI &amp; full-stack projects. Open-source (MIT) portfolio demo.
      </footer>
    </>
  );
}
