import { test, expect, type Page } from "@playwright/test";

test.beforeEach(async ({ page }) => { await page.goto("/"); await page.evaluate(() => localStorage.clear()); await page.reload(); });
const open = (page: Page, id: string) => page.getByRole("button", { name: new RegExp(`^${id} `) }).click();
const alertText = (page: Page) => page.locator("main [role=alert]");

test("value in 30s: top matter is open, gate asks for the attorney, approve, export, audit", async ({ page }) => {
  await expect(page.locator("h1")).toContainText("triaged");
  await expect(page.getByText("Not legal advice").first()).toBeVisible();
  const trace = page.getByRole("list", { name: "Agent steps" });
  for (const t of ["intake_check", "conflict_check", "deadline_triage", "draft_memo"]) await expect(trace).toContainText(t);
  await expect(trace).toContainText("excerpt, not an LLM");
  await expect(page.getByRole("heading", { name: /^Urgency/ })).toContainText("Critical");
  await expect(page.getByText("2026-12-09").first()).toBeVisible();
  await page.getByRole("tab", { name: "Matter file" }).click();
  await expect(page.getByText("Nothing decided yet")).toBeVisible();
  await page.getByRole("tab", { name: "Intake queue" }).click();
  await page.getByRole("button", { name: "Approve and save memo" }).click();
  await expect(alertText(page)).toContainText("attorney");
  await page.getByLabel("Approving attorney").fill("Marguerite Hale");
  await page.getByRole("button", { name: "Approve and save memo" }).click();
  await expect(alertText(page)).toContainText("verified the dates");
  await page.getByLabel(/I verified the dates/).check();
  await page.getByRole("button", { name: "Approve and save memo" }).click();
  await expect(page.getByText("Saved to the matter file by Marguerite Hale")).toBeVisible();
  await page.getByRole("tab", { name: "Matter file" }).click();
  await expect(page.getByRole("cell", { name: "Joanna Reyes" })).toBeVisible();
  const dl = page.waitForEvent("download");
  await page.getByRole("button", { name: /Download CSV/ }).click();
  expect((await dl).suggestedFilename()).toBe("legalintake-matters.csv");
  await page.getByRole("tab", { name: "Audit log" }).click();
  await expect(page.getByRole("cell", { name: "memo approved and saved" })).toBeVisible();
});

test("hard conflict cannot be saved but can be declined", async ({ page }) => {
  await open(page, "S-02");
  await expect(page.getByRole("heading", { name: /^Conflict check/ })).toContainText("Hard");
  await page.getByLabel("Approving attorney").fill("Marguerite Hale");
  await page.getByLabel(/I verified the dates/).check();
  await page.getByRole("button", { name: "Approve and save memo" }).click();
  await expect(alertText(page)).toContainText("Hard conflict");
  await page.getByRole("button", { name: "Decline matter" }).click();
  await expect(page.getByText("Declined by Marguerite Hale")).toBeVisible();
  await page.getByRole("button", { name: "Reopen" }).click();
  await expect(page.getByRole("button", { name: "Approve and save memo" })).toBeVisible();
});

test("review conflict needs a confirmation and a note", async ({ page }) => {
  await open(page, "S-03");
  await expect(page.getByText(/similar spelling/)).toBeVisible();
  await page.getByLabel("Approving attorney").fill("Marguerite Hale");
  await page.getByLabel(/I verified the dates/).check();
  await page.getByRole("button", { name: "Approve and save memo" }).click();
  await expect(alertText(page)).toContainText("reviewed the conflict");
  await page.getByLabel(/I reviewed the conflict matches/).check();
  await page.getByRole("button", { name: "Approve and save memo" }).click();
  await expect(alertText(page)).toContainText("note");
  await page.getByLabel(/^Note/).fill("Former client matter closed in 2024, no overlap.");
  await page.getByRole("button", { name: "Approve and save memo" }).click();
  await expect(page.getByText(/Saved to the matter file/)).toBeVisible();
});

