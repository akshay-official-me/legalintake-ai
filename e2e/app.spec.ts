import { test, expect, type Page } from "@playwright/test";

const KEY = "legalintake:v6";
const signIn = async (page: Page, who = "Marguerite Hale") => {
  await page.goto("/signin/");
  await page.getByRole("button", { name: new RegExp(`Continue as ${who}`) }).click();
  await expect(page).toHaveURL(/\/app\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible(); // the app is ready for keyboard shortcuts
};
const matter = async (page: Page, id: string) => { await page.goto(`/app/matter/?id=${id}`); await expect(page.getByRole("list", { name: "Agent steps" })).toBeVisible(); };
const alert = (page: Page) => page.locator("main [role=alert]");
const memoBox = (page: Page) => page.getByLabel("Memo text (editable)");
const editMemo = (page: Page) => page.getByRole("button", { name: "Edit memo" }).click();
const approve = (page: Page) => page.getByRole("button", { name: "Approve memo" });
const verify = (page: Page) => page.getByLabel(/I verified the dates myself/);

test("landing ranks real sample matters and opens the demo in one click", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("h1")).toContainText("before the clock is");
  await expect(page.getByRole("list", { name: "Sample matters by urgency" }).locator("li").first()).toContainText("Critical");
  await expect(page.getByText("Not legal advice.", { exact: false }).first()).toBeVisible();
  await page.getByRole("link", { name: "Open the live demo" }).click();
  await page.getByRole("button", { name: /Continue as Marguerite/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("list", { name: "Nearest dates" })).toBeVisible();
});

test("signed-out visitors are sent to sign-in", async ({ page }) => {
  await page.goto("/app/queue/");
  await expect(page).toHaveURL(/\/signin\/$/);
});

