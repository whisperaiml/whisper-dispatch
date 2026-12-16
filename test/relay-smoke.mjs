// Run explicitly against a deployment you control. No real phone call is made.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import WebSocket from "ws";
import twilio from "twilio";
const {
  PUBLIC_ORIGIN: site,
  TWILIO_AUTH_TOKEN: token,
  TWILIO_ACCOUNT_SID: AccountSid,
  DEMO_NUMBER: To,
  RELAY_ORIGIN,
} = process.env;
let cookie = "";
async function api(body) {
  const r = await fetch(site + "/api/desk", {
    method: body ? "POST" : "GET",
    headers: { cookie, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  assert.ok(r.ok, "desk status " + r.status);
  if (r.headers.has("set-cookie"))
    cookie = r.headers.get("set-cookie").split(";")[0];
  return r.json();
}
async function connect() {
  const { data } = await api();
  const { code: Digits } = await api({
    action: "pair",
    revision: data.revision,
  });
  const url = site + "/api/phone",
    fields = {
      AccountSid,
      To,
      CallSid: "CA" + randomUUID().replaceAll("-", ""),
      Digits,
    };
  const mac = twilio.getExpectedTwilioSignature(token, url, fields);
  const r = await fetch(url, {
    method: "POST",
    headers: { "x-twilio-signature": mac },
    body: new URLSearchParams(fields),
    redirect: "error",
  });
  assert.ok(r.ok, "webhook status " + r.status);
  const dest = (await r.text()).match(/url="([^"]+)"/)?.[1];
  assert.ok(
    dest?.startsWith(RELAY_ORIGIN.replace("https:", "wss:") + "/relay/"),
    "unexpected relay",
  );
  const ws = new WebSocket(dest, {
    headers: {
      "x-twilio-signature": twilio.getExpectedTwilioSignature(token, dest, {}),
    },
    handshakeTimeout: 9000,
  });
  await once(ws, "open");
  ws.send(JSON.stringify({ type: "setup", callSid: fields.CallSid }));
  return ws;
}
async function say(ws, text) {
  const t = Date.now();
  const wait = Promise.race([
    once(ws, "message"),
    once(ws, "close").then(() => {
      throw Error("relay closed");
    }),
  ]);
  ws.send(JSON.stringify({ type: "prompt", last: true, voicePrompt: text }));
  const line = JSON.parse((await wait)[0].toString()).token;
  const ms = Date.now() - t;
  const state = (await api()).data;
  console.log(ms + "ms", state.source, state.ms, line);
  return state;
}
const cutoff = setTimeout(() => {
  console.error("session timed out");
  process.exit(1);
}, 55000);
await api({ action: "open" });
let ws = await connect();
assert.equal(
  (await say(ws, "I'm at delivery 4821. The building is locked.")).offer,
  "am",
);
ws.send(
  JSON.stringify({
    type: "interrupt",
    utteranceUntilInterrupt: "I can do tomorrow",
  }),
);
assert.equal(
  (await say(ws, "Actually, they can receive it after four today.")).offer,
  "pm",
);
assert.equal((await say(ws, "Yes, book it.")).booking, "pm");
ws.close();
for (let i = 0; i < 12 && (await api()).data.active; i++)
  await new Promise((r) => setTimeout(r, 400));
ws = await connect();
assert.equal(
  (await say(ws, "What’s the status of delivery 4821?")).booking,
  "pm",
);
ws.close();
clearTimeout(cutoff);
console.log("callback verified");
