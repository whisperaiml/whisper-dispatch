import { controlled } from "../../../lib/trucking/telephone";
import { setCaller } from "../../../lib/trucking/jobs";
import { db } from "../../../lib/store";
import twilio from "twilio";
import { claim } from "../../../lib/store";
import { signed, relayOrigin } from "../../../lib/auth";
export async function POST(req: Request) {
  const base = process.env.PUBLIC_ORIGIN;
  const path = new URL(req.url);
  const data = new URLSearchParams(await req.text());
  const fields = Object.fromEntries(data);
  const blocked = () => new Response("Forbidden", { status: 403 });
  if (
    !base ||
    path.search ||
    data.size !== Object.keys(fields).length ||
    !signed(
      base + "/api/phone",
      req.headers.get("x-twilio-signature"),
      fields,
    ) ||
    fields.To !== process.env.DEMO_NUMBER ||
    fields.AccountSid !== process.env.TWILIO_ACCOUNT_SID ||
    !/^CA[a-f0-9]{32}$/i.test(fields.CallSid)
  )
    return blocked();
  const hotelResponse = await controlled(fields);
  if (hotelResponse) return hotelResponse;
  const xml = new twilio.twiml.VoiceResponse();
  if (!fields.Digits) {
    xml
      .gather({
        input: ["dtmf"],
        numDigits: 8,
        action: base + "/api/phone",
        method: "POST",
        timeout: 15,
      })
      .say(
        "Welcome to Whisper Dispatch, an AI demo. Please use fictional details only. Enter the eight digit code on your dashboard.",
      );
    xml.say("Open the demo dashboard for a new code. Goodbye.");
  } else {
    const ticket = await claim(fields.Digits, fields.CallSid);
    if (!ticket)
      xml.say(
        "That code is no longer available. Please get a new one from your dashboard and call back.",
      );
    else {
      const [desk] = await db(
        "select id,data from dispatch_desks where ticket=$1",
        [ticket],
      );
      if (desk?.data.trucking) await setCaller(desk.id, fields.From || "");
      xml.connect().conversationRelay({
        url: relayOrigin() + "/relay/" + ticket,
        interruptible: "speech",
        welcomeGreeting: desk?.data.trucking
          ? "Whisper trucking dispatch. Where are you headed, and what do you need tonight?"
          : "Whisper Dispatch. What's happening at your stop?",
        language: "en-US",
      });
    }
  }
  return new Response(xml.toString(), {
    headers: { "Content-Type": "text/xml", "Cache-Control": "no-store" },
  });
}