test("value flow: reasons, attorney gate, history export, persistence", async ({ page }) => {
  await signIn(page);
  await matter(page, "S-01");
  const trace = page.getByRole("list", { name: "Agent steps" });
  for (const t of ["Read the inquiry", "Checked for conflicts", "Dated the urgency", "Drafted the memo"]) await expect(trace).toContainText(t);
  await expect(page.getByText("not an LLM").first()).toBeVisible();
  await expect(page.locator("main mark.evidence").first()).toBeVisible();
  await approve(page).click();
  await expect(alert(page)).toContainText("verified the dates");
  await verify(page).check();
  await approve(page).click();
  await expect(page.getByText("Approved (demo)")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Approved (demo)")).toBeVisible();
  await page.goto("/app/history/");
  const dl = page.waitForEvent("download");
  await page.getByRole("button", { name: /Matter file CSV/ }).click();
  expect((await dl).suggestedFilename()).toBe("legalintake-matter-file.csv");
});

test("hard conflict cannot be approved; review conflict needs a tick and a note", async ({ page }) => {
  await signIn(page);
  await matter(page, "S-02");
  await expect(page.getByRole("list", { name: "Conflict matches" })).toContainText("Orchard & Vale Foods");
  await expect(approve(page)).toBeDisabled();
  await matter(page, "S-03");
  await verify(page).check();
  await approve(page).click();
  await expect(alert(page)).toContainText("reviewed the conflict matches");
  await page.getByLabel(/I reviewed the conflict matches/).check();
  await page.getByLabel("Note").fill("Former matter closed in 2024 with no overlap.");
  await approve(page).click();
  await expect(page.getByText("Approved (demo)")).toBeVisible();
});

test("a paralegal cannot decide or change rules", async ({ page }) => {
  await signIn(page, "Noor");
  await matter(page, "S-01");
  await expect(approve(page)).toBeDisabled();
  await page.goto("/app/rules/");
  await expect(page.getByRole("button", { name: "Add to the draft list" })).toBeDisabled();
});

test("adding an inquiry checks it; queue search and filters work", async ({ page }) => {
  await signIn(page);
  await page.goto("/app/queue/");
  await page.getByRole("button", { name: "Add inquiry" }).click();
  const d = page.getByRole("dialog", { name: "Add an inquiry" });
  await d.getByRole("button", { name: "Run intake checks" }).click();
  await expect(d.getByRole("alert")).toContainText("name");
  await d.getByLabel("Prospect name").fill("Sample Prospect");
  await d.getByLabel("Email").fill("sample@mailbox.example");
  await d.getByLabel("Opposing party").fill("Penhallow Logistics");
  await d.getByLabel("What happened").fill("A freight supplier has not delivered goods we paid for.");
  await d.getByRole("button", { name: "Run intake checks" }).click();
  await expect(page).toHaveURL(/id=C-1/);
  await expect(approve(page)).toBeDisabled();
  await page.goto("/app/queue/");
  await page.getByRole("searchbox", { name: "Search" }).fill("hartmann");
  await expect(page.locator("a[data-matter]")).toHaveCount(1);
});

test("rules: preview, apply, hand-written memo is kept and flagged", async ({ page }) => {
  await signIn(page);
  await matter(page, "S-02");
  await editMemo(page);
  await memoBox(page).fill("Written by hand");
  await page.goto("/app/rules/");
  await page.getByRole("button", { name: "Remove Orchard & Vale Foods" }).click();
  await page.getByRole("button", { name: "Preview changes" }).click();
  await expect(page.getByRole("list", { name: "Matters that would change" })).toContainText("Tomasz Wren");
  await page.getByRole("button", { name: "Apply rules" }).click();
  await matter(page, "S-02");
  await editMemo(page);
  await expect(memoBox(page)).toHaveValue("Written by hand");
  await expect(alert(page)).toContainText("Your text was kept");
  await expect(approve(page)).toBeDisabled();
  await page.getByRole("button", { name: "Keep my text, I have reviewed it" }).click();
  await expect(memoBox(page)).toHaveValue("Written by hand");
  await expect(approve(page)).toBeEnabled();
});

test("loading default rules asks first", async ({ page }) => {
  await signIn(page);
  await page.goto("/app/rules/");
  await page.getByRole("button", { name: "Remove Orchard & Vale Foods" }).click();
  await page.getByRole("button", { name: "Load defaults" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("button", { name: "Remove Orchard & Vale Foods" })).toHaveCount(0);
});

test("undo reverts only that action and is logged", async ({ page }) => {
  await signIn(page);
  await page.goto("/app/queue/");
  const items = page.getByRole("list", { name: "Matters", exact: true }).locator("li");
  const name = (await items.first().getByRole("button", { name: /^Star / }).getAttribute("aria-label"))!;
  await items.first().getByRole("checkbox").check();
  await page.getByRole("group", { name: "Bulk actions" }).getByRole("button", { name: "Archive" }).click();
  await expect(page.getByRole("button", { name, exact: true })).toHaveCount(0);
  const other = items.first().getByRole("button", { name: /^Star / });
  const otherName = (await other.getAttribute("aria-label"))!;
  await other.click();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("button", { name, exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: otherName, exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("link", { name: "Activity", exact: true }).first().click();
  await expect(page.getByRole("cell", { name: "undone" })).toBeVisible();
});

test("palette reset asks before deleting", async ({ page }) => {
  await signIn(page);
  await page.keyboard.press("Control+k");
  await page.getByRole("combobox", { name: /Search pages/ }).fill("reset");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Reset the demo workspace?" })).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page).toHaveURL(/\/app\/$/);
  expect(await page.evaluate((k) => localStorage.getItem(k), KEY)).not.toBeNull();
});

test("damaged saved data does not show an error screen; old data is removed", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await signIn(page);
  await page.evaluate((k) => { const j = JSON.parse(localStorage.getItem(k)!); j.matters["S-01"].run = 4; j.audit = "x"; j.rules = null; localStorage.setItem(k, JSON.stringify(j)); }, KEY);
  await page.goto("/app/queue/");
  await expect(page.locator("a[data-matter]").first()).toBeVisible();
  await page.evaluate((k) => { localStorage.setItem(k, "{broken"); localStorage.setItem("legalintake:v1", "{}"); }, KEY);
  await page.goto("/app/");
  await expect(page).toHaveURL(/\/signin\/$/);
  await signIn(page);
  expect(await page.evaluate(() => localStorage.getItem("legalintake:v1"))).toBeNull();
  expect(errors).toEqual([]);
});

test("a damaged unchecked-names field does not show an error screen", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await signIn(page);
  await page.evaluate((k) => { const j = JSON.parse(localStorage.getItem(k)!); j.matters["S-01"].run.conflicts.unchecked = "???"; localStorage.setItem(k, JSON.stringify(j)); }, KEY);
  await page.goto("/app/matter/?id=S-01");
  await expect(page.getByText("Matter not found")).toBeVisible();
  await expect(page.getByText("Something went wrong")).toHaveCount(0);
  await page.goto("/app/queue/");
  await expect(page.locator("a[data-matter]").first()).toBeVisible();
  expect(errors).toEqual([]);
});

const mockModel = async (page: Page, hold?: Promise<void>) => {
  await page.route("https://api.openai.com/**", async (r) => { await hold; await r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ choices: [{ message: { content: '{"summary":"Mocked model summary."}' } }] }) }); });
};
const ownKey = async (page: Page) => {
  await page.getByText("Summarize the facts with your own model").click();
  await page.getByRole("radio", { name: "Use my own key" }).click();
  await page.getByLabel("API key").fill("sk-test-not-real-123");
};
const replaceDialog = (page: Page) => page.getByRole("dialog", { name: "Replace your edited memo?" });

