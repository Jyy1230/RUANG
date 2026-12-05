import { z } from "zod";
import { conciseFinderText } from "./finder-results";
import { compactRoomResult } from "./room-insights";
import { outputs, type AIAction, type AIResults } from "./contracts";
export class AIValidationError extends Error {
  constructor(public code: "schema" | "output") {
    super(code);
  }
}
const guarantee =
  /medically safe|clinically suitable|guaranteed (?:to )?(?:fit|delivery)|(?:layout|room|plan|equipment)\s+(?:is|will be)\s+(?:safe|ready|accessible)\b|safe to use|certified accessible|clinically verified|medically (?:required|necessary) (?:clearance|allowance)/i;
const structural =
  /\b(?:widen|enlarge|demolish|rebuild)\b.{0,35}\b(?:doorway|door|wall|opening)\b|\bremove\s+(?:(?:the|a|an|existing|internal|partition|load-bearing)\s+){0,3}(?:door(?:way)?|wall)\b|\b(?:doorway|wall)\b.{0,25}\b(?:widen|demolish|rebuild)\b|\bstructural(?:ly)?\s+(?:modif\w*|alter\w*)\b/i;
const rotationTransport =
  /\b(?:rotat\w*|orientation)\b.{0,180}\b(?:door(?:way)?|transport)\b|\b(?:doorway|transport)\b.{0,180}\b(?:rotat\w*|orientation)\b/i;
const nonVisualFit =
  /\b(?:does not fit|do not fit|will fit|fits within|too narrow|insufficient (?:space|width)|required (?:clearances?|space)|necessary clearances?|essential caregiver access|increased depth requirement|requires more room depth|(?:requires|needs) more (?:depth than width|width than depth)|(?:more|less) (?:width|depth)|(?:narrower|wider|deeper|shallower) than|exceeds?|(?:footprint|equipment) fits|(?:sufficient|adequate|ample) (?:movement|turning|manoeuvring|maneuvering) clearance|(?:sufficient|adequate|ample) (?:clearance|space)|(?:width|depth).{0,20}(?:greater|less|more|smaller|larger)|(?:increas|decreas|reduc)\w*.{0,15}(?:width|depth|clearance)|can (?:be )?(?:folded|disassembled)|(?:fold|disassembl)\w* (?:the |your )?equipment|(?:rotation|rotating|rotate|orientation).{0,35}(?:resolve|fix|solve).{0,20}doorway)\b/i;
