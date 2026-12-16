import { NextRequest, NextResponse } from "next/server";
import { newDesk, read, save, uuid, pair } from "../../../lib/store";
import {
  newTrip,
  profileValid,
  eligible,
  type Trip,
} from "../../../lib/trucking/catalog";
import {
  createJob,
  latest,
  publicJob,
  transition,
} from "../../../lib/trucking/jobs";
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  return handle(req, null);
}
export async function POST(req: NextRequest) {
  if (
    !req.headers.get("content-type")?.startsWith("application/json") ||
    Number(req.headers.get("content-length")) > 8192
  )
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  return handle(req, await req.json().catch(() => null));
}
async function handle(req: NextRequest, body: Record<string, unknown> | null) {
  const fail = (msg: string, status = 400) =>
    NextResponse.json({ error: msg }, { status });
  let id = req.cookies.get("truckdesk")?.value;
  let desk = uuid(id) ? await read(id) : undefined;
  if ((!desk && body?.action === "open") || body?.action === "new") {
    if (desk?.active) return fail("Finish your current call first.", 409);
    const old = id && desk ? await latest(id) : null;
    if (old && !["approved", "declined", "failed"].includes(old.phase))
      return fail("Finish the current task first.", 409);
    id = await newDesk();
    const fresh = (await read(id))!;
    await save(id, 0, { ...fresh, revision: 1, trucking: newTrip() });
    desk = await read(id);
  }
  if (!desk?.trucking || !id) return fail("Open a new dispatch session.", 401);
  let task = await latest(id),
    code: string | null = null;
  if (
    body?.action === "configure" ||
    body?.action === "pair" ||
    body?.action === "simulate"
  ) {
    if (desk.active || task || body.revision !== desk.revision)
      return fail("Your task changed. Check the latest route.", 409);
    const t: Trip = {
      ...newTrip(),
      origin: Number(body.origin),
      hotel: Number(body.hotel),
      minutes: Number(body.minutes),
      budget: Number(body.budget),
      trailer: Number(body.trailer),
    };
    if (!profileValid(t))
      return fail("Check your starting point, trailer, time and budget.");
    if (body.action !== "configure" && !eligible(t.origin, t.minutes, t.hotel))
      return fail("Choose a reachable property that lists truck parking.");
    if (
      !(await save(id, desk.revision, {
        ...desk,
        trucking: t,
        revision: desk.revision + 1,
      }))
    )
      return fail("Your task changed. Try again.", 409);
    if (body.action === "pair") code = await pair(id);
    if (body.action === "simulate") task = await createJob(id, t, true);
    desk = (await read(id))!;
  }
  if (body?.action === "advance" && task?.sim) {
    const j = task,
      available = j.profile.hotel === 0 && j.profile.trailer <= 53;
    if (j.phase === "queued")
      await transition(
        j.id,
        ["queued"],
        "hotel_call",
        "Simulated front desk answered",
      );
    if (j.phase === "hotel_call")
      await transition(
        j.id,
        ["hotel_call"],
        available ? "verified" : "unavailable",
        available
          ? "Demo desk confirmed $89 total, one room and overnight rig parking."
          : "Front desk has no suitable parking tonight.",
        {
          room: available,
          parking: available,
          ...(available ? { quote: 89 } : {}),
        },
      );
    if (j.phase === "verified" || j.phase === "unavailable")
      await transition(
        j.id,
        [j.phase],
        "callback",
        "Simulated driver callback",
      );
    if (
      j.phase === "callback" &&
      (body.decision === "approve" || body.decision === "decline")
    ) {
      const booked =
        body.decision === "approve" &&
        j.room &&
        j.parking &&
        j.quote !== null &&
        j.quote <= j.profile.budget;
      await transition(
        j.id,
        ["callback"],
        booked ? "approved" : "declined",
        booked
          ? "Driver approved. Demo reservation saved."
          : "Closed without a reservation.",
      );
    }
    task = await latest(id);
  }
  const res = NextResponse.json(
    {
      profile: desk.trucking,
      revision: desk.revision,
      active: desk.active,
      lines: desk.lines,
      job: publicJob(task),
      code,
      phone: process.env.DEMO_NUMBER || null,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
  if (id !== req.cookies.get("truckdesk")?.value)
    res.cookies.set("truckdesk", id, {
      sameSite: "strict",
      secure: req.nextUrl.protocol === "https:",
      httpOnly: true,
      maxAge: 86400,
      path: "/",
    });
  return res;
}