test("regenerate asks before replacing a hand-written memo, and can be undone", async ({ page }) => {
  await signIn(page);
  await matter(page, "S-01");
  await editMemo(page);
  await memoBox(page).fill("Written by hand");
  await page.getByRole("button", { name: "Regenerate" }).click();
  await replaceDialog(page).getByRole("button", { name: "Keep my memo" }).click();
  await expect(memoBox(page)).toHaveValue("Written by hand");
  await page.getByRole("button", { name: "Regenerate" }).click();
  await replaceDialog(page).getByRole("button", { name: "Replace", exact: true }).click();
  await expect(memoBox(page)).toHaveValue(/MEMORANDUM/);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(memoBox(page)).toHaveValue("Written by hand");
});

test("own-model run asks before replacing a hand-written memo, and can be undone", async ({ page }) => {
  await mockModel(page);
  await signIn(page);
  await matter(page, "S-01");
  await editMemo(page);
  await memoBox(page).fill("Written by hand");
  await ownKey(page);
  await page.getByRole("button", { name: "Run with my model" }).click();
  await replaceDialog(page).getByRole("button", { name: "Keep my memo" }).click();
  await expect(memoBox(page)).toHaveValue("Written by hand");
  await page.getByRole("button", { name: "Run with my model" }).click();
  await replaceDialog(page).getByRole("button", { name: "Replace", exact: true }).click();
  await expect(memoBox(page)).toHaveValue(/Mocked model summary/);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(memoBox(page)).toHaveValue("Written by hand");
});

for (const close of [false, true]) test(`text typed during a model run is not replaced without asking${close ? ", even with the panel closed" : ""}`, async ({ page }) => {
  let release!: () => void;
  await mockModel(page, new Promise<void>((r) => { release = r; }));
  await signIn(page);
  await matter(page, "S-01");
  await ownKey(page);
  await page.getByRole("button", { name: "Run with my model" }).click();
  await expect(page.getByText("Waiting for your model")).toBeVisible();
  await editMemo(page);
  await memoBox(page).fill("Typed while waiting");
  if (close) await page.getByText("Summarize the facts with your own model").click();
  release();
  await expect(replaceDialog(page)).toBeVisible();
  await replaceDialog(page).getByRole("button", { name: "Keep my memo" }).click();
  await expect(memoBox(page)).toHaveValue("Typed while waiting");
});

for (const how of ["sign out", "reset"] as const) test(`own API key is forgotten after ${how}`, async ({ page }) => {
  await signIn(page);
  await page.getByRole("link", { name: "Settings", exact: true }).first().click();
  await page.getByRole("radio", { name: "Use my own key" }).click();
  await page.getByLabel("API key").fill("sk-test-not-real-123");
  if (how === "sign out") {
    await page.getByRole("button", { name: /Account menu/ }).click();
    await page.getByRole("button", { name: "Sign out" }).click();
  } else {
    await page.getByRole("button", { name: "Reset demo data" }).click();
    await page.getByRole("button", { name: "Reset", exact: true }).click();
  }
  // client-side navigation only: a full load would clear memory by itself
  await page.getByRole("button", { name: /Continue as Marguerite/ }).click();
  await page.getByRole("link", { name: "Settings", exact: true }).first().click();
  await expect(page.getByRole("radio", { name: "Use my own key" })).not.toBeChecked();
  await page.getByRole("radio", { name: "Use my own key" }).click();
  await expect(page.getByLabel("API key")).toHaveValue("");
});

