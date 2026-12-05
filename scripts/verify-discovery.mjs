/** Focused media/lifecycle checks. No GLB/AI/AR regression calls or external services. */
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
const { chromium } = await import(
  process.env.RUANG_PLAYWRIGHT_MODULE ?? "playwright"
);
const base = process.env.RUANG_TEST_BASE_URL ?? "http://127.0.0.1:3000",
  dir = process.env.RUANG_TEST_ARTIFACT_DIR ?? "/tmp/ruang-discovery-smoke";
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const report = { checks: [], errors: [] };
async function context(options = {}) {
  const c = await browser.newContext({
    viewport: { width: 390, height: 844 },
    ...options,
  });
  if (process.env.RUANG_TEST_FETCH_PROXY === "true")
    await c.route(base + "/**", async (route) => {
      const q = route.request();
      if (q.url().includes("/api/")) return route.abort();
      const headers = { ...q.headers() };
      for (const k of [
        "host",
        "connection",
        "accept-encoding",
        "content-length",
      ])
        delete headers[k];
      const r = await fetch(q.url(), { headers, redirect: "manual" });
      const out = Object.fromEntries(r.headers);
      delete out["content-encoding"];
      delete out["content-length"];
      await route.fulfill({
        status: r.status,
        headers: out,
        body: Buffer.from(await r.arrayBuffer()),
      });
    });
  await c.route("**/api/**", (r) => r.abort());
  return c;
}

const description =
  "My elderly mother is coming home from the hospital soon. She has difficulty getting out of bed and moving around independently. I want to prepare a comfortable space for her but I'm not sure what equipment to look for.";
