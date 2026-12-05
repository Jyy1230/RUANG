/** Focused media/lifecycle checks. No GLB/AI/AR regression calls or external services. */
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
const { chromium } = await import(
  process.env.RUANG_PLAYWRIGHT_MODULE ?? "playwright"
);
const base = process.env.RUANG_TEST_BASE_URL ?? "http://127.0.0.1:3000",
  dir =
    process.env.RUANG_TEST_ARTIFACT_DIR ?? "/tmp/ruang-catalogue-thumbnails";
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

const { readFile } = await import("node:fs/promises");
const { createHash } = await import("node:crypto");
const sharp = (await import("sharp")).default;
const manifest = JSON.parse(
  await readFile("src/features/planning/catalogue-thumbnails.json", "utf8"),
);
const palette = {
  "Hospital Beds": "rgb(175, 207, 199)",
  Wheelchairs: "rgb(214, 183, 186)",
  "Walking Aids": "rgb(220, 199, 167)",
  "Commode Chairs": "rgb(188, 205, 215)",
  "Comfort & Wellness": "rgb(205, 192, 211)",
  "Home & Living": "rgb(187, 203, 173)",
};
for (const [id, item] of Object.entries(manifest)) {
  const image = sharp("public" + item.src);
  const meta = await image.metadata();
  assert.equal(meta.width, 640);
  assert.equal(meta.height, 640);
  assert.equal(meta.hasAlpha, true);
  assert.ok((await readFile("public" + item.src)).length < 100000);
  const { data, info } = await image
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  let visible = 0,
    soft = 0;
  let minX = 640,
    minY = 640,
    maxX = 0,
    maxY = 0;
  for (let y = 0; y < 640; y++)
    for (let x = 0; x < 640; x++) {
      const a = data[(y * 640 + x) * info.channels + 3];
      if (a > 220) {
        visible++;
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      }
      if (a > 0 && a < 220) soft++;
    }
  assert.ok(visible > 2000 && soft > 1000);
  assert.ok(
    minX > 20 && minY > 20 && maxX < 620 && maxY < 620,
    id + " is clipped",
  );
  for (const [x, y] of [
    [0, 0],
    [639, 0],
    [0, 639],
    [639, 639],
  ])
    assert.equal(data[(y * 640 + x) * info.channels + 3], 0);
  const version = item.model.split("/")[3];
  const usdz = item.model.replace(/\.glb$/, ".usdz");
  assert.equal(
    createHash("sha256")
      .update(await readFile("public" + item.model))
      .digest("hex"),
    item.modelSha256,
  );
  assert.equal(
    createHash("sha256")
      .update(await readFile("public" + usdz))
      .digest("hex"),
    item.usdzSha256,
  );
  assert.ok(version);
}
try {
  const c = await context(),
    p = await c.newPage();
  const modelRequests = [];
  p.on("request", (r) => {
    if (/\.(?:glb|usdz)(?:$|\?)/.test(r.url())) modelRequests.push(r.url());
  });
  p.on("pageerror", (e) => report.errors.push(e.message));
  await p.goto(base + "/equipment");
  await p.locator(".catalogue-product-image").first().waitFor();
  const savedBefore = await p.evaluate(() =>
    localStorage.getItem("ruang:plan:v1"),
  );
  assert.equal(await p.locator(".catalogue-product-image").count(), 12);
  for (const size of ["Standard", "Large", "Extra large"]) {
    await p.getByRole("button", { name: /^Text size:/ }).click();
    await p.getByRole("radio", { name: size, exact: true }).check();
    await p.keyboard.press("Escape");
    for (const width of [320, 390, 1280]) {
      await p.setViewportSize({ width, height: 900 });
      for (const [id, item] of Object.entries(manifest)) {
        const card = p
          .locator(".equipment-card")
          .filter({ has: p.locator('a[href="/equipment/' + id + '"]') });
        const image = card.locator(".catalogue-product-image img"),
          frame = card.locator(".catalogue-product-image");
        await image.scrollIntoViewIfNeeded();
        await image.evaluate((e) => e.decode());
        assert.ok(
          decodeURIComponent(await image.getAttribute("src")).includes(
            item.src,
          ),
        );
        assert.equal(
          await image.evaluate((e) => getComputedStyle(e).objectFit),
          "contain",
        );
        assert.equal(
          await frame.evaluate((e) => getComputedStyle(e).backgroundColor),
          palette[item.category],
        );
        const a = await image.boundingBox(),
          b = await frame.boundingBox();
        assert.ok(Math.abs(b.width - b.height) < 1);
        assert.ok(
          Math.abs(a.width - b.width) < 1 && Math.abs(a.height - b.height) < 1,
        );
        assert.equal(
          await card.getByText("Hi3D model render", { exact: true }).count(),
          1,
        );
        assert.equal(await card.locator("svg").count(), 0);
        assert.equal(
          await card
            .getByText("Matching 3D model available", { exact: true })
            .count(),
          0,
        );
        assert.equal(
          await card
            .locator(".equipment-card-body > :last-child")
            .textContent(),
          "Hi3D model render",
        );
        const priceText = await card.locator(".catalogue-price").textContent();
        assert.doesNotMatch(priceText, /purchase|rental|promotional/i);
        const examples = {
          "bed-001": "RM150/month",
          "wf-001": "RM169.80",
          "cc-001": "RM1,500",
          "bed-003": "RM200/month",
          "mc-001": "RM6,500",
        };
        if (examples[id]) assert.equal(priceText, examples[id]);
        assert.equal(
          await card
            .locator(".catalogue-render-label")
            .evaluate((e) => getComputedStyle(e).fontSize),
          "12px",
        );
        const linkBounds = await card
            .locator(".equipment-card-link")
            .boundingBox(),
          cardBounds = await card.boundingBox();
        assert.ok(
          Math.abs(linkBounds.height - (cardBounds.height - 2)) < 3,
          "Entire card must be clickable",
        );

        assert.ok(
          await card.locator(".equipment-card-body").evaluate((e) => {
            const background = getComputedStyle(e).backgroundColor;
            return (
              background === "rgb(255, 255, 255)" ||
              (background === "rgba(0, 0, 0, 0)" &&
                getComputedStyle(e.closest(".equipment-card"))
                  .backgroundColor === "rgb(255, 255, 255)")
            );
          }),
        );
      }
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      const boxes = await p
        .locator(".catalogue-product-card")
        .evaluateAll((nodes) =>
          nodes.map((e) => {
            const r = e.getBoundingClientRect();
            return { top: r.top, height: r.height };
          }),
        );
      for (const a of boxes)
        for (const b of boxes)
          if (Math.abs(a.top - b.top) < 1)
            assert.ok(
              Math.abs(a.height - b.height) < 2,
              "Row card heights differ",
            );
    }
  }
  await p.getByRole("button", { name: /^Text size:/ }).click();
  await p.getByRole("radio", { name: "Standard", exact: true }).check();
  await p.keyboard.press("Escape");
  await p.setViewportSize({ width: 390, height: 844 });
  await p
    .locator(".catalogue-grid")
    .screenshot({ path: dir + "/catalogue-mobile.png" });
  await p.setViewportSize({ width: 1280, height: 900 });
  await p
    .locator(".catalogue-grid")
    .screenshot({ path: dir + "/catalogue-desktop.png" });
  for (const [category] of Object.entries(palette)) {
    await p.getByRole("button", { name: "Filter", exact: true }).click();
    const dialog = p.getByRole("dialog", {
      name: "Filter equipment",
      exact: true,
    });
    await dialog
      .getByRole("checkbox", { name: category, exact: false })
      .check();
    await dialog.getByRole("button", { name: /^Show .*items?$/ }).click();
    assert.equal(
      await p.locator(".catalogue-product-image").count(),
      Object.values(manifest).filter((x) => x.category === category).length,
    );
    await p.getByRole("button", { name: "Clear filter", exact: true }).click();
  }
  assert.deepEqual(modelRequests, []);
  assert.equal(
    await p.evaluate(() => localStorage.getItem("ruang:plan:v1")),
    savedBefore,
  );
  assert.deepEqual(report.errors, []);
  await writeFile(
    dir + "/report.json",
    JSON.stringify(
      {
        products: Object.keys(manifest).length,
        categories: Object.keys(palette),
        modelRequests,
        errors: report.errors,
      },
      null,
      2,
    ),
  );
  await p.goto(base + "/");
  await p.locator(".category-card").first().waitFor();
  assert.equal(
    await p.locator(".category-card .catalogue-product-image").count(),
    0,
  );
  console.log(
    "PASS: 12 alpha thumbnails with clear corners and intact framing; GLB/USDZ hashes unchanged. All six exact category colours, contain/1:1 framing, Hi3D labels, white card bodies, filters and A/A+/A++ layouts verified. No models downloaded by catalogue; saved state and homepage illustrations unchanged.",
  );
} finally {
  await browser.close();
}