test("share link opens a name-free summary", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await signIn(page);
  await matter(page, "S-01");
  await page.getByRole("button", { name: "Share" }).click();
  await expect(page.getByText(/Share link copied/)).toBeVisible();
  const url = await page.evaluate(() => navigator.clipboard.readText());
  await page.goto(url);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Personal injury");
  await expect(page.locator("main")).not.toContainText("Joanna");
});

test("360px: filters collapse, the drawer takes focus, no sideways page scroll", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await signIn(page);
  await page.getByRole("button", { name: "Open navigation" }).click();
  const drawer = page.getByRole("dialog", { name: "Navigation" });
  await expect(drawer.locator("a").first()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await page.goto("/app/queue/");
  await expect(page.locator("a[data-matter]").first()).toBeInViewport();
  await expect(page.getByLabel("Urgency")).toBeHidden();
  await page.getByRole("button", { name: /Filters and sort/ }).click();
  await expect(page.getByLabel("Urgency")).toBeVisible();
  for (const p of ["/", "/app/", "/app/matter/?id=S-03", "/app/rules/", "/app/analytics/", "/app/history/", "/app/team/"]) {
    await page.goto(p);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), p).toBeLessThanOrEqual(0);
  }
});

const addClient = async (page: Page, name: string) => {
  await page.goto("/app/rules/");
  await page.getByLabel("Name to add").fill(name);
  await page.getByLabel("Relationship").selectOption("current");
  await page.getByRole("button", { name: "Add to the draft list" }).click();
  await page.getByRole("button", { name: "Preview changes" }).click();
  await page.getByRole("button", { name: "Apply rules" }).click();
};
for (const [leave, back] of [["Archive", "Restore"], ["Ask for more information", "Reopen decision"]] as const) test(`${back.toLowerCase()} re-checks conflicts against the current list`, async ({ page }) => {
  await signIn(page);
  await matter(page, "S-01");
  await page.getByRole("button", { name: leave, exact: true }).click();
  await addClient(page, "Gannet Freight Services");
  await matter(page, "S-01");
  await page.getByRole("button", { name: back, exact: true }).click();
  await expect(page.getByRole("list", { name: "Conflict matches" })).toContainText("Gannet Freight Services");
  await expect(approve(page)).toBeDisabled();
});

test("a model result waiting for confirmation is dropped if the checks change in another tab", async ({ page, context }) => {
  await mockModel(page);
  await signIn(page);
  await matter(page, "S-01");
  await editMemo(page);
  await memoBox(page).fill("Written by hand");
  await ownKey(page);
  await page.getByRole("button", { name: "Run with my model" }).click();
  let release!: () => void;
  const gate = new Promise<void>((r) => { release = r; });
  await page.unrouteAll();
  await mockModel(page, gate);
  await replaceDialog(page).getByRole("button", { name: "Replace", exact: true }).click();
  await expect(page.getByText("Waiting for your model")).toBeVisible();
  await memoBox(page).fill("Typed while waiting");
  release();
  await expect(replaceDialog(page)).toBeVisible();
  const other = await context.newPage();
  await addClient(other, "Gannet Freight Services");
  await expect(page.getByRole("list", { name: "Conflict matches" })).toContainText("Gannet Freight Services");
  await replaceDialog(page).getByRole("button", { name: "Replace", exact: true }).click();
  await expect(page.getByText("The matter changed while the model was working")).toBeVisible();
  await expect(memoBox(page)).toHaveValue("Typed while waiting");
  await expect(approve(page)).toBeDisabled();
});

test("a sent inquiry is logged even if the provider refuses it", async ({ page }) => {
  await page.route("https://api.openai.com/**", (r) => r.fulfill({ status: 401, contentType: "application/json", body: "{}" }));
  await signIn(page);
  await matter(page, "S-01");
  await ownKey(page);
  await page.getByRole("button", { name: "Run with my model" }).click();
  await expect(alert(page)).toBeVisible();
  await page.goto("/app/activity/");
  await expect(page.getByText("inquiry sent to provider").first()).toBeVisible();
});

