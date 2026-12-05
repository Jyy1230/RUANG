import { z } from "zod";
import { discoveryCategories } from "./discovery-intent";
export const actions = [
  "discover-equipment",
  "extract-specifications",
  "analyse-room",
  "recommend-layout",
  "spatial-advice",
  "summarise-report",
] as const;
export type AIAction = (typeof actions)[number];
const line = z.string().min(1).max(450);
const list = z.array(line).max(5);
const prose = z.object({
  headline: z.string().max(450),
  findings: list,
  nextSteps: list,
  verify: list,
});
export const quantity = z.object({
  found: z.boolean(),
  value: z.number().positive().max(100000).nullable(),
  unit: z.enum(["mm", "cm", "m", "in"]).nullable(),
  original: z.string().max(150),
  evidence: z.string().max(400),
  kind: z.enum([
    "overall",
    "transport",
    "seat",
    "mattress",
    "package",
    "range",
    "unknown",
  ]),
  ambiguity: z.string().max(300),
});
export const specificationSchema = z.object({
  name: z.string().max(120),
  brand: z.string().max(120),
  model: z.string().max(120),
  category: z.string().max(100),
  supplier: z.string().max(200),
  width: quantity,
  depth: quantity,
  height: quantity,
  transportWidth: quantity,
  configuration: z.enum([
    "assembled",
    "folded",
    "disassembled",
    "custom",
    "unknown",
  ]),
  purchase: z.string().max(200),
  rental: z.string().max(200),
  warnings: list,
});
export const outputs = {
  "discover-equipment": z.object({
    goal: z.string().max(240).optional(),
    categories: z
      .array(
        z.object({
          category: z.enum(discoveryCategories),
          bullets: z.array(z.string().min(1).max(240)).max(2),
        }),
      )
      .max(3)
      .optional(),
    nextStep: z.string().max(240).optional(),
    recommendations: z
      .array(
        z.object({
          equipmentId: z.string().max(100),
          reason: line,
          considerations: list,
        }),
      )
      .max(4),
    confirm: list,
    questions: list,
  }),
  "extract-specifications": specificationSchema,
  "analyse-room": z.object({
    description: line,
    observations: list,
    concerns: list,
    measure: list,
    preparation: list,
    limitations: list,
  }),
  "recommend-layout": z.object({
    options: z
      .array(
        z.object({
          orientation: z.enum(["original", "rotated", "qualitative"]),
          title: line,
          recommendation: z.string().max(450),
          benefits: list,
          tradeoffs: list,
          measure: list,
        }),
      )
      .min(1)
      .max(3),
    limitations: list,
  }),
  "spatial-advice": prose,
  "summarise-report": z.object({
    overview: z.string().max(450),
    findings: list,
    issues: list,
    steps: list,
    supplierQuestions: list,
    careTeamQuestions: list,
    missing: list,
  }),
};
/** Situation-led generation requires the new fields; general validation still accepts legacy envelopes. */
export const discoverySituationOutput = z
  .object({
    goal: z.string().min(1).max(240),
    recommendations: z
      .array(
        z
          .object({
            equipmentId: z.string().min(1).max(100),
            reason: z.string().min(1).max(240),
            considerations: z.array(z.string().min(1).max(240)).max(1),
          })
          .strict(),
      )
      .max(3),
    confirm: z.array(line).max(0),
    questions: z.array(line).max(0),
  })
  .strict();