test("an incomplete intake says what is missing and can request information", async ({ page }) => {
  await open(page, "S-06");
  await expect(page.getByText(/Still needed from the prospect/)).toBeVisible();
  await expect(page.getByRole("heading", { name: /^Urgency/ })).toContainText("Incomplete");
  await page.getByLabel("Approving attorney").fill("Marguerite Hale");
  await page.getByRole("button", { name: "Request more information" }).click();
  await expect(page.getByText(/More information requested by Marguerite Hale/)).toBeVisible();
});

test("a listed hearing makes S-05 Critical", async ({ page }) => {
  await open(page, "S-05");
  await expect(page.getByRole("heading", { name: /^Urgency/ })).toContainText("Critical");
  await expect(page.getByRole("listitem").filter({ hasText: /hearing is listed in 9 days/ })).toBeVisible();
});

test("new intake: validation, conflict on typed name, XSS-safe rendering", async ({ page }) => {
  await page.locator("summary", { hasText: "New intake" }).click();
  await page.getByRole("button", { name: "Run intake check" }).click();
  await expect(alertText(page)).toContainText("name");
  await page.getByLabel("Prospect name").fill("<img src=x onerror=alert(1)>");
  await page.getByLabel("Email", { exact: true }).fill("x@mailbox.example");
  await page.getByRole("textbox", { name: /^Opposing party/ }).fill("Penhallow Logistics");
  await page.getByRole("textbox", { name: /^What happened/ }).fill("A dispute about an unpaid invoice <script>alert(1)</script> from last month.");
  await page.getByRole("button", { name: "Run intake check" }).click();
  await expect(page.locator("main img")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: /^Conflict check/ })).toContainText("Hard");
  await expect(page.getByText("<img src=x onerror=alert(1)>").first()).toBeVisible();
});

test("hero matches the real data and the top matter is open on first paint", async ({ page }) => {
  const hero = page.getByRole("list", { name: "Sample matters by urgency" });
  await expect(hero.locator("li").first()).toContainText("S-01");
  await expect(hero.locator("li").first()).toContainText("8");
  await expect(page.getByRole("list", { name: "Agent steps" })).toBeVisible();
});

test("live mode without a key shows an error, key is not stored", async ({ page }) => {
  await page.getByText(/^AI mode:/).click();
  await page.getByRole("radio", { name: "Use my own key" }).click();
  await page.getByRole("button", { name: "Run with my model" }).click();
  await expect(alertText(page)).toContainText("API key");
  await page.getByLabel(/API key/i).fill("sk-test-not-real-123");
  expect(await page.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage))).not.toContain("sk-test");
});

test("360px: one-line logo, no overflow, 44px targets, selecting jumps to the detail", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.reload();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  const logo = page.locator("header p.font-display");
  expect((await logo.boundingBox())!.height).toBeLessThan(30);
  const small = await page.evaluate(() => [...document.querySelectorAll("button, summary, a[href], input:not([type=checkbox]), select")].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.height < 43.5 && !e.closest(".sr-only"); }).map((e) => e.outerHTML.slice(0, 60)));
  expect(small).toEqual([]);
  await page.getByRole("button", { name: /^S-04 / }).click();
  const detail = page.getByRole("heading", { name: /^Urgency/ });
  await expect(detail).toBeVisible();
  await expect.poll(async () => detail.evaluate((e) => e.getBoundingClientRect().top), { timeout: 4000 }).toBeLessThan(800);
  await expect.poll(async () => detail.evaluate((e) => e.getBoundingClientRect().top), { timeout: 4000 }).toBeGreaterThan(-400);
});

test("about tab states the limits", async ({ page }) => {
  await page.getByRole("tab", { name: "About and limits" }).click();
  await expect(page.getByText("not legal advice, not a legal product", { exact: false })).toBeVisible();
});
