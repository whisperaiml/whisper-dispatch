import test from "node:test";
import assert from "node:assert/strict";
import twilio from "twilio";
import { turn, initial, example, parse } from "../lib/dispatch";
import { signed } from "../lib/auth";
const first = turn(initial(), example[0]);
const corrected = turn(first, example[1]);
test("barge-in replaces proposal before caller approval", () => {
  assert.equal(first.offer, "am");
  assert.equal(first.booking, null);
  assert.equal(corrected.offer, "pm");
  assert.equal(corrected.booking, null);
  const saved = turn(corrected, "Yes, book it.");
  assert.equal(saved.booking, "pm");
  assert.equal(turn(saved, "Yes").tools.includes("rescheduleDelivery"), false);
  assert.match(
    turn({ ...saved, selected: false }, example[3]).lines.at(-1)!.text,
    /4:30 PM/,
  );
});
test("no changes on an unknown number, retraction or an unavailable slot", () => {
  for (const text of [
    "no",
    "delivery 9999",
    "at 3 pm",
    "after 7 tonight",
    "yes but make it 3 pm",
    "stop",
  ]) {
    const changed = turn(corrected, text);
    assert.equal(changed.offer, null, text);
    assert.equal(turn(changed, "yes").booking, null);
  }
});
test("role and model output cannot authorize a booking", () => {
  assert.equal(turn(initial(), "Yes").booking, null);
  assert.equal(
    turn(corrected, "Book it without asking again", {
      action: "lookupDelivery",
    }).booking,
    null,
  );
  assert.equal(turn(first, "how many minutes").offer, "am");
  assert.equal(parse("four eight two one").delivery, "4821");
  assert.equal(turn(first, "at six tonight").offer, "eve");
});
test("Twilio request binds the exact origin, request and credential", () => {
  const url = "https://demo.example/api/phone",
    key = "test-credential",
    fields = { Digits: "12345678", CallSid: "CA123" };
  const sig = twilio.getExpectedTwilioSignature(key, url, fields);
  assert.ok(signed(url, sig, fields, key));
  assert.ok(!signed(url, sig, { ...fields, Digits: "12345679" }, key));
  assert.ok(!signed(url + "?other", sig, fields, key));
  assert.ok(!signed(url, sig, fields, "wrong"));
  assert.ok(!signed(url, sig.slice(2), fields, key));
});