export type AIResults = { [K in AIAction]: z.infer<(typeof outputs)[K]> };
const n = z.number().finite().min(0).max(10000).optional();
const allowance = z.object({ value: n, purpose: z.string().max(80) });
export const measurementsSchema = z.object({
  previewOrientation: z.enum(["original", "rotated"]).optional(),
  footprintCheck: z.string().max(200).optional(),
  measurementOrigin: z.enum(["user", "supplier"]).optional(),
  width: n,
  depth: n,
  height: n,
  roomWidth: n,
  roomDepth: n,
  clearance: n,
  confirmed: z.boolean().optional(),
  source: z.string().max(500).optional(),
  sourceDate: z.string().max(30).optional(),
  orientation: z.enum(["auto", "original", "rotated"]).optional(),
  mode: z.enum(["basic", "advanced"]).optional(),
  allowances: z
    .object({
      left: allowance,
      right: allowance,
      front: allowance,
      rear: allowance,
    })
    .optional(),
  allowancesConfirmed: z.boolean().optional(),
  comparisonDoorwayWidth: n,
  comparisonDoorwayExtra: n,
});
const id = z.string().min(1).max(100);
const boundedRecord = <T extends z.ZodType>(schema: T) =>
  z
    .record(id, schema)
    .refine((v) => Object.keys(v).length <= 20, "Too many equipment entries");
export const planSchema = z.object({
  version: z.literal(2),
  selected: z.array(id).max(12),
  measurements: boundedRecord(measurementsSchema),
  checklist: z.array(z.string().max(300)).max(20),
  preferred: id.optional(),
  customEquipment: boundedRecord(
    z.object({
      id,
      name: z.string().max(120),
      category: z.enum([
        "Hospital Beds",
        "Wheelchairs",
        "Walking Aids",
        "Commode Chairs",
        "Patient Lifts / Hoists",
        "Comfort & Wellness",
        "Home & Living",
        "Other",
      ]),
      supplier: z.string().max(200).optional(),
      notes: z.string().max(2000).optional(),
    }),
  ),
  doorways: boundedRecord(
    z.object({
      doorwayWidth: n,
      transportWidth: n,
      extra: n,
      configuration: z
        .enum(["assembled", "folded", "disassembled", "custom"])
        .optional(),
      confirmed: z.boolean().optional(),
    }),
  ),
  optional: boundedRecord(
    z.object({
      doorway: z.literal("na").optional(),
      allowances: z.literal("na").optional(),
    }),
  ),
  preparation: boundedRecord(
    z.object({
      delivery: z.boolean().optional(),
      careTeam: z.boolean().optional(),
    }),
  ),
  scenario: measurementsSchema.optional(),
});
export const requestSchema = z
  .object({
    consent: z.literal(true),
    session: z.string().uuid(),
    text: z.string().max(6000).optional(),
    discoveryMode: z.enum(["situation", "products"]).optional(),
    image: z.string().max(1_400_000).optional(),
    room: z.enum(["Bedroom", "Living room", "Bathroom", "Other"]).optional(),
    equipmentId: id.optional(),
    discovery: z
      .object({
        categories: z
          .array(z.enum(discoveryCategories))
          .max(discoveryCategories.length),
        activity: z.string().max(500),
        terms: z.enum(["Not decided", "Rent", "Purchase"]),
        budget: z.number().finite().min(0).max(1000000).optional(),
      })
      .strict()
      .optional(),
    plan: planSchema.optional(),
    measurements: measurementsSchema.optional(),
    comparisonIds: z.array(id).max(2).optional(),
    observations: z.array(z.string().min(1).max(600)).max(12).optional(),
  })
  .strict();
export type AIInput = z.infer<typeof requestSchema>;
export const toCm = (value: number, unit: "mm" | "cm" | "m" | "in") =>
  Number((value * { mm: 0.1, cm: 1, m: 100, in: 2.54 }[unit]).toPrecision(12));
