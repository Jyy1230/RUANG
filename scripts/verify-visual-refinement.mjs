import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
const { chromium } = await import(
  process.env.RUANG_PLAYWRIGHT_MODULE ?? "playwright"
);
const base = process.env.RUANG_TEST_BASE_URL ?? "http://localhost:3000",
  dir = process.env.RUANG_TEST_ARTIFACT_DIR;
const plan = {
  version: 2,
  selected: ["wheelchair"],
  measurements: {
    wheelchair: {
      width: 65,
      depth: 105,
      confirmed: true,
      roomWidth: 150,
      roomDepth: 160,
      orientation: "original",
      mode: "basic",
    },
  },
  doorways: {
    wheelchair: {
      doorwayWidth: 60,
      transportWidth: 65,
      confirmed: true,
      configuration: "assembled",
    },
  },
  customEquipment: {},
  optional: {},
  preparation: {},
  checklist: [],
};
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  headless: true,
  args: ["--no-sandbox", "--enable-unsafe-swiftshader"],
});
const results = { widths: [], routes: [], errors: [], posts: [] };
try {
  if (dir) await mkdir(dir, { recursive: true });
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  p.on("pageerror", (e) => results.errors.push(e.message));
  await p.route("**/api/**", (r) => {
    if (r.request().method() === "POST") {
      results.posts.push(r.request().url());
      return r.abort();
    }
    return r.continue();
  });
  for (const path of ["/", "/equipment"]) {
    await p.goto(base + path);
    for (const width of [320, 375, 390, 414, 430, 768, 1280]) {
      await p.setViewportSize({ width, height: 844 });
      await p
        .locator(".equipment-card-image img")
        .first()
        .evaluate((e) => e.decode());
      for (const img of await p.locator(".equipment-card-image img").all()) {
        const metrics = await img.evaluate((e) => {
          const r = e.getBoundingClientRect(),
            c = e.parentElement.getBoundingClientRect();
          return {
            w: r.width,
            h: r.height,
            cw: c.width,
            ch: c.height,
            fit: getComputedStyle(e).objectFit,
            nw: e.naturalWidth,
            nh: e.naturalHeight,
          };
        });
        assert.equal(metrics.fit, "cover");
        assert.ok(Math.abs(metrics.w - metrics.cw) < 1);
        assert.ok(Math.abs(metrics.h - metrics.ch) < 1);
        assert.ok(Math.abs(metrics.w / metrics.h - 1) < 0.01);
        assert.equal(
          metrics.nw,
          metrics.nh,
          "Square source canvas remains entirely visible",
        );
      }
      assert.equal(
        await p.evaluate(
          () => document.documentElement.scrollWidth > innerWidth + 1,
        ),
        false,
      );
      if (path === "/") results.widths.push(width);
      if (dir && [390, 1280].includes(width))
        await p.screenshot({
          path: `${dir}/${path === "/" ? "home" : "catalogue"}-${width}.png`,
          fullPage: true,
        });
    }
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p
    .getByRole("link", { name: "View details: Lynx Lite 20-inch" })
    .click();
  await p.waitForURL("**/equipment/wc-001");
  await p.goto(base + "/equipment/wheelchair");
  await p.getByRole("link", { name: "Plan with this equipment" }).waitFor();
  assert.equal(
    await p.getByText("65 cm", { exact: true }).count(),
    0,
    "No dimensions are fabricated before a saved plan is supplied",
  );
  await p.evaluate(
    (plan) => localStorage.setItem("ruang:plan:v1", JSON.stringify(plan)),
    plan,
  );
  await p.reload();
  await p.getByText("65 cm", { exact: true }).first().waitFor();
  if (dir)
    await p.screenshot({ path: dir + "/detail-390.png", fullPage: true });
  await p
    .getByRole("link", { name: "Import matching model", exact: true })
    .click();
  await p.waitForURL("**/import?equipment=wheelchair");
  await p.getByRole("heading", { name: "Bring it into view" }).waitFor();
  assert.equal(
    await p.locator("model-viewer").count(),
    0,
    "Selected equipment never substitutes the sample",
  );
  const before = await p.evaluate(() => localStorage.getItem("ruang:plan:v1"));
  await p.getByRole("link", { name: "Skip for now", exact: true }).click();
  await p.waitForURL("**/space-fit?equipment=wheelchair");
  assert.equal(
    await p.evaluate(() => localStorage.getItem("ruang:plan:v1")),
    before,
  );
  await p.getByRole("button", { name: "Continue to room size" }).click();
  await p.setViewportSize({ width: 390, height: 500 });
  const keyboardField = p.getByLabel("Available floor width (cm)", {
    exact: true,
  });
  await keyboardField.focus();
  await keyboardField.scrollIntoViewIfNeeded();
  const keyboardRect = await keyboardField.boundingBox();
  assert.ok(keyboardRect.y >= 0 && keyboardRect.y + keyboardRect.height < 430);
  results.keyboardViewport = true;
  await p.setViewportSize({ width: 390, height: 844 });
  await p.getByLabel("Available floor width (cm)", { exact: true }).fill("175");
  await p.getByRole("button", { name: "Continue to access space" }).click();
  await p
    .getByRole("button", { name: "Check fit & save", exact: true })
    .click();
  await p.getByText("Space check saved", { exact: true }).waitFor();
  assert.equal(
    await p.evaluate(
      () =>
        JSON.parse(localStorage.getItem("ruang:plan:v1")).measurements
          .wheelchair.roomWidth,
    ),
    175,
  );
  assert.equal(
    await p.evaluate(
      () =>
        JSON.parse(localStorage.getItem("ruang:plan:v1")).doorways.wheelchair
          .transportWidth,
    ),
    65,
  );
  if (dir) await p.screenshot({ path: dir + "/space-390.png", fullPage: true });
  for (const path of [
    "/doorway?equipment=wheelchair",
    "/compare?equipment=wheelchair",
    "/my-plan",
    "/report",
    "/import?equipment=wheelchair",
    "/preview",
  ]) {
    const response = await p.goto(base + path);
    assert.equal(response.status(), 200);
    await p.locator("h1").first().waitFor();
    for (const width of [320, 390, 430, 1280]) {
      await p.setViewportSize({ width, height: 844 });
      assert.equal(
        await p.evaluate(
          () => document.documentElement.scrollWidth > innerWidth + 1,
        ),
        false,
      );
    }
    results.routes.push(path);
    if (path === "/preview")
      await p.waitForFunction(
        () => document.querySelector("model-viewer")?.loaded,
      );
    if (dir && path.startsWith("/doorway")) {
      await p.setViewportSize({ width: 390, height: 844 });
      await p.screenshot({ path: dir + "/doorway-390.png", fullPage: true });
    }
  }
  if (process.env.RUANG_TEST_GLB) {
    await p.setViewportSize({ width: 390, height: 844 });
    await p.goto(base + "/import?equipment=wheelchair");
    const chooser = p.waitForEvent("filechooser");
    await p
      .getByRole("button", { name: "Choose GLB file", exact: true })
      .click();
    await (await chooser).setFiles(process.env.RUANG_TEST_GLB);
    await p.waitForFunction(
      () => document.querySelector("model-viewer")?.loaded,
      undefined,
      { timeout: 60000 },
    );
    assert.ok(
      (await p.locator("model-viewer").evaluate((e) => e.src)).startsWith(
        "blob:",
      ),
    );
    assert.equal(
      await p
        .getByRole("link", { name: "Continue to space check →", exact: true })
        .count(),
      1,
    );
    const radius = await p
      .locator("model-viewer")
      .evaluate((e) => e.getCameraOrbit().radius);
    await p.getByRole("button", { name: "Zoom in", exact: true }).click();
    await p.waitForFunction(
      (r) => document.querySelector("model-viewer").getCameraOrbit().radius < r,
      radius,
    );
    if (dir)
      await p.screenshot({
        path: dir + "/uploaded-viewer-390.png",
        fullPage: true,
      });
    await p.getByRole("button", { name: "Remove model", exact: true }).click();
    assert.equal(await p.locator("model-viewer").count(), 0);
    results.nativeFileChooser = true;
  }
  assert.deepEqual(results.errors, []);
  assert.deepEqual(results.posts, []);
  results.imageCanvasPreserved = true;
  results.selectionAndSave = true;
  console.log(JSON.stringify(results));
} finally {
  await browser.close();
  if (dir)
    await writeFile(
      dir + "/visual-results.json",
      JSON.stringify(results, null, 2),
    );
}
