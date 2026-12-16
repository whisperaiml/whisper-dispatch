import OpenAI from "openai";
import {
  parse,
  confirms,
  normalize,
  type Desk,
  type Intent,
} from "../lib/dispatch";
const gpu = !!process.env.GPU_BASE_URL || !process.env.OPENAI_API_KEY;
const model = gpu
  ? process.env.GPU_MODEL || "qwen3:4b-instruct"
  : process.env.OPENAI_MODEL || "gpt-4.1-mini";
const ai = new OpenAI({
  baseURL: gpu
    ? process.env.GPU_BASE_URL || "http://127.0.0.1:11439/v1"
    : undefined,
  apiKey: gpu
    ? process.env.GPU_API_KEY || "ollama"
    : process.env.OPENAI_API_KEY,
  maxRetries: 0,
});
const actions = [
  "lookupDelivery",
  "findAvailableSlots",
  "getDeliveryStatus",
  "calculateRouteImpact",
  "cancel",
  "clarify",
] as const;
const parameters = {
  type: "object",
  properties: {
    delivery: {
      type: "string",
      description: "Only explicit four digits in this utterance",
    },
    day: { type: "string", enum: ["Today", "Tomorrow"] },
    hour: { type: "number", description: "24-hour decimal hours, 4 PM = 16" },
    relation: { type: "string", enum: ["at", "before", "after"] },
  },
  additionalProperties: false,
};
const descriptions = [
  "Identify a failed stop and propose an alternative",
  "Search for a new time or handle a correction",
  "Check a booking or verify a previous change",
  "Check detour time",
  "Decline an offer",
  "Unclear request",
];
export async function interpret(
  speech: string,
  desk: Desk,
  signal: AbortSignal,
) {
  const local = parse(speech);
  if (desk.trucking) {
    if (confirms(speech) || local.action === "cancel")
      return { intent: local, source: "Policy" };
    try {
      const response = await ai.chat.completions.create(
        {
          model,
          temperature: 0,
          max_tokens: 12,
          messages: [
            {
              role: "system",
              content:
                "Classify this truck driver's request into exactly one word. time = distance, drive time or detour; parking = asks about trailer space; price = asks about cost; options = compare nearby hotels; other = anything else including stating location, trailer length or budget. Output one word only.",
            },
            { role: "user", content: speech },
          ],
        },
        { signal: AbortSignal.any([signal, AbortSignal.timeout(2200)]) },
      );
      const hotelQuestion = response.choices[0]?.message.content
        ?.toLowerCase()
        .trim()
        .replace(/[.!]/g, "");
      return { intent: local, hotelQuestion, source: gpu ? "GPU" : "OpenAI" };
    } catch (e) {
      if (signal.aborted) throw e;
      return { intent: local, source: "Fallback" };
    }
  }
  const fallback = { intent: local, source: "Fallback" };
  if (confirms(speech) || local.action === "cancel")
    return { ...fallback, source: "Policy" };
  try {
    const stream = await ai.chat.completions.create(
      {
        model,
        stream: true,
        temperature: 0,
        max_tokens: 100,
        messages: [
          {
            role: "system",
            content:
              "You are a delivery dispatcher. Select one tool for the last driver utterance. A locked building or failed delivery means lookupDelivery. A changed time means findAvailableSlots. Interpret afternoon as PM. Never invent a number. No prose. Current delivery known: " +
              desk.selected +
              ". Current proposed slot: " +
              (desk.offer || "none"),
          },
          { role: "user", content: speech },
        ],
        tools: actions.map((name, i) => ({
          type: "function" as const,
          function: { name, description: descriptions[i], parameters },
        })),
        ...(gpu ? {} : { tool_choice: "required" as const }),
      },
      {
        signal: AbortSignal.any([
          signal,
          AbortSignal.timeout(Number(process.env.INFERENCE_TIMEOUT_MS || 2400)),
        ]),
      },
    );
    let name = "",
      args = "";
    for await (const part of stream) {
      const delta = part.choices[0]?.delta.tool_calls?.[0]?.function;
      if (delta?.name) name += delta.name;
      if (delta?.arguments) args += delta.arguments;
    }
    if (!actions.includes(name as Intent["action"])) return fallback;
    const data = JSON.parse(args || "{}");
    const intent: Intent = {
      action: name as Intent["action"],
      delivery: local.delivery,
    };
    if (
      !local.delivery &&
      typeof data.delivery === "string" &&
      /^\d{4}$/.test(data.delivery) &&
      normalize(speech).replace(/ /g, "").includes(data.delivery)
    )
      intent.delivery = data.delivery;
    if (name === "findAvailableSlots") {
      if (["Today", "Tomorrow"].includes(data.day)) intent.day = data.day;
      if (["after", "at", "before"].includes(data.relation))
        intent.relation = data.relation;
      if (typeof data.hour === "number" && data.hour >= 0 && data.hour < 24)
        intent.hour = data.hour;
    }
    // Explicit caller constraints always take precedence over model guesses.
    if (local.action === "findAvailableSlots") {
      intent.action = local.action;
      if (local.day) intent.day = local.day;
      if (local.hour != null) {
        intent.hour = local.hour;
        intent.relation = local.relation;
      }
    } else if (local.action !== "clarify") intent.action = local.action;
    return { intent, source: gpu ? "GPU" : "OpenAI" };
  } catch (e) {
    if (signal.aborted) throw e;
    return fallback;
  }
}