function strings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(strings);
  if (value && typeof value === "object")
    return Object.values(value).flatMap(strings);
  return [];
}
/** Numeric labels are allowed only in layout text, never as geometric input. */
export function safeLayoutText(
  text: string,
  orientation: "original" | "rotated" | "qualitative",
) {
  let rest = text.normalize("NFKC").replace(/\boption\s*[1-3]\b/gi, "option");
  if (orientation === "original")
    rest = rest.replace(
      /\b0\s*(?:°|degrees?\b|deg\b)/gi,
      "original orientation",
    );
  if (orientation === "rotated")
    rest = rest.replace(
      /\b90\s*(?:°|degrees?\b|deg\b)/gi,
      "rotated orientation",
    );
  return (
    !/\p{N}/u.test(rest) &&
    !guarantee.test(text) &&
    !structural.test(text) &&
    !/\b(?:one|two|three|four|five|six|seven|eight|nine|ten|ninety|hundred|thousand)\b(?:[ -]\w+){0,3}\s+(?:centimet(?:er|re)s?|millimet(?:er|re)s?|met(?:er|re)s?|inches|feet|cm|mm)\b/i.test(
      text,
    )
  );
}
export function validateAIOutput<K extends AIAction>(
  action: K,
  raw: unknown,
): AIResults[K] {
  if (action === "recommend-layout") {
    const envelope = z
      .object({
        options: z.array(z.unknown()).min(1).max(3),
        limitations: outputs["recommend-layout"].shape.limitations,
      })
      .strict()
      .safeParse(raw);
    if (!envelope.success) throw new AIValidationError("schema");
    const item = outputs["recommend-layout"].shape.options.element.strict();
    const options: AIResults["recommend-layout"]["options"] = [];
    let omitted = false;
    for (const candidate of envelope.data.options) {
      const parsed = item.safeParse(candidate);
      if (
        !parsed.success ||
        !safeLayoutText(parsed.data.title, parsed.data.orientation) ||
        nonVisualFit.test(parsed.data.title) ||
        rotationTransport.test(parsed.data.title) ||
        options.some((o) => o.orientation === parsed.data.orientation)
      ) {
        omitted = true;
        continue;
      }
      const option = parsed.data;
      if (
        !safeLayoutText(option.recommendation, option.orientation) ||
        nonVisualFit.test(option.recommendation) ||
        rotationTransport.test(option.recommendation)
      ) {
        option.recommendation = "";
        omitted = true;
      }
      for (const key of ["benefits", "tradeoffs", "measure"] as const) {
        const safe = option[key].filter(
          (s) =>
            safeLayoutText(s, option.orientation) &&
            !nonVisualFit.test(s) &&
            !rotationTransport.test(s),
        );
        if (safe.length !== option[key].length) omitted = true;
        option[key] = safe;
      }
      if (
        !option.recommendation &&
        ![...option.benefits, ...option.tradeoffs, ...option.measure].some(
          (s) => s.trim(),
        )
      ) {
        omitted = true;
        continue;
      }
      options.push(option);
    }
    if (!options.length) throw new AIValidationError("output");
    const limitations = envelope.data.limitations.filter(
      (s) =>
        safeLayoutText(s, "qualitative") &&
        !nonVisualFit.test(s) &&
        !rotationTransport.test(s),
    );
    if (omitted || limitations.length !== envelope.data.limitations.length) {
      limitations.splice(4);
      limitations.push(
        "Some optional suggestions could not be validated and were omitted.",
      );
    }
    return outputs["recommend-layout"].parse({
      options,
      limitations,
    }) as AIResults[K];
  }
  const parsed = outputs[action].safeParse(raw);
  if (!parsed.success) throw new AIValidationError("schema");
  if (action === "spatial-advice" || action === "summarise-report") {
    // Optional prose is untrusted commentary. Preserve safe siblings, never repair
    // rejected claims into a purported AI answer or let prose classify saved fields.
    const safe = (text: string) =>
      safeLayoutText(
        text.replace(/\b0\s*(?:°|degrees?\b|deg\b)/gi, "original orientation"),
        "rotated",
      ) &&
      !nonVisualFit.test(text) &&
      !rotationTransport.test(text) &&
      !/\b(?:missing|unknown|unconfirmed|not (?:provided|recorded|confirmed)|not applicable)\b/i.test(
        text,
      );
    const cleaned = Object.fromEntries(
      Object.entries(parsed.data).map(([key, value]) => [
        key,
        key === "missing"
          ? []
          : Array.isArray(value)
            ? [...new Set(value.filter(safe))]
            : typeof value === "string" && safe(value)
              ? value
              : "",
      ]),
    );
    if (!strings(cleaned).some((s) => s.trim()))
      throw new AIValidationError("output");
    return outputs[action].parse(cleaned) as AIResults[K];
  }
  if (strings(parsed.data).some((s) => guarantee.test(s)))
    throw new AIValidationError("output");
  if (action === "discover-equipment") {
    const data = outputs["discover-equipment"].parse(parsed.data);
    if (
      data.categories !== undefined ||
      data.goal !== undefined ||
      data.nextStep !== undefined
    ) {
      const prose = [
        data.goal ?? "",
        data.nextStep ?? "",
        ...(data.categories ?? []).flatMap((item) => item.bullets),
        ...data.recommendations.flatMap((item) => [
          item.reason,
          ...item.considerations,
        ]),
      ];
      if (
        prose.some(
          (text) =>
            nonVisualFit.test(text) ||
            /\b(?:prescrib\w*|diagnos\w*|cure\w*|prevent(?:s)? (?:all )?falls|medically (?:required|necessary)|treat(?:s|ment)?)\b/i.test(
              text,
            ),
        )
      )
        throw new AIValidationError("output");
      if (
        data.recommendations.some((item) =>
          [item.reason, ...item.considerations].some((text) =>
            /(?:RM|MYR|\$)\s*\d|\d(?:\.\d+)?\s*(?:cm|mm|metres?|meters?|inches|kg)\b/i.test(
              text,
            ),
          ),
        )
      )
        throw new AIValidationError("output");
      return {
        ...data,
        goal:
          data.goal !== undefined
            ? conciseFinderText(data.goal, 28)
            : undefined,
        recommendations: data.recommendations.map((item) => ({
          ...item,
          reason: conciseFinderText(item.reason, 15),
          considerations: item.considerations
            .map((text) => conciseFinderText(text, 15))
            .slice(0, 1),
        })),
      } as AIResults[K];
    }
  }
  if (
    action === "analyse-room" &&
    strings(parsed.data).some((s) =>
      /\d(?:\.\d+)?\s*(?:cm\b|mm\b|m\b|met(?:er|re)s?\b|inches\b|feet\b|ft\b|厘米|毫米)|\b[xy]\s*[:=]\s*\d/i.test(
        s,
      ),
    )
  )
    throw new AIValidationError("output");
  if (action === "analyse-room") {
    const room = outputs["analyse-room"].parse(parsed.data);
    let omitted = false;
    for (const key of [
      "observations",
      "concerns",
      "measure",
      "preparation",
      "limitations",
    ] as const) {
      const safe = room[key].filter((s) => !nonVisualFit.test(s));
      omitted ||= safe.length !== room[key].length;
      room[key] = safe;
    }
    if (nonVisualFit.test(room.description))
      throw new AIValidationError("output");
    if (omitted) {
      room.limitations = room.limitations.slice(0, 4);
      room.limitations.push(
        "Non-visual fit claims were omitted. A room image cannot establish physical dimensions or fit; use measured Space Check and Doorway Check.",
      );
    }
    return compactRoomResult(room) as AIResults[K];
  }
  // Lists are concise and de-duplicated; source measurements themselves are left intact.
  const dedupe = (v: unknown): unknown =>
    Array.isArray(v)
      ? v.every((x) => typeof x === "string")
        ? [...new Set(v.map((s) => s.trim()))]
        : v.map(dedupe)
      : v && typeof v === "object"
        ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, dedupe(x)]))
        : v;
  return outputs[action].parse(dedupe(parsed.data)) as AIResults[K];
}
/** Recover only a bounded JSON planning envelope after SDK structured validation fails. No raw data is logged. */
export function recoverAIResponse<K extends AIAction>(
  action: K,
  error: unknown,
): AIResults[K] {
  const e = error as { name?: string; text?: string };
  if (
    !e?.name?.includes("NoObject") ||
    typeof e.text !== "string" ||
    e.text.length > 20000
  )
    throw error;
  let raw: unknown;
  try {
    raw = JSON.parse(e.text);
  } catch {
    throw new AIValidationError("schema");
  }
  return validateAIOutput(action, raw);
}

export function recoverLayoutResponse(error: unknown) {
  return recoverAIResponse("recommend-layout", error);
}