const fixture = {
  goal: "Explore equipment options for your mother's return home and daily movement.",
  recommendations: [
    {
      equipmentId: "bed-001",
      reason:
        "Manual backrest and knee adjustments are options for the bedroom you described.",
      considerations: [
        "Review the monthly rental terms and your measured bedroom space.",
      ],
    },
    {
      equipmentId: "wf-001",
      reason:
        "This foldable walking frame is an option for the indoor movement you described.",
      considerations: ["Discuss the appropriate support with your care team."],
    },
    {
      equipmentId: "wc-001",
      reason:
        "This manual wheelchair offers seated mobility for the movement needs you described.",
      considerations: [
        "Measure the intended routes and confirm the supplier specifications.",
      ],
    },
  ],
  confirm: [],
  questions: [],
};
try {
  const c = await context(),
    p = await c.newPage();
  p.setDefaultTimeout(15000);
  p.on("pageerror", (e) => report.errors.push(e.message));
  const calls = [];
  let responseMode = "normal",
    release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  await p.route("**/api/ai/discover-equipment", async (route) => {
    const body = route.request().postDataJSON();
    calls.push(body);
    assert.equal(body.discoveryMode, "products");
    assert.equal(body.consent, true);
    for (const key of ["room", "discovery", "plan", "image"])
      assert.equal(body[key], undefined);
    if (calls.length === 1) await gate;
    if (responseMode === "error")
      return route.fulfill({
        status: 503,
        json: {
          error: "AI temporarily unavailable. Continue manually.",
          code: "service",
        },
      });
    return route.fulfill({
      json: {
        data:
          responseMode === "empty"
            ? { ...fixture, recommendations: [] }
            : responseMode === "invalid"
              ? { bad: "response" }
              : fixture,
        source: "live-ai",
        model: "mock-browser",
      },
    });
  });
  await p.goto(base + "/");
  const panel = p.locator(".equipment-discovery:visible");
  const open = async () => {
    if ((await panel.getAttribute("open")) === null)
      await panel.locator(":scope > summary").click();
  };
  await open();
  assert.equal(await panel.locator("textarea").count(), 1);
  assert.equal(await panel.locator("select,fieldset").count(), 0);
  const need = panel.getByRole("textbox", {
    name: "Tell us about your situation",
    exact: true,
  });
  const consent = panel.getByRole("checkbox");
  const submit = () =>
    panel.getByRole("button", { name: "Find equipment", exact: true });
  assert.ok(await submit().isDisabled());
  for (const label of [
    "Preparing for hospital discharge",
    "Helping a loved one move around",
    "Making the bathroom easier to use",
  ]) {
    await panel.getByRole("button", { name: label, exact: true }).click();
    assert.ok((await need.inputValue()).length > 40);
  }
  assert.equal(calls.length, 0);
  await need.fill(description);
  assert.ok(await submit().isDisabled());
  await consent.check();
  await submit().click();
  await panel
    .getByRole("button", { name: "Finding equipment…", exact: true })
    .waitFor();
  assert.ok(
    await panel
      .getByRole("button", { name: "Finding equipment…", exact: true })
      .isDisabled(),
  );
  release();
  await panel
    .getByRole("heading", { name: "Equipment to explore", exact: true })
    .waitFor();
  assert.equal(calls.length, 1);
  assert.equal(calls[0].text, description);
  assert.equal(await panel.locator(".finder-product-card").count(), 3);
  assert.equal(await panel.locator("textarea,select").count(), 0);
  for (const card of await panel.locator(".finder-product-card").all()) {
    assert.ok((await card.locator("li").count()) <= 2);
    for (const text of await card.locator("li").allTextContents())
      assert.ok(text.split(/\s+/).length <= 15);
    await card.locator("img").evaluate((e) => e.decode());
  }
  const firstCard = panel.locator(".finder-product-card").first();
  assert.match(await firstCard.textContent(), /Wellcare Medical/);
  assert.match(await firstCard.textContent(), /RM150\/month/);
  assert.equal(
    await firstCard
      .locator(".finder-product-image")
      .evaluate((e) => getComputedStyle(e).backgroundColor),
    "rgb(175, 207, 199)",
  );
  const result = panel.locator(".finder-results");
  assert.equal(await result.locator("details").count(), 0);
  for (const size of ["Standard", "Large", "Extra large"]) {
    await p.getByRole("button", { name: /^Text size:/ }).click();
    await p.getByRole("radio", { name: size, exact: true }).check();
    await p.keyboard.press("Escape");
    for (const width of [320, 390, 1280]) {
      await p.setViewportSize({ width, height: 900 });
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      for (const button of await panel
        .locator(".finder-action,.discovery-submit")
        .all())
        assert.ok(
          await button.evaluate(
            (e) =>
              e.offsetHeight >= 44 &&
              getComputedStyle(e).borderRadius === "12px" &&
              e.scrollWidth <= e.clientWidth,
          ),
        );
    }
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await panel.screenshot({ path: dir + "/finder-results-mobile-xlarge.png" });
  await p.getByRole("button", { name: /^Text size:/ }).click();
  await p.getByRole("radio", { name: "Standard", exact: true }).check();
  await p.keyboard.press("Escape");
  for (const [id, name] of [
    ["bed-001", "VITARIS 2 Function Manual Bed"],
    ["wf-001", "Nusa Medic MM/1407"],
    ["wc-001", "Lynx Lite 20-inch"],
  ]) {
    const link = panel.getByRole("link", {
      name: "View equipment: " + name,
      exact: true,
    });
    assert.equal(await link.getAttribute("href"), "/equipment/" + id);
    await link.click();
    await p.waitForURL("**/equipment/" + id);
    if (id === "wc-001") {
      await p
        .getByRole("link", { name: "Check if it fits", exact: true })
        .click();
      await p.getByRole("button", { name: "Continue", exact: true }).click();
      await p
        .getByRole("spinbutton", { name: "Room width (cm)", exact: true })
        .fill("200");
      await p
        .getByRole("spinbutton", { name: "Room length (cm)", exact: true })
        .fill("240");
      await p
        .getByRole("button", { name: "Check if it fits", exact: true })
        .click();
      await p.getByRole("heading", { name: "It fits!", exact: true }).waitFor();
    }
    await p.getByRole("link", { name: "Home", exact: true }).click();
    await p.waitForURL(base + "/");
    await open();
    await panel
      .getByRole("heading", { name: "Equipment to explore", exact: true })
      .waitFor();
  }
  assert.equal(calls.length, 1);
  await panel
    .getByRole("button", { name: "Edit description", exact: true })
    .click();
  assert.equal(await need.inputValue(), description);
  assert.ok(!(await consent.isChecked()));
  for (const size of ["Standard", "Large", "Extra large"]) {
    await p.getByRole("button", { name: /^Text size:/ }).click();
    await p.getByRole("radio", { name: size, exact: true }).check();
    await p.keyboard.press("Escape");
    for (const width of [320, 390, 1280]) {
      await p.setViewportSize({ width, height: 900 });
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    }
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await panel.screenshot({ path: dir + "/finder-form-mobile-xlarge.png" });
  responseMode = "empty";
  await need.fill(
    description + " I am still unsure which category to explore.",
  );
  await consent.check();
  await submit().click();
  await panel.getByText(/No suitable catalogue match found/).waitFor();
  assert.equal(await panel.locator(".finder-product-card").count(), 0);
  await panel
    .getByRole("button", { name: "Edit description", exact: true })
    .click();
  await need.fill(description + " Please help me explore options.");
  await consent.check();
  responseMode = "invalid";
  await submit().click();
  await panel.getByRole("alert").waitFor();
  assert.equal(await panel.locator(".finder-product-card").count(), 0);
  assert.ok(
    await panel
      .getByRole("link", { name: "Browse equipment", exact: true })
      .isVisible(),
  );
  responseMode = "error";
  await need.fill(description + " I have not chosen any equipment.");
  await submit().click();
  await panel
    .getByRole("alert")
    .filter({ hasText: "temporarily unavailable" })
    .waitFor();
  assert.equal(calls.length, 4);
  assert.deepEqual(report.errors, []);
  await writeFile(
    dir + "/report.json",
    JSON.stringify(
      {
        checks: [
          "single description, no filters",
          "no automatic example requests",
          "explicit consent and loading",
          "bounded product results",
          "all product detail routes and manual fit check",
          "edit retains description",
          "empty/invalid/service-error fallback",
          "A/A+/A++ without overflow",
        ],
        calls: calls.length,
        errors: report.errors,
      },
      null,
      2,
    ),
  );
  console.log(
    "PASS: Natural description → product suggestions → all product details → product fit check. Consent/loading, retained editing, empty/invalid/error handling and A/A+/A++ mobile/desktop layouts passed; no live AI calls.",
  );
} finally {
  await browser.close();
}
