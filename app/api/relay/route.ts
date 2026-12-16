import { hotelTurn } from "../../../lib/trucking/intake";
import { createJob } from "../../../lib/trucking/jobs";
import { dial } from "../../../lib/trucking/telephone";
import { db, connect, disconnect, save, uuid } from "../../../lib/store";
import { signed, relayOrigin } from "../../../lib/auth";
import { turn, parse, type Intent, type Desk } from "../../../lib/dispatch";
export async function POST(req: Request) {
  const bad = (status = 403) => new Response(null, { status });
  if (Number(req.headers.get("content-length")) > 8192) return bad(413);
  const b = await req.json().catch(() => null);
  if (!b) return bad(400);
  if (b.action === "connect") {
    if (
      !uuid(b.ticket) ||
      typeof b.signature !== "string" ||
      typeof b.sid !== "string"
    )
      return bad();
    const url = relayOrigin() + "/relay/" + b.ticket;
    if (
      ![url, url.replace("wss:", "https:")].some(
        (u) => signed(u, b.signature, {}) || signed(u + "/", b.signature, {}),
      )
    )
      return bad();
    const session = await connect(b.ticket, b.sid);
    return session ? Response.json(session) : bad();
  }
  const key = req.headers.get("authorization")?.replace(/^Bearer /, "");
  if (!uuid(key)) return bad();
  if (b.action === "close") {
    await disconnect(key);
    return Response.json({ ok: true });
  }
  const [row] = await db(
    "SELECT id,data FROM dispatch_desks WHERE session_key=$1 AND lease>now() AND expires>now()",
    [key],
  );
  if (!row) return bad();
  const prev: Desk = row.data;
  if (b.revision !== prev.revision) return bad(409);
  if (b.action === "interrupt") {
    const d = { ...prev, revision: prev.revision + 1, offer: null };
    if (d.lines.at(-1)?.by === "agent" && typeof b.heard === "string")
      d.lines[d.lines.length - 1].text = b.heard.slice(0, 400) + "…";
    return (await save(row.id, prev.revision, d, key))
      ? Response.json({ data: d })
      : bad(409);
  }
  if (typeof b.speech !== "string" || !b.speech.trim() || b.speech.length > 400)
    return bad(400);
  if (prev.trucking) {
    const next = hotelTurn(
      prev,
      b.speech,
      typeof b.hotelQuestion === "string" ? b.hotelQuestion : undefined,
    );
    next.active = true;
    if (!(await save(row.id, prev.revision, next, key))) return bad(409);
    if (
      next.trucking?.phase === "working" &&
      prev.trucking.phase !== "working"
    ) {
      const task = await createJob(row.id, next.trucking, false);
      await dial(task, "hotel");
    }
    return Response.json({ data: next });
  }
  const q: Intent = b.intent ?? parse(b.speech);
  if (
    ![
      "findAvailableSlots",
      "getDeliveryStatus",
      "calculateRouteImpact",
      "lookupDelivery",
      "cancel",
      "clarify",
    ].includes(q.action)
  )
    return bad(400);
  const next = turn(
    prev,
    b.speech,
    q,
    b.source === "GPU"
      ? "GPU"
      : b.source === "OpenAI"
        ? "OpenAI"
        : b.source === "Policy"
          ? "Policy"
          : "Fallback",
  );
  next.ms = Math.max(0, Math.min(60000, Number(b.ms) || 0));
  next.active = true;
  return (await save(row.id, prev.revision, next, key))
    ? Response.json({ data: next })
    : bad(409);
}
