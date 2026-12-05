import "server-only";
import {
  validateAIOutput,
  AIValidationError,
  recoverAIResponse,
} from "@/features/ai/validation";
import { createHash } from "node:crypto";
import sharp from "sharp";
import { generateText, Output, createGateway } from "ai";
import {
  outputs,
  discoverySituationOutput,
  requestSchema,
  actions,
  normaliseSpecifications,
  stable,
  type AIAction,
  type AIInput,
} from "@/features/ai/contracts";
import {
  discoveryConflict,
  inferCategories,
} from "@/features/ai/discovery-intent";
import { buildContext, systemPrompt, instructions } from "./context";
export class AIError extends Error {
  constructor(
    public code: string,
    public status = 503,
  ) {
    super(code);
  }
}
export type ProviderCall = (
  action: AIAction,
  input: AIInput,
  context: ReturnType<typeof buildContext>,
  model: string,
  signal: AbortSignal,
) => Promise<unknown>;
const realProvider: ProviderCall = async (
  action,
  input,
  context,
  model,
  signal,
) => {
  const gateway = createGateway({ apiKey: process.env.AI_GATEWAY_API_KEY! });
  const text = JSON.stringify({
    task: instructions[action],
    context,
    sourceText: input.text ?? "",
  });
  try {
    const result = await generateText({
      model: gateway(model),
      system:
        action === "discover-equipment"
          ? systemPrompt + "\n" + instructions[action]
          : systemPrompt,
      output: Output.object({
        schema:
          action === "discover-equipment" && Boolean(input.discoveryMode)
            ? discoverySituationOutput
            : outputs[action],
      }),
      messages: [
        {
          role: "user",
          content: input.image
            ? [
                { type: "text", text },
                { type: "image", image: input.image },
              ]
            : [{ type: "text", text }],
        },
      ],
      maxOutputTokens: 2400,
      maxRetries: 0,
      abortSignal: signal,
    });
    return result.output;
  } catch (error) {
    if (
      ["recommend-layout", "spatial-advice", "summarise-report"].includes(
        action,
      )
    )
      return recoverAIResponse(action, error);
    throw error;
  }
};
export const messages: Record<string, string> = {
  disabled: "AI is not available right now. Manual planning is available.",
  key: "AI is not configured in this environment. Continue manually.",
  input:
    "Review your inputs. Use a supported image and avoid sensitive information.",
  origin: "Use the AI form on this website.",
  conflict:
    "Your description and selected room or equipment do not match. Review your inputs before trying again.",
  limit:
    "AI request limit reached. Wait before trying again; manual planning is available.",
  credits: "AI budget or credits are unavailable. Continue manually.",
  model: "This AI model is unavailable. Continue manually.",
  timeout:
    "AI took too long. No automatic retry was made. Continue manually or try later.",
  schema:
    "AI returned an invalid response structure. Nothing was applied. Manual planning is available.",
  output:
    "AI returned information that could not be validated. Nothing was applied. Continue manually.",
  service: "AI is temporarily unavailable. Continue manually.",
};
function errorCode(e: unknown) {
  if (e instanceof AIError) return e;
  if (e instanceof AIValidationError) return new AIError(e.code);
  const x = e as {
    statusCode?: number;
    name?: string;
    cause?: { statusCode?: number };
  };
  const status = x?.statusCode ?? x?.cause?.statusCode;
  return new AIError(
    status === 429
      ? "limit"
      : status === 401 || status === 403
        ? "key"
        : status === 402
          ? "credits"
          : [400, 404].includes(status ?? 0)
            ? "model"
            : x?.name?.includes("Abort")
              ? "timeout"
              : x?.name?.includes("NoObject") ||
                  x?.name?.includes("NoOutput") ||
                  x?.name?.includes("TypeValidation")
                ? "schema"
                : "service",
    status === 429 ? 429 : 503,
  );
}
export function createAIService(
  provider: ProviderCall = realProvider,
  env: () => Record<string, string | undefined> = () => process.env,
  now = () => Date.now(),
) {
  const callers = new Map<
    string,
    { start: number; count: number; last: number }
  >();
  const inflight = new Map<string, Promise<unknown>>();
  // Only fingerprints/time metadata are retained after completion; images/results are never server-cached.
  const recent = new Map<string, number>();
  let globalStart = 0,
    globalCount = 0;
  return async (action: AIAction, raw: unknown, ip: string) => {
    const settings = env();
    if (settings.RUANG_AI_ENABLED === "false") throw new AIError("disabled");
    if (!settings.AI_GATEWAY_API_KEY) throw new AIError("key");
    const parsed = requestSchema.safeParse(raw);
    if (!parsed.success || !actions.includes(action))
      throw new AIError("input", 400);
    const input = parsed.data;
    if (
      (action === "extract-specifications" &&
        !input.text?.trim() &&
        !input.image) ||
      (action === "analyse-room" && !input.image) ||
      (action === "discover-equipment" && !input.text?.trim()) ||
      (["recommend-layout", "spatial-advice", "summarise-report"].includes(
        action,
      ) &&
        !input.plan)
    )
      throw new AIError("input", 400);
    if (
      action === "discover-equipment" &&
      discoveryConflict(
        input.text ?? "",
        input.room,
        input.discovery?.categories,
      )
    )
      throw new AIError("conflict", 400);
    const model =
      (input.image
        ? settings.RUANG_AI_VISION_MODEL
        : settings.RUANG_AI_TEXT_MODEL) ?? "google/gemini-2.5-flash-lite";
    if (!/^[a-z0-9-]+\/[a-z0-9.-]+$/i.test(model)) throw new AIError("model");
    const t = now();
    for (const [k, v] of callers) if (t - v.start > 600000) callers.delete(k);
    for (const [k, v] of recent) if (t - v > 600000) recent.delete(k);
    const who = createHash("sha256").update(ip).digest("hex");
    const key = createHash("sha256")
      .update(who + action + stable(input))
      .digest("hex");
    if (inflight.has(key)) return inflight.get(key)!;
    if (recent.has(key)) throw new AIError("limit", 429);
    const prior = callers.get(who);
    const caller =
      !prior || t - prior.start > 600000
        ? { start: t, count: 0, last: -Infinity }
        : prior;
    if (t - globalStart > 600000) {
      globalStart = t;
      globalCount = 0;
    }
    if (
      caller.count >= 8 ||
      t - caller.last < 5000 ||
      globalCount >= 40 ||
      callers.size >= 1000 ||
      inflight.size >= 8
    )
      throw new AIError("limit", 429);
    caller.count++;
    caller.last = t;
    callers.set(who, caller);
    globalCount++;
    recent.set(key, t);
    const task = (async () => {
      if (input.image) {
        const match =
          /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(
            input.image,
          );
        if (!match) throw new AIError("input", 400);
        const bytes = Buffer.from(match[2], "base64");
        if (bytes.length > 1_000_000) throw new AIError("input", 413);
        try {
          const meta = await sharp(bytes, {
            limitInputPixels: 4_000_000,
          }).metadata();
          if (
            !meta.width ||
            !meta.height ||
            meta.width > 2000 ||
            meta.height > 2000 ||
            !["jpeg", "png", "webp"].includes(meta.format ?? "") ||
            meta.format !== match[1] ||
            (meta.pages ?? 1) > 1
          )
            throw new Error();
          await sharp(bytes, { limitInputPixels: 4_000_000 }).raw().toBuffer();
        } catch {
          throw new AIError("input", 400);
        }
      }
      const context = buildContext(action, input);
      if (stable({ context, text: input.text }).length > 28000)
        throw new AIError("input", 413);
      const controller = new AbortController();
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        const timeout = Number(settings.RUANG_AI_TIMEOUT_MS) || 25000;
        const raw = await Promise.race([
          provider(action, input, context, model, controller.signal),
          new Promise<never>((_, reject) => {
            timer = setTimeout(
              () => {
                controller.abort();
                reject(new AIError("timeout"));
              },
              Math.min(25000, Math.max(10, timeout)),
            );
          }),
        ]);
        const validated = { data: validateAIOutput(action, raw) };
        if (action === "discover-equipment") {
          if (!("catalogue" in context) || !context.catalogue)
            throw new AIError("output");
          const r =
            validated.data as import("@/features/ai/contracts").AIResults["discover-equipment"];
          const availableCategories = new Set(
            context.catalogue.map((c) => c.category),
          );
          if (r.categories) {
            const seenCategories = new Set<string>();
            r.categories = r.categories
              .filter((item) => {
                if (
                  !availableCategories.has(item.category) ||
                  seenCategories.has(item.category)
                )
                  return false;
                seenCategories.add(item.category);
                return true;
              })
              .slice(0, 3);
          }
          const eligible = new Set(context.catalogue.map((c) => c.id));
          const known = new Set(
            buildContext("discover-equipment", {
              ...input,
              text: "",
              discovery: undefined,
            }).catalogue?.map((c) => c.id),
          );
          if (r.recommendations.some((x) => !known.has(x.equipmentId))) {
            if (!input.discoveryMode) throw new AIError("output");
            r.recommendations = r.recommendations.filter((x) =>
              known.has(x.equipmentId),
            );
          }
          const seen = new Set<string>();
          const filtered = r.recommendations.filter((x) => {
            if (!eligible.has(x.equipmentId) || seen.has(x.equipmentId))
              return false;
            seen.add(x.equipmentId);
            return true;
          });
          if (input.discoveryMode) filtered.splice(3);
          const requested = context.requestedCategories ?? [];
          const relevant = (line: string) =>
            !requested.length ||
            inferCategories(line).every((category) =>
              requested.includes(category),
            );
          for (const recommendation of filtered) {
            if (!relevant(recommendation.reason))
              recommendation.reason =
                "Matches your requested equipment type. Confirm its actual dimensions with the supplier.";
            recommendation.considerations =
              recommendation.considerations.filter(relevant);
          }
          r.confirm = r.confirm.filter(relevant);
          r.questions = r.questions.filter(relevant);
          if (
            !input.discoveryMode &&
            filtered.length !== r.recommendations.length
          ) {
            r.recommendations = filtered;
            r.confirm = [
              "Confirm actual equipment dimensions and price with your supplier.",
            ];
            r.questions = [
              "Which model and transport configuration should you plan for?",
            ];
          }
          r.recommendations = filtered;
        }
        const data =
          action === "extract-specifications"
            ? normaliseSpecifications(
                validated.data as Parameters<typeof normaliseSpecifications>[0],
                input.image ? undefined : input.text,
              )
            : validated.data;
        return { data, model, source: "live-ai", reviewRequired: true };
      } catch (e) {
        throw errorCode(e);
      } finally {
        if (timer) clearTimeout(timer);
      }
    })();
    inflight.set(key, task);
    try {
      return await task;
    } finally {
      inflight.delete(key);
    }
  };
}
export const runAI = createAIService();
export async function handleAI(request: Request, action: string, run = runAI) {
  const headers = {
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  };
  try {
    if (!actions.includes(action as AIAction))
      return Response.json({ error: "Not found" }, { status: 404, headers });
    const origin = request.headers.get("origin"),
      host = request.headers.get("host");
    if (
      !origin ||
      !host ||
      origin !==
        `${request.headers.get("x-forwarded-proto")?.split(",")[0].trim() ?? new URL(request.url).protocol.slice(0, -1)}://${host}` ||
      request.headers.get("sec-fetch-site") === "cross-site"
    )
      throw new AIError("origin", 403);
    if (!request.headers.get("content-type")?.startsWith("application/json"))
      throw new AIError("input", 415);
    if (Number(request.headers.get("content-length")) > 1_600_000)
      throw new AIError("input", 413);
    const reader = request.body?.getReader();
    if (!reader) throw new AIError("input", 400);
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 1_600_000) {
        await reader.cancel();
        throw new AIError("input", 413);
      }
      chunks.push(value);
    }
    let body: unknown;
    try {
      body = JSON.parse(Buffer.concat(chunks).toString());
    } catch {
      throw new AIError("input", 400);
    }
    // On Vercel the platform supplies this header. In local/untrusted hosting all callers share one bucket.
    const ip = process.env.VERCEL
      ? (request.headers.get("x-vercel-forwarded-for")?.split(",")[0] ??
        "shared")
      : "shared";
    return Response.json(await run(action as AIAction, body, ip), { headers });
  } catch (e) {
    const x = errorCode(e);
    return Response.json(
      { code: x.code, error: messages[x.code] ?? messages.service },
      {
        status: x.status,
        headers: {
          ...headers,
          ...(x.code === "limit" ? { "Retry-After": "60" } : {}),
        },
      },
    );
  }
}
