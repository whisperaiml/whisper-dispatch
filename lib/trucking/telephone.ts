import twilio from "twilio";
import { db, uuid } from "../store";
import { signed } from "../auth";
import { hotels, directions } from "./catalog";
import { transition, job, event, tables, type Job } from "./jobs";
export const xml = (r: InstanceType<typeof twilio.twiml.VoiceResponse>) =>
  new Response(r.toString(), {
    headers: { "Content-Type": "text/xml", "Cache-Control": "no-store" },
  });
export const voice = () => new twilio.twiml.VoiceResponse();
const number = () => process.env.DEMO_NUMBER!;
const client = () =>
  twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN, {
    timeout: 8000,
    autoRetry: false,
  });
function hook(id: string, step: string) {
  return process.env.PUBLIC_ORIGIN + "/api/trucking/voice/" + id + "/" + step;
}
export async function verify(req: Request) {
  const p = new URL(req.url),
    raw = new URLSearchParams(await req.text()),
    fields = Object.fromEntries(raw);
  if (
    !process.env.PUBLIC_ORIGIN ||
    p.search ||
    raw.size !== Object.keys(fields).length ||
    !signed(
      process.env.PUBLIC_ORIGIN + p.pathname,
      req.headers.get("x-twilio-signature"),
      fields,
    ) ||
    fields.AccountSid !== process.env.TWILIO_ACCOUNT_SID ||
    !/^CA[a-f\d]{32}$/i.test(fields.CallSid || "")
  )
    return null;
  return fields;
}
export async function dial(j: Job, leg: "hotel" | "driver") {
  const hotel = leg === "hotel",
    target = hotel ? number() : j.driver;
  const next = await transition(
    j.id,
    hotel ? ["queued"] : ["verified", "unavailable"],
    hotel ? "hotel_call" : "callback",
    hotel ? "Dialing controlled front desk" : "Calling driver with findings",
  );
  if (!next || j.sim) return;
  try {
    const outgoing = await client().calls.create({
      to: target,
      from: number(),
      url: hook(j.id, leg),
      method: "POST",
      timeout: 18,
      timeLimit: 75,
      statusCallback: hook(j.id, leg + "-status"),
      statusCallbackEvent: ["completed"],
      statusCallbackMethod: "POST",
      ...(j.driver === number()
        ? {
            record: true,
            recordingChannels: "dual" as const,
            trim: "do-not-trim" as const,
          }
        : {}),
    });
    await db(
      "update truck_jobs set " +
        (hotel ? "hotel_sid" : "callback_sid") +
        "=$2 where id=$1",
      [j.id, outgoing.sid],
    );
  } catch {
    await transition(
      j.id,
      [hotel ? "hotel_call" : "callback"],
      "failed",
      hotel
        ? "Front-desk call could not be placed"
        : "Callback could not be placed",
    );
  }
}
// A controlled self-call must present the per-task keypad code before it can play either participant.
export async function controlled(fields: Record<string, string>) {
  if (
    fields.From !== number() ||
    fields.To !== number() ||
    !/^\d{8}$/.test(fields.Digits || "")
  )
    return null;
  await tables();
  const [r] = await db(
    "select * from truck_jobs where code=$1 and not sim and phase in ('hotel_call','callback') and created>now()-interval '8 minutes'",
    [fields.Digits],
  );
  if (!r) return null;
  const j = r as Job,
    v = voice();
  if (j.phase === "hotel_call") {
    v.pause({ length: 11 });
    v.say(
      j.profile.hotel === 1 || j.profile.trailer > 53
        ? "No. We cannot accommodate that trailer tonight."
        : "We have one room with tractor trailer parking for eighty nine dollars total including breakfast.",
    );
    if (j.profile.hotel !== 1 && j.profile.trailer <= 53) {
      v.pause({ length: 10 });
      v.play({ digits: "89#" });
    }
    v.pause({ length: 4 });
  } else if (j.driver === number()) {
    v.pause({ length: 19 });
    v.play({ digits: "1" });
    v.pause({ length: 14 });
    v.play({ digits: "2" });
    v.pause({ length: 4 });
  } else return null;
  return xml(v);
}
export function interpretAnswer(s: string) {
  const t = s.toLowerCase().replace(/[-,]/g, " ");
  const no = /\b(no|cannot|can't|unable|unavailable|full lot|sold out)\b/.test(
    t,
  );
  const room = /\b(room|rooms)\b/.test(t) && !no;
  const parking = /tractor.?trailer|truck parking/.test(t) && !no;
  const money = t.match(
    /\$\s*(\d{1,3})(?:\.00)?\b|\b(\d{1,3})\s*(?:dollars|bucks)\b/,
  );
  const quote = money
    ? Number(money[1] || money[2])
    : /eighty\s*nine/.test(t)
      ? 89
      : null;
  return {
    room,
    parking,
    quote,
    verified: room && parking && quote !== null && quote > 0,
  };
}
export function offer(j: Job) {
  return j.room && j.parking && j.quote != null && j.quote <= j.profile.budget;
}
export async function legRequest(req: Request, id: string, step: string) {
  const f = await verify(req);
  if (
    ![
      "hotel",
      "hotel-answer",
      "hotel-price",
      "hotel-status",
      "driver",
      "driver-decision",
      "driver-text",
      "driver-status",
    ].includes(step)
  )
    return new Response(null, { status: 404 });
  if (!f || !uuid(id)) return new Response(null, { status: 403 });
  const j = await job(id);
  if (!j || j.sim) return new Response(null, { status: 404 });
  const hotel = step.startsWith("hotel"),
    expected = hotel ? j.hotel_sid : j.callback_sid;
  if (
    f.From !== number() ||
    f.To !== (hotel ? number() : j.driver) ||
    (expected && expected !== f.CallSid)
  )
    return new Response(null, { status: 403 });
  const v = voice();
  if (step.endsWith("-status")) {
    if (hotel && j.phase === "hotel_call") {
      const missing = await transition(
        id,
        ["hotel_call"],
        "unavailable",
        "No usable answer from the front desk",
      );
      if (missing) await dial(missing, "driver");
    } else if (!hotel)
      await transition(
        id,
        ["callback"],
        "failed",
        "Callback ended without booking approval",
      );
    return xml(v);
  }
  if (step === "hotel" && j.phase === "hotel_call") {
    v.play({ digits: "ww" + j.code });
    v.pause({ length: 1 });
    v.gather({
      input: ["speech"],
      action: hook(id, "hotel-answer"),
      speechTimeout: "2",
      timeout: 14,
      actionOnEmptyResult: true,
    }).say(
      "This is Whisper AI dispatch. Do you have a room tonight with parking for a " +
        j.profile.trailer +
        " foot trailer and tractor, and what is the total price?",
    );
  } else if (step === "hotel-answer" && j.phase === "hotel_call") {
    const answer = interpretAnswer(f.SpeechResult || "");
    if (answer.room && answer.parking) {
      const result = await db(
        "update truck_jobs set room=true,parking=true where id=$1 and phase='hotel_call' returning id",
        [id],
      );
      if (result.length) {
        v.gather({
          input: ["dtmf"],
          finishOnKey: "#",
          timeout: 14,
          action: hook(id, "hotel-price"),
          actionOnEmptyResult: true,
        }).say(
          "Please confirm the total in whole dollars on your keypad, then press pound.",
        );
      }
    } else {
      const result = await transition(
        id,
        ["hotel_call"],
        "unavailable",
        "Demo front desk could not confirm room and rig space",
      );
      if (result) await dial(result, "driver");
      v.say("Thank you. Goodbye.");
    }
  } else if (
    step === "hotel-price" &&
    j.phase === "hotel_call" &&
    j.room &&
    j.parking
  ) {
    const quote = /^\d{1,3}$/.test(f.Digits || "") ? Number(f.Digits) : 0;
    const result = await transition(
      id,
      ["hotel_call"],
      quote ? "verified" : "unavailable",
      quote
        ? "Demo front desk confirmed room, rig space and $" + quote + " total"
        : "Front desk did not confirm an exact total",
      quote ? { quote } : {},
    );
    if (result) await dial(result, "driver");
    v.say("Thank you. Goodbye.");
  } else if (step === "driver" && j.phase === "callback") {
    if (j.driver === number()) {
      v.play({ digits: "ww" + j.code });
      v.pause({ length: 1 });
    }
    if (!offer(j)) {
      v.say(
        "This is Whisper, your AI dispatcher. I could not verify a room and trailer space within your budget. Your dashboard has the alternatives.",
      );
      await transition(
        id,
        ["callback"],
        "declined",
        "Answered callback played the unavailable or over-budget result",
      );
    } else {
      v.gather({
        input: ["dtmf", "speech"],
        numDigits: 1,
        action: hook(id, "driver-decision"),
        timeout: 12,
        speechTimeout: "auto",
      }).say(
        "This is Whisper, your AI dispatcher. The demo front desk confirmed a room and trailer parking at " +
          hotels[j.profile.hotel].short +
          " for " +
          j.quote +
          " dollars total. Press one or say book it to reserve the demo room. Press two to decline.",
      );
    }
  } else if (step === "driver-decision" && j.phase === "callback") {
    const approved =
      f.Digits === "1" ||
      /^(yes|book it|confirm|yes book it)[.!]?$/i.test(
        (f.SpeechResult || "").trim(),
      );
    const updated = await transition(
      id,
      ["callback"],
      approved && offer(j) ? "approved" : "declined",
      approved && offer(j)
        ? "Driver approved. Demo reservation saved."
        : "Driver declined. No reservation made.",
    );
    if (updated?.phase === "approved") {
      v.gather({
        input: ["dtmf"],
        numDigits: 1,
        action: hook(id, "driver-text"),
        timeout: 8,
      }).say(
        "Your demo reservation is confirmed. Directions are on the dashboard. Press one to receive one text with directions, or two to finish.",
      );
    } else v.say("No reservation made. Goodbye.");
  } else if (
    step === "driver-text" &&
    j.phase === "approved" &&
    f.Digits === "1" &&
    j.driver !== number()
  ) {
    const [lock] = await db(
      "update truck_jobs set sms='sending' where id=$1 and sms is null returning id",
      [id],
    );
    if (lock) {
      try {
        await client().messages.create({
          from: number(),
          to: j.driver,
          body:
            "Whisper AiML demo reservation " +
            id.slice(0, 8) +
            ". Directions: " +
            directions(j.profile.hotel),
        });
        await db(
          "update truck_jobs set sms='submitted',events=events||$2::jsonb where id=$1",
          [id, event("Directions submitted to Twilio with driver permission")],
        );
        v.say("Directions sent. Goodbye.");
      } catch {
        await db("update truck_jobs set sms='failed' where id=$1", [id]);
        v.say("Messaging was unavailable. Directions are on your dashboard.");
      }
    }
  } else v.say("Goodbye.");
  return xml(v);
}
