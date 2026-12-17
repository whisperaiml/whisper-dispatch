import test from "node:test";
import assert from "node:assert/strict";
import { hotelTurn } from "../lib/trucking/intake";
import { newTrip, eligible, route } from "../lib/trucking/catalog";
import { interpretAnswer, offer } from "../lib/trucking/telephone";
import { initial } from "../lib/dispatch";
import type { Job } from "../lib/trucking/jobs";
const fresh = () => ({ ...initial(), trucking: newTrip() });
test("location, time limit and truck-parking evidence constrain the hotel shortlist", () => {
  assert.ok(route(0, 0).line.length > 3);
  assert.ok(eligible(0, 45, 0));
  assert.ok(!eligible(0, 10, 0));
  assert.ok(!eligible(0, 90, 2));
  let d = hotelTurn(fresh(), "West Jefferson and forty five minutes left");
  assert.equal(d.trucking?.origin, 1);
  d = hotelTurn(d, "Yes");
  assert.equal(d.trucking?.phase, "consent");
  d = hotelTurn(d, "How far is it?", "time");
  assert.match(d.lines.at(-1)!.text, /37 minutes/);
  d = hotelTurn(d, "Actually, I only have 10 minutes");
  assert.notEqual(d.trucking?.phase, "working");
  d = hotelTurn(d, "Yes");
  assert.notEqual(d.trucking?.phase, "working");
});
test("two distinct approvals, a verified quote and budget checks gate the reservation", () => {
  let d = hotelTurn(fresh(), "I need a room");
  d = hotelTurn(d, "Yes.");
  assert.equal(d.trucking?.phase, "consent");
  assert.equal(hotelTurn(d, "No thanks").trucking?.phase, "cancelled");
  assert.equal(hotelTurn(d, "Yes.").trucking?.phase, "working");
  const q = interpretAnswer(
    "One room, full tractor trailer parking, eighty nine dollars total with breakfast.",
  );
  assert.ok(q.verified);
  assert.equal(q.quote, 89);
  assert.ok(!interpretAnswer("Sorry, no trailer parking.").verified);
  assert.ok(!interpretAnswer("There is a room for $89.").verified);
  assert.ok(
    !offer({
      room: true,
      parking: true,
      quote: 89,
      profile: { budget: 80 },
    } as Job),
  );
});

test("a driver asking about space for the rig hears the parking evidence before consenting", () => {
  const d = hotelTurn(fresh(), "Do they have space for my rig?", "other");
  assert.match(
    d.lines.at(-1)!.text,
    /Truck parking listed.+front-desk confirmation/i,
  );
  assert.equal(d.trucking?.phase, "intake");
});
