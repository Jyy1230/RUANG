/** Production/local integration smoke; isolates browser storage and blocks every paid API request. */
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { equipment } from "../src/features/planning/catalogue.ts";
const { chromium } = await import(
  process.env.RUANG_PLAYWRIGHT_MODULE ?? "playwright"
);
const base = process.env.RUANG_TEST_BASE_URL ?? "http://127.0.0.1:3000",
  dir = process.env.RUANG_TEST_ARTIFACT_DIR ?? "/tmp/ruang-complete-smoke";
await mkdir(dir, { recursive: true });
const report = {
  models: [],
  checks: [],
  pageErrors: [],
  apiRequests: [],
  physicalDeviceVerified: false,
};
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  headless: true,
  args: [
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--enable-unsafe-swiftshader",
  ],
});
try {
  const c = await browser.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  if (process.env.RUANG_TEST_FETCH_PROXY === "true")
    await c.route(base + "/**", async (route) => {
      const request = route.request();
      if (request.url().includes("/api/")) {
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
      const r = await fetch(request.url(), { headers, redirect: "manual" });
      const out = Object.fromEntries(r.headers);
      delete out["content-encoding"];
      delete out["content-length"];
      await route.fulfill({
        status: r.status,
        headers: out,
        body: Buffer.from(await r.arrayBuffer()),
      });
    });
  await c.route("**/api/**", (r) => {
    report.apiRequests.push(r.request().url());
    return r.abort();
  });
  const p = await c.newPage();
  p.setDefaultTimeout(25000);
  p.on("pageerror", (e) => report.pageErrors.push(e.message));
  const go = async (path) => {
    const r = await p.goto(base + path);
    assert.equal(r.status(), 200);
  };
  const mark = (text) => {
    report.checks.push(text);
    console.log(text);
  };
  const counts = async () =>
    (await p.locator(".overview-stat dd").allTextContents()).map(Number);
  const loadedGlbs = [];
  p.on("request", (r) => {
    if (r.url().endsWith(".glb")) loadedGlbs.push(r.url());
  });
  await go("/equipment");
  await p.locator(".equipment-card").first().waitFor();
  assert.equal(await p.locator(".equipment-card").count(), 12);
  assert.equal(loadedGlbs.length, 0);
  assert.equal(await p.locator('a[href="/equipment/wc-002"]').count(), 0);
  assert.equal(await p.locator('a[href="/equipment/h-001"]').count(), 0);
  await p.getByRole("button", { name: "Filter", exact: true }).click();
  const filter = p.getByRole("dialog", { name: "Filter equipment" });
  await filter.waitFor();
  assert.equal(await filter.getByRole("checkbox").count(), 6);
  await filter.getByRole("checkbox", { name: /Wheelchairs/ }).check();
  await filter.getByRole("checkbox", { name: /Walking Aids/ }).check();
  await filter
    .getByRole("button", { name: "Show 5 items", exact: true })
    .click();
  assert.equal(await p.locator(".equipment-card").count(), 5);
  await p.getByRole("button", { name: "Clear filter", exact: true }).click();
  assert.equal(await p.locator(".equipment-card").count(), 12);
  await p
    .getByRole("button", { name: "Text size: Standard", exact: true })
    .click();
  await p.getByRole("radio", { name: "Extra large", exact: true }).check();
  await p.reload();
  assert.equal(
    await p.locator("html").getAttribute("data-text-size"),
    "xlarge",
  );
  for (const width of [320, 390, 1280]) {
    await p.setViewportSize({ width, height: 900 });
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "Catalogue overflow at " + width,
    );
  }
  await p
    .getByRole("button", { name: "Text size: Extra large", exact: true })
    .click();
  await p.getByRole("radio", { name: "Standard", exact: true }).check();
  await p.locator("main h1").click();
  await p.setViewportSize({ width: 390, height: 844 });
  mark(
    "12 active catalogue models, no catalogue GLB preloads, retired cards hidden, multi-category filter and persistent A++ text-size controls passed.",
  );
  for (const item of equipment) {
    await go("/equipment/" + item.id);
    await p.locator(".equipment-save-star").waitFor();
    await p.locator("model-viewer").waitFor();
    await p.waitForFunction(
      () => document.querySelector("model-viewer")?.loaded === true,
      {},
      { timeout: 90000 },
    );
    const state = await p
      .locator("model-viewer")
      .evaluate((e) => ({
        src: e.src,
        iosSrc: e.iosSrc,
        modes: e.getAttribute("ar-modes"),
        scale: e.getAttribute("ar-scale"),
        dimensions: e.getDimensions(),
        materials: e.model.materials.length,
      }));
    assert.ok(state.src.endsWith(item.id + ".glb"));
    assert.ok(state.iosSrc.endsWith(item.id + ".usdz"));
    assert.match(state.modes, /scene-viewer/);
    assert.match(state.modes, /quick-look/);
    assert.equal(
      state.scale,
      ["wa-002", "pl-001"].includes(item.id) ? "auto" : "fixed",
    );
    assert.ok(state.dimensions.y > 0 && state.materials > 0);
    assert.equal(await p.locator("#model-dimensions").count(), 0);
    for (const [url, mime] of [
      [state.src, "model/gltf-binary"],
      [state.iosSrc, "model/vnd.usdz+zip"],
    ]) {
      const r = await fetch(new URL(url, base), {
        headers: { Range: "bytes=0-31" },
      });
      assert.equal(r.status, 206);
      assert.match(
        r.headers.get("content-type"),
        new RegExp(mime.replace("+", "\\+")),
      );
      assert.equal((await r.arrayBuffer()).byteLength, 32);
    }
    const supplier = p.locator(".equipment-secondary-actions a[target=_blank]");
    assert.equal(
      await supplier.getAttribute("href"),
      new URL(item.research.source).href,
    );
    assert.equal(await supplier.getAttribute("rel"), "noopener noreferrer");
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    report.models.push({ id: item.id, ...state });
    console.log("Loaded", item.id, JSON.stringify(state.dimensions));
  }
  mark(
    "All 12 product viewers loaded the matching models/materials; hosted GLB/USDZ MIME and byte ranges, fixed/approximate AR flags and supplier URLs passed.",
  );
  await go("/equipment/bed-001");
  const save = p.locator(".equipment-save-star");
  await save.click();
  await p.locator(".equipment-save-star[aria-pressed=true]").waitFor();
  await save.click();
  const confirm = p.getByRole("dialog");
  await confirm.waitFor();
  await confirm.getByRole("button", { name: "Cancel", exact: true }).click();
  assert.equal(await save.getAttribute("aria-pressed"), "true");
  await go("/my-plan");
  await p.locator(".calm-equipment-card").waitFor();
  assert.deepEqual(await counts(), [1, 0, 0, 1]);
  await p.locator(".plan-item-primary").click();
  await p
    .getByRole("spinbutton", { name: "Room width (cm)", exact: true })
    .fill("200");
  await p
    .getByRole("spinbutton", { name: "Room length (cm)", exact: true })
    .fill("300");
  await p
    .getByRole("button", { name: "Check if it fits", exact: true })
    .click();
  await p.getByRole("button", { name: "Save to My Plan", exact: true }).click();
  await p
    .getByRole("button", { name: "Saved to My Plan", exact: true })
    .waitFor();
  await go("/my-plan");
  await p.locator(".calm-equipment-card").waitFor();
  assert.deepEqual(await counts(), [1, 1, 0, 0]);
  await p.getByRole("link", { name: "Report", exact: true }).click();
  await p.locator(".report-item").waitFor();
  assert.equal(await p.locator(".individual-ai-summary").count(), 1);
  await go("/space-fit?equipment=pl-001");
  assert.equal(
    await p
      .getByRole("spinbutton", { name: "Equipment width (cm)", exact: true })
      .inputValue(),
    "",
  );
  assert.equal(
    await p
      .getByRole("spinbutton", { name: "Equipment length (cm)", exact: true })
      .inputValue(),
    "",
  );
  await go("/equipment/custom?new=true");
  await p
    .getByRole("textbox", { name: "Equipment name", exact: true })
    .fill("Test home stool");
  await p
    .getByRole("combobox", { name: "Equipment category", exact: true })
    .selectOption("Home & Living");
  await p
    .getByRole("spinbutton", { name: "Equipment width (cm)", exact: true })
    .fill("30");
  await p
    .getByRole("spinbutton", { name: "Equipment length (cm)", exact: true })
    .fill("40");
  await p
    .getByRole("textbox", { name: "Measurement source", exact: true })
    .fill("Test fixture: owner tape");
  await p
    .getByRole("button", {
      name: "Create equipment & add to My Plan",
      exact: true,
    })
    .click();
  await p.waitForURL((u) => u.searchParams.has("equipment"));
  const custom = new URL(p.url()).searchParams.get("equipment");
  await p
    .getByRole("heading", { name: "Test home stool", exact: true })
    .waitFor();
  assert.ok(custom.startsWith("user-"));
  await go("/compare?equipment=" + custom + "&resume=true");
  await p.locator(".option-change:visible").nth(1).click();
  await p
    .getByRole("combobox", { name: "Option B", exact: true })
    .selectOption("pl-001");
  await p.locator(".edit-option-size:visible").nth(1).click();
  await p
    .getByRole("spinbutton", { name: "Option B width (cm)", exact: true })
    .fill("15");
  await p
    .getByRole("spinbutton", { name: "Option B length (cm)", exact: true })
    .fill("20");
  await p.getByRole("button", { name: "Done", exact: true }).click();
  await p
    .getByRole("spinbutton", {
      name: "Comparison room width (cm)",
      exact: true,
    })
    .fill("150");
  await p
    .getByRole("spinbutton", {
      name: "Comparison room length (cm)",
      exact: true,
    })
    .fill("200");
  await p.getByRole("button", { name: "Compare options", exact: true }).click();
  await p.getByRole("region", { name: "Comparison results" }).waitFor();
  assert.equal(await p.locator(".comparison-layout-grid article").count(), 2);
  await go("/my-plan");
  await p.locator(".calm-equipment-card").first().waitFor();
  await p.evaluate(() => {
    const p = JSON.parse(localStorage.getItem("ruang:plan:v1"));
    p.selected.push("wc-002");
    p.measurements["wc-002"] = {
      width: 60,
      depth: 90,
      roomWidth: 150,
      roomDepth: 200,
      source: "Historical owner entry",
    };
    localStorage.setItem("ruang:plan:v1", JSON.stringify(p));
  });
  await p.reload();
  await p
    .getByRole("heading", { name: "Foxwheel Cabin", exact: true })
    .waitFor();
  assert.equal(await p.locator(".calm-equipment-card").count(), 3);
  await p
    .locator(".calm-equipment-card")
    .filter({
      has: p.getByRole("heading", { name: "Foxwheel Cabin", exact: true }),
    })
    .getByRole("link", { name: "Report", exact: true })
    .click();
  await p.locator(".report-item").waitFor();
  await go("/equipment");
  assert.equal(await p.locator('a[href="/equipment/wc-002"]').count(), 0);
  await go("/import");
  await p
    .getByRole("button", { name: "Choose GLB file", exact: true })
    .waitFor();
  assert.equal(await p.locator(".import-step-number").count(), 3);
  assert.equal(
    await p.locator("#glb-file").getAttribute("accept"),
    ".glb,model/gltf-binary",
  );
  mark(
    "Bookmark/confirmation, fit save and overview, per-item reports/AI entry, unknown plant footprint, custom creation/comparison, historical records and independent GLB upload passed.",
  );
  assert.deepEqual(report.apiRequests, []);
  assert.deepEqual(report.pageErrors, []);
  await writeFile(dir + "/report.json", JSON.stringify(report, null, 2));
} finally {
  await browser.close();
}