export function normaliseQuantity(
  q: z.infer<typeof quantity>,
  source?: string,
) {
  const supported =
    q.found &&
    q.value !== null &&
    q.unit !== null &&
    (!q.ambiguity.trim() ||
      /^(?:none|no ambiguity|not ambiguous|n\/a|tiada|无|无歧义|没有歧义)\.?$/i.test(
        q.ambiguity.trim(),
      )) &&
    ["overall", "transport"].includes(q.kind) &&
    Boolean(q.evidence.trim());
  // Text evidence must be literal, and contain the original value. Images remain explicitly unverified.
  const units = {
    mm: "(?:mm|millimet(?:er|re)s?)",
    cm: "(?:cm|centimet(?:er|re)s?)",
    m: "(?:m|met(?:er|re)s?)",
    in: '(?:in(?:ch(?:es)?)?|\\")',
  };
  const scalar = String(q.value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const measured =
    q.unit !== null &&
    new RegExp(
      "(^|[^\\d.])" + scalar + "\\s*" + units[q.unit] + "(?![a-z])",
      "i",
    ).test(q.evidence);
  const range = /\d\s*(?:[-–]|to)\s*\d/i.test(q.original + " " + q.evidence);
  const evidenceOK =
    !range && measured && (!source || source.includes(q.evidence));
  return {
    ...q,
    cm: supported && evidenceOK ? toCm(q.value!, q.unit!) : null,
    needsReview: true as const,
  };
}
export function normaliseSpecifications(
  s: AIResults["extract-specifications"],
  source?: string,
) {
  return {
    ...s,
    ...(source
      ? Object.fromEntries(
          (
            [
              "name",
              "brand",
              "model",
              "supplier",
              "purchase",
              "rental",
            ] as const
          ).map((key) => [
            key,
            source
              .toLocaleLowerCase()
              .replace(/\s+/g, " ")
              .includes(s[key].toLocaleLowerCase().replace(/\s+/g, " "))
              ? s[key]
              : "",
          ]),
        )
      : {}),
    width: normaliseQuantity(s.width, source),
    depth: normaliseQuantity(s.depth, source),
    height: normaliseQuantity(s.height, source),
    transportWidth: normaliseQuantity(s.transportWidth, source),
  };
}
export type ReviewedSpecifications = ReturnType<typeof normaliseSpecifications>;
/** No reference images or unknown metadata are sent to AI. */
export function publicPlan(plan: unknown, ids?: string[]) {
  // Invalid legacy inputs remain missing for AI rather than crashing manual screens.
  const p = plan as { measurements?: Record<string, unknown> };
  const measurements = Object.fromEntries(
    Object.entries(p.measurements ?? {}).map(([id, m]) => {
      const parsed = measurementsSchema.safeParse(m);
      return [id, parsed.success ? parsed.data : {}];
    }),
  );
  const source: Record<string, unknown> = {
    ...(plan as Record<string, unknown>),
    measurements,
  };
  if (ids) {
    const set = new Set(ids);
    for (const key of [
      "measurements",
      "customEquipment",
      "doorways",
      "optional",
      "preparation",
    ])
      source[key] = Object.fromEntries(
        Object.entries((source[key] ?? {}) as Record<string, unknown>).filter(
          ([id]) => set.has(id),
        ),
      );
    source.selected = ids;
  }
  const parsed = planSchema.safeParse(source);
  return parsed.success ? parsed.data : undefined;
}
export function stable(value: unknown): string {
  if (Array.isArray(value)) return "[" + value.map(stable).join(",") + "]";
  if (value && typeof value === "object")
    return (
      "{" +
      Object.entries(value)
        .filter(([, v]) => v !== undefined)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => JSON.stringify(k) + ":" + stable(v))
        .join(",") +
      "}"
    );
  return JSON.stringify(value) ?? "null";
}

export function discoveryPlan(plan: unknown) {
  const p = publicPlan(plan);
  if (!p) return undefined;
  return {
    ...p,
    selected: [],
    measurements: {},
    checklist: [],
    customEquipment: Object.fromEntries(
      Object.entries(p.customEquipment).map(([id, item]) => [
        id,
        { id: item.id, name: item.name, category: item.category },
      ]),
    ),
    doorways: {},
    optional: {},
    preparation: {},
    scenario: undefined,
    preferred: undefined,
  };
}