test("switching to demo mode stops a model run", async ({ page }) => {
  let release!: () => void;
  await mockModel(page, new Promise<void>((r) => { release = r; }));
  await signIn(page);
  await matter(page, "S-01");
  await editMemo(page);
  const before = await memoBox(page).inputValue();
  await ownKey(page);
  await page.getByRole("button", { name: "Run with my model" }).click();
  await expect(page.getByText("Waiting for your model")).toBeVisible();
  await page.getByRole("radio", { name: /Demo/ }).click();
  release();
  await page.waitForTimeout(500);
  await expect(memoBox(page)).toHaveValue(before);
});

test("approval ticks are cleared after reopen; 360px pages say it is not legal advice", async ({ page }) => {
  await signIn(page);
  await matter(page, "S-01");
  await verify(page).check();
  await approve(page).click();
  await page.getByRole("button", { name: "Reopen decision" }).click();
  await expect(verify(page)).not.toBeChecked();
  await page.setViewportSize({ width: 360, height: 800 });
  await expect(page.locator("main").getByText("fictional firm and sample data · not legal advice")).toBeVisible();
});

test("an archived matter cannot be decided; restoring re-checks it", async ({ page }) => {
  await signIn(page);
  await matter(page, "S-01");
  await page.getByRole("button", { name: "Archive", exact: true }).click();
  await addClient(page, "Gannet Freight Services");
  await matter(page, "S-01");
  await expect(page.getByText("Archived: no decision can be made.")).toBeVisible();
  await expect(approve(page)).toBeDisabled();
  await expect(page.getByRole("button", { name: "Decline" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Ask for more information" })).toBeDisabled();
  await page.getByRole("button", { name: "Restore", exact: true }).click();
  await expect(page.getByRole("list", { name: "Conflict matches" })).toContainText("Gannet Freight Services");
  await expect(approve(page)).toBeDisabled();
});

test("the sooner hearing leads, and a phone can approve from the pinned bar", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/signin/");
  await page.getByRole("button", { name: /Continue as Marguerite/ }).click();
  await expect(page).toHaveURL(/\/app\/$/);
  await page.goto("/app/matter/?id=S-05");
  await expect(page.getByRole("heading", { name: "Next: hearing" })).toBeVisible();
  await expect(page.locator("body")).not.toContainText(/\d{4}-\d{2}-\d{2}/);
  const bar = page.getByRole("region", { name: "Decision bar" });
  await expect(bar).toBeInViewport();
  await bar.getByLabel("Dates checked").check();
  await bar.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(bar).toContainText("approved", { ignoreCase: true });
});
test("lists show readable dates, not raw ISO", async ({ page }) => {
  await signIn(page);
  for (const p of ["activity", "integrations", "history", "queue", "rules", "analytics"]) {
    await page.goto(`/app/${p}/`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await page.locator("main").innerText()).not.toMatch(/\d{4}-\d\d-\d\d/);
  }
});

test("on a laptop screen Approve memo is pinned in view, and approval removes the draft title", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await signIn(page);
  await matter(page, "S-05");
  await expect(approve(page)).toBeInViewport();
  await page.getByRole("region", { name: "Decision bar" }).getByLabel("Dates checked").check();
  await approve(page).click();
  await expect(page.getByText("Approved (demo)")).toBeVisible();
  await expect(page.locator("main")).not.toContainText("DRAFT FOR ATTORNEY REVIEW");
});

test("saved dark mode survives repeated reloads with no script errors", async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.addInitScript(() => localStorage.setItem("theme", "dark"));
  const first = await page.goto("/");
  expect(first?.headers()["content-security-policy"]).toContain("script-src"); // tested under the live policy
  for (let i = 0; i < 40; i++) {
    await page.reload();
    await page.waitForTimeout(100);
    expect(errors).toEqual([]);
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  }
});

test("dark mode stays even when React has to re-render the page", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => localStorage.setItem("theme", "dark"));
  await page.route(/:4421\/$/, async (route) => {
    const res = await route.fetch();
    await route.fulfill({ response: res, body: (await res.text()).replace(">Every inquiry triaged before the clock is.</h1>", ">Every inquiry triaged.</h1>") });
  });
  await page.goto("/");
  await expect.poll(() => errors.length).toBeGreaterThan(0); // the forced mismatch really happened
  await expect(page.locator("h1")).toContainText("before the clock is");
  await page.waitForTimeout(500);
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  expect(errors.filter((e) => !e.includes("#418"))).toEqual([]); // only the mismatch we forced
});
