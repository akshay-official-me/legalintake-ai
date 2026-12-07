import { test, expect, type Page } from "@playwright/test";
import fs from "node:fs";

const axe = fs.readFileSync("node_modules/axe-core/axe.min.js", "utf8");
type Violation = { id: string; nodes: { target: string[] }[] };
const scan = async (page: Page, where: string) => {
  await page.waitForTimeout(400); // let entry animations and colour transitions finish so axe reads final colours
  await page.addScriptTag({ content: axe });
  const r = await page.evaluate(() => (window as unknown as { axe: { run: (d: Document, o: unknown) => Promise<{ violations: Violation[] }> } }).axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "best-practice"] }));
  expect.soft(r.violations.map((v) => `${v.id}: ${v.nodes[0].target.join(" ")}`), where).toEqual([]);
};

for (const scheme of ["light", "dark"] as const) for (const width of [1280, 360]) {
  test(`axe: 0 violations, ${scheme} ${width}px, all routes`, async ({ browser, browserName, baseURL }) => {
    test.skip(browserName !== "chromium", "axe runs in Chromium only");
    test.setTimeout(90_000);
    const page = await browser.newPage({ baseURL, colorScheme: scheme, viewport: { width, height: 900 } });
    await page.addInitScript((s) => localStorage.setItem("theme", s), scheme);
    for (const p of ["/", "/signin/", "/share/?d=junk"]) { await page.goto(p); await expect(page.getByRole("heading").first()).toBeVisible(); await scan(page, p); }
    await page.goto("/signin/");
    await page.getByRole("button", { name: /Continue as Marguerite/ }).click();
    await expect(page).toHaveURL(/\/app\/$/);
    for (const p of ["", "queue/", "matter/?id=S-01", "matter/?id=S-02", "matter/?id=S-03", "history/", "analytics/", "rules/", "activity/", "team/", "integrations/", "billing/", "settings/"]) {
      await page.goto(`/app/${p}`);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await scan(page, p || "overview");
    }
    await page.keyboard.press("Control+k");
    await expect(page.getByRole("combobox", { name: /Search pages/ })).toBeFocused();
    await scan(page, "palette");
    await page.keyboard.press("Escape");
    await page.goto("/app/queue/?new=1");
    await expect(page.getByRole("dialog")).toBeVisible();
    await scan(page, "add inquiry dialog");
    await page.close();
  });
}
