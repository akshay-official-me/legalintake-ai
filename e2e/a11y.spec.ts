import { test, expect } from "@playwright/test";
import fs from "node:fs";

const axe = fs.readFileSync("node_modules/axe-core/axe.min.js", "utf8");
for (const scheme of ["light", "dark"] as const) for (const width of [1280, 360]) {
  test(`axe: 0 violations, ${scheme} ${width}px, all tabs`, async ({ browser, browserName }) => {
    test.skip(browserName !== "chromium", "axe runs in Chromium only");
    const page = await browser.newPage({ baseURL: "http://localhost:4421", colorScheme: scheme, viewport: { width, height: 900 } });
    await page.addInitScript((s) => localStorage.setItem("theme", s), scheme);
    await page.goto("/");
    await page.getByRole("button", { name: /^S-01 / }).click();
    await expect(page.getByRole("list", { name: "Agent steps" })).toBeVisible();
    for (const tab of [null, "Matter file", "Audit log", "About and limits"]) {
      if (tab) await page.getByRole("tab", { name: new RegExp(tab) }).click();
      await page.waitForTimeout(400); // let the 160ms colour transition finish so axe reads final colours
      await page.addScriptTag({ content: axe });
      const r = await page.evaluate(() => (window as unknown as { axe: { run: (d: Document, o: unknown) => Promise<{ violations: { id: string; nodes: { target: string[] }[] }[] }> } }).axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "best-practice"] }));
      expect(r.violations.map((v) => `${v.id}: ${v.nodes[0].target.join(" ")}`), `${tab ?? "Queue"}`).toEqual([]);
    }
    await page.close();
  });
}
