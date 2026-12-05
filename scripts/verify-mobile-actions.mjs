import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
const { chromium } = await import(
  process.env.RUANG_PLAYWRIGHT_MODULE ?? "playwright"
);
const base = process.env.RUANG_TEST_BASE_URL ?? "http://localhost:3000";
const dir = process.env.RUANG_TEST_ARTIFACT_DIR ?? "/tmp/ruang-mobile-actions";
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  headless: true,
  args: [
    "--no-sandbox",
    "--enable-unsafe-swiftshader",
    "--disable-dev-shm-usage",
  ],
});
const report = {
  errors: [],
  apiRequests: [],
  checks: [],
  widths: [320, 375, 390, 414, 1280],
};
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  context.on("page", (page) =>
    page.on("pageerror", (error) => report.errors.push(error.message)),
  );
  if (process.env.RUANG_TEST_FETCH_PROXY === "true")
    await context.route(base + "/**", async (route) => {
      const request = route.request();
      if (request.method() !== "GET" || request.url().includes("/api/")) {
        report.apiRequests.push(request.url());
        return route.abort();
      }
      const headers = { ...request.headers() };
      for (const key of [
        "host",
        "connection",
        "accept-encoding",
        "content-length",
      ])
        delete headers[key];
      const response = await fetch(request.url(), {
        headers,
        redirect: "manual",
      });
      const resultHeaders = Object.fromEntries(response.headers);
      delete resultHeaders["content-encoding"];
      delete resultHeaders["content-length"];
      await route.fulfill({
        status: response.status,
        headers: resultHeaders,
        body: Buffer.from(await response.arrayBuffer()),
      });
    });
  await context.route("**/api/**", (route) => {
    report.apiRequests.push(route.request().url());
    return route.abort();
  });
  const p = await context.newPage();
  p.setDefaultTimeout(20000);
  const goto = async (path) => {
    const response = await p.goto(base + path);
    assert.equal(response.status(), 200);
    await p.locator("main h1").waitFor();
  };
  const mark = (text) => {
    report.checks.push(text);
    console.log(text);
  };
  const group = async (selector) => {
    const values = await p.locator(selector).evaluateAll((elements) =>
      elements.map((el) => {
        const r = el.getBoundingClientRect(),
          s = getComputedStyle(el);
        return {
          width: r.width,
          height: r.height,
          radius: s.borderRadius,
          padding: s.padding,
          bg: s.backgroundColor,
          color: s.color,
        };
      }),
    );
    assert.ok(values.length >= 2, selector);
    for (const value of values) {
      assert.ok(value.height >= 48, selector);
      assert.ok(Math.abs(value.width - values[0].width) < 1, selector);
      assert.ok(
        Math.abs(value.height - values[0].height) < 1,
        selector + JSON.stringify(values),
      );
      assert.equal(value.radius, values[0].radius, selector);
    }
    return values;
  };
  const overflow = async () =>
    assert.equal(
      await p.evaluate(
        () => document.documentElement.scrollWidth > innerWidth + 1,
      ),
      false,
    );
  await goto("/equipment/bed-001");
  for (const width of report.widths) {
    await p.setViewportSize({ width, height: 844 });
    await group(".detail-main-actions > *");
    await group(".detail-secondary-actions > *");
    await overflow();
    if ([320, 390, 1280].includes(width))
      await p.screenshot({
        path: dir + `/detail-${width}.png`,
        fullPage: true,
      });
  }
  let styles = await group(".detail-main-actions > *");
  assert.equal(styles[0].bg, "rgb(32, 93, 96)");
  assert.equal(styles[0].color, "rgb(255, 255, 255)");
  assert.equal(
    await p
      .getByRole("link", { name: "Plan with this equipment", exact: true })
      .getAttribute("href"),
    "/space-fit?equipment=bed-001",
  );
  assert.equal(
    await p
      .getByRole("link", { name: "Compare options", exact: true })
      .getAttribute("href"),
    "/compare?equipment=bed-001",
  );
  assert.equal(
    await p
      .getByRole("link", { name: "Check doorway", exact: true })
      .getAttribute("href"),
    "/doorway?equipment=bed-001",
  );
  await p.getByRole("button", { name: "Add to My Plan", exact: true }).click();
  assert.equal(
    await p
      .getByRole("button", { name: "In My Plan", exact: true })
      .isDisabled(),
    true,
  );
  const supplierPanel = p
    .locator("details")
    .filter({ has: p.getByText("Specifications & source", { exact: true }) });
  await supplierPanel.locator(":scope > summary").click();
  const supplier = supplierPanel.locator("a.supplier-link");
  assert.equal(await supplier.getAttribute("target"), "_blank");
  assert.match(await supplier.getAttribute("rel"), /noopener/);
  assert.match(await supplier.getAttribute("href"), /^https:/);
  assert.equal(await supplier.locator("svg").count(), 1);
  assert.equal((await supplier.innerText()).includes("↗"), false);
  assert.ok((await supplier.boundingBox()).height >= 48);
  await p.screenshot({ path: dir + "/supplier.png", fullPage: true });
  mark(
    "detail actions align at all widths; links unchanged; explicit Add/disabled state and shared supplier action work",
  );
  await goto("/compare?equipment=bed-001");
  await p
    .getByRole("heading", { name: "Room dimensions needed", exact: true })
    .waitFor();
  const compare = p.getByRole("button", {
    name: "Compare options",
    exact: true,
  });
  assert.equal(await compare.isDisabled(), true);
  for (const width of report.widths) {
    await p.setViewportSize({ width, height: 844 });
    const bottom = await group(
      ".comparison-bottom-actions > .action-button, .comparison-bottom-actions > .secondary",
    );
    assert.notEqual(bottom[0].bg, "rgb(32, 93, 96)");
    await group(".comparison-card-actions > *");
    await overflow();
    const copy = await p.locator(".comparison-shared-copy").boundingBox(),
      card = await p.locator(".comparison-shared").boundingBox();
    assert.ok(copy.width > card.width * 0.75);
    assert.ok(copy.x >= card.x);
    assert.equal(
      await p
        .locator(".comparison-choice-image img")
        .first()
        .evaluate((el) => getComputedStyle(el).objectFit),
      "contain",
    );
    if ([320, 390, 1280].includes(width))
      await p.screenshot({
        path: dir + `/comparison-${width}.png`,
        fullPage: true,
      });
  }
  await p.setViewportSize({ width: 390, height: 844 });
  assert.notEqual(
    await p
      .locator('[data-option="0"]')
      .first()
      .evaluate((el) => getComputedStyle(el).backgroundColor),
    await p
      .locator('[data-option="1"]')
      .first()
      .evaluate((el) => getComputedStyle(el).backgroundColor),
  );
  await p
    .getByRole("button", { name: "Change equipment", exact: true })
    .first()
    .click();
  assert.equal(
    await p.getByRole("combobox", { name: "Option 1", exact: true }).count(),
    1,
  );
  await p
    .getByRole("button", { name: "Edit shared criteria", exact: true })
    .click();
  await p.getByLabel("Shared floor width (cm)", { exact: true }).fill("240");
  await p.getByLabel("Shared floor depth (cm)", { exact: true }).fill("320");
  const before = await p.evaluate(
    () => JSON.parse(localStorage.getItem("ruang:plan:v1")).measurements,
  );
  await p
    .getByRole("button", { name: "Save shared criteria", exact: true })
    .click();
  await p
    .getByRole("heading", { name: "Same room · 240 × 320 cm", exact: true })
    .waitFor();
  // Existing migration makes an absent basic-mode default explicit when saving.
  const normalise = (values) =>
    Object.fromEntries(
      Object.entries(values).map(([id, m]) => [id, { mode: "basic", ...m }]),
    );
  assert.deepEqual(
    normalise(
      await p.evaluate(
        () => JSON.parse(localStorage.getItem("ruang:plan:v1")).measurements,
      ),
    ),
    normalise(before),
  );
  assert.equal(await compare.isDisabled(), false);
  await compare.click();
  await p
    .getByRole("heading", { name: "Compare your options", exact: true })
    .waitFor();
  mark(
    "comparison cards, full-width criteria copy, disabled/valid actions, edit/save and actual comparison remain functional",
  );
  await p.evaluate(() => {
    const plan = JSON.parse(localStorage.getItem("ruang:plan:v1"));
    plan.selected.push("wheelchair");
    plan.measurements.wheelchair = {
      width: 65,
      depth: 105,
      confirmed: true,
      source: "Legacy QA measured values",
    };
    localStorage.setItem("ruang:plan:v1", JSON.stringify(plan));
  });
  await goto("/compare?equipment=wheelchair");
  assert.equal(await p.locator('[data-option="0"] a.supplier-link').count(), 0);
  await p
    .getByText("Legacy example planning item", { exact: false })
    .first()
    .waitFor();
  mark("legacy comparison has no invented supplier action");
  await goto("/preview?equipment=wc-001");
  await p.waitForFunction(
    () => document.querySelector("model-viewer")?.loaded,
    null,
    { timeout: 90000 },
  );
  assert.equal(
    await p.locator("model-viewer").getAttribute("ar-scale"),
    "fixed",
  );
  assert.match(
    await p.locator("model-viewer").getAttribute("ios-src"),
    /wc-001.usdz$/,
  );
  for (const width of report.widths) {
    await p.setViewportSize({ width, height: 844 });
    const values = await group(".preview-actions > *");
    assert.equal(values[0].bg, "rgb(32, 93, 96)");
    assert.equal(values[0].color, "rgb(255, 255, 255)");
    assert.equal(values[1].color, "rgb(32, 93, 96)");
    await overflow();
    if (width === 390)
      await p.screenshot({ path: dir + "/preview-390.png", fullPage: true });
  }
  assert.equal(
    await p.locator(".preview-actions a").last().locator("svg").count(),
    1,
  );
  for (const name of [
    "Model details",
    "AR requirements",
    "Supplier research & your physical measurements",
  ]) {
    const summary = p.locator("summary").filter({ hasText: name });
    await summary.click();
    assert.equal(await summary.evaluate((el) => el.parentElement.open), true);
  }
  await p.getByRole("link", { name: "Import your model", exact: true }).click();
  await p
    .getByRole("heading", { name: "Bring it into view", exact: true })
    .waitFor();
  for (const width of report.widths) {
    await p.setViewportSize({ width, height: 844 });
    await overflow();
    assert.equal(await p.locator(".import-process li").count(), 3);
    assert.equal(
      await p.locator(".import-process button,.import-process a").count(),
      0,
    );
    assert.equal(
      await p
        .locator(".import-process li")
        .first()
        .evaluate((el) => getComputedStyle(el).cursor),
      "default",
    );
    if (width === 390)
      await p.screenshot({ path: dir + "/import-390.png", fullPage: true });
  }
  for (const [i, name] of [
    "Generate on Hi3D",
    "Download GLB",
    "Import to RUANG",
  ].entries())
    assert.ok(
      (await p.locator(".import-process li").nth(i).innerText()).includes(name),
    );
  assert.equal(
    await p
      .getByRole("button", { name: "Choose GLB file", exact: true })
      .isEnabled(),
    true,
  );
  await p.locator("#glb-file").setInputFiles({
    name: "invalid.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("Not a GLB"),
  });
  await p.locator("#model-import [role=alert]").waitFor();
  mark(
    "preview action hierarchy, disclosures, matching GLB/fixed AR flags and import instructions/real file validation preserved",
  );
  assert.deepEqual(report.errors, []);
  assert.deepEqual(report.apiRequests, []);
  console.log("PASS " + JSON.stringify(report));
} finally {
  await browser.close();
  await writeFile(dir + "/results.json", JSON.stringify(report, null, 2));
}
