import test from "node:test";
import assert from "node:assert/strict";
import { discoverySituationOutput } from "../src/features/ai/contracts";
import { finderResults } from "../src/features/ai/finder-results";
import { validateAIOutput } from "../src/features/ai/validation";
import { createAIService } from "../src/lib/ai/service";
import { equipment, priceLabel } from "../src/features/planning/catalogue";
const rec = (equipmentId: string) => ({
  equipmentId,
  reason: "Explore this option for your stated home preparation needs.",
  considerations: ["Confirm measurements and terms with the supplier."],
});
const answer = (ids: string[]) => ({
  goal: "Explore these products for your home preparation needs.",
  recommendations: ids.map(rec),
  confirm: [],
  questions: [],
});
test("product generation requires a summary and up to three IDs with bounded explanations", () => {
  assert.equal(
    discoverySituationOutput.safeParse(answer(["bed-001"])).success,
    true,
  );
  assert.equal(
    discoverySituationOutput.safeParse(
      answer(["bed-001", "bed-003", "wc-001", "wf-001"]),
    ).success,
    false,
  );
  assert.equal(
    discoverySituationOutput.safeParse({ ...answer([]), categories: [] })
      .success,
    false,
  );
  assert.equal(
    discoverySituationOutput.safeParse({
      recommendations: [],
      confirm: [],
      questions: [],
    }).success,
    false,
  );
});
for (const scenario of [
  {
    text: "Rent a hospital bed for my bedroom, under RM250 per month.",
    ids: ["bed-001", "bed-003"],
  },
  {
    text: "A stationary commode for my bathroom under RM300, purchase only.",
    ids: ["cc-002"],
  },
  {
    text: "Explore walking support and seated mobility for moving between rooms.",
    ids: ["wf-001", "wc-001"],
  },
  { text: "I need a kitchen refrigerator, not care equipment.", ids: [] },
])
  test(`catalogue facts and product IDs survive scenario: ${scenario.text}`, async () => {
    const run = createAIService(
      async (action, input, context) => {
        assert.equal(action, "discover-equipment");
        assert.equal(input.text, scenario.text);
        assert.equal(context.catalogue?.length, equipment.length);
        assert.equal(context.room, undefined);
        assert.equal(context.budgetRM, undefined);
        assert.equal(context.terms, undefined);
        for (const item of context.catalogue ?? []) {
          assert.ok(item.id && item.name && item.description);
          assert.ok(item.research?.supplier);
          assert.ok(item.research?.price);
        }
        assert.ok(
          context.catalogue?.find((x) => x.id === "bed-003")?.research
            ?.alternativePrices?.length,
        );
        return answer(scenario.ids);
      },
      () => ({ AI_GATEWAY_API_KEY: "fixture-only" }),
    );
    const result = (await run(
      "discover-equipment",
      {
        consent: true,
        session: "11111111-1111-4111-8111-111111111111",
        text: scenario.text,
        discoveryMode: "products",
      },
      "fixture-" + scenario.ids.join("-"),
    )) as { data: ReturnType<typeof answer> };
    assert.deepEqual(
      result.data.recommendations.map((x) => x.equipmentId),
      scenario.ids,
    );
    const view = finderResults(result.data);
    assert.deepEqual(
      view.products.map((x) => x.product.id),
      scenario.ids,
    );
    for (const item of view.products) {
      assert.equal(
        item.price,
        priceLabel(equipment.find((x) => x.id === item.product.id)!),
      );
      assert.match(item.image, /\/images\/catalogue\//);
      assert.ok(item.bullets.length <= 2);
    }
  });
test("unknown, duplicate and retired products cannot appear; valid siblings remain", async () => {
  const raw = answer(["invented", "bed-001", "bed-001", "wc-001"]);
  const run = createAIService(
    async () => raw,
    () => ({ AI_GATEWAY_API_KEY: "fixture-only" }),
  );
  const result = (await run(
    "discover-equipment",
    {
      consent: true,
      session: "22222222-2222-4222-8222-222222222222",
      text: "Explore products",
      discoveryMode: "products",
    },
    "unknown-fixture",
  )) as { data: typeof raw };
  assert.deepEqual(
    result.data.recommendations.map((x) => x.equipmentId),
    ["bed-001", "wc-001"],
  );
  assert.equal(
    finderResults(answer(["invented", "bed-002", "wc-002", "h-001"])).products
      .length,
    0,
  );
  assert.equal(
    finderResults(answer(equipment.slice(0, 4).map((x) => x.id))).products
      .length,
    3,
  );
});
test("unsafe fit, clinical and invented numeric product claims are rejected", () => {
  for (const reason of [
    "The bed will fit the bedroom.",
    "This prevents falls.",
    "This cures pain.",
    "Costs RM100.",
    "Measures 80 cm wide.",
  ]) {
    const raw = answer(["bed-001"]);
    raw.recommendations[0].reason = reason;
    assert.throws(() => validateAIOutput("discover-equipment", raw), {
      code: "output",
    });
  }
});
test("legacy product envelopes remain usable without category cards", () => {
  const result = finderResults(
    validateAIOutput("discover-equipment", {
      recommendations: [rec("wc-001")],
      confirm: [],
      questions: [],
    }),
  );
  assert.equal(result.products[0].product.id, "wc-001");
});
