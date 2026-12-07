import type { Metadata } from "next";
import { Libre_Caslon_Text, Source_Sans_3, Red_Hat_Mono } from "next/font/google";
import { AISettingsProvider } from "@/lib/ai-settings";
import { ThemeKeeper, themeInitScript } from "@/components/kit/theme-toggle";
import "./globals.css";

// next/font fetches these free fonts at build time and self-hosts them: no CDN request at runtime.
const sans = Source_Sans_3({ variable: "--font-source", subsets: ["latin"] });
const display = Libre_Caslon_Text({ variable: "--font-caslon", subsets: ["latin"], weight: ["400", "700"] });
const mono = Red_Hat_Mono({ variable: "--font-redhat-mono", subsets: ["latin"], weight: ["400", "500"] });

export const metadata: Metadata = {
  title: "LegalIntake AI: conflict check, deadline triage and attorney approval (demo)",
  description: "Portfolio demo for a fictional law firm: structured intake, conflict check against a sample client list, deadline triage, a memo draft and an attorney approval gate. Not legal advice. Sample data, bring your own key.",
  icons: { icon: "/icon.svg" },
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${display.variable} ${mono.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="flex min-h-full flex-col">
        {/* Keep this in <body>: a hand-written <head> here can make React hydrate <body> from inside <head> on some loads. */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <ThemeKeeper />
        <AISettingsProvider>{children}</AISettingsProvider>
      </body>
    </html>
  );
}
