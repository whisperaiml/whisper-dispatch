import { NextRequest, NextResponse } from "next/server";
import { newDesk, read, pair, uuid, save } from "../../../lib/store";
import { initial, turn } from "../../../lib/dispatch";
export const dynamic = "force-dynamic";
const fail = (status: number) => NextResponse.json({ error: true }, { status });
const view = (data: unknown) =>
  NextResponse.json(
    { data, phone: process.env.RELAY_ORIGIN ? process.env.DEMO_NUMBER : null },
    { headers: { "Cache-Control": "private, no-store" } },
  );
export async function GET(req: NextRequest) {
  const id = req.cookies.get("dispatch")?.value;
  if (!uuid(id)) return fail(401);
  const d = await read(id);
  return d ? view(d) : fail(401);
}
export async function POST(req: NextRequest) {
  if (
    !req.headers.get("content-type")?.startsWith("application/json") ||
    Number(req.headers.get("content-length")) > 2048
  )
    return fail(400);
  const body = await req.json().catch(() => null);
  if (!body) return fail(400);
  const id = req.cookies.get("dispatch")?.value;
  const prev = uuid(id) ? await read(id) : undefined;
  if (body.action === "open") {
    if (prev) return view(prev);
    const res = view(initial());
    res.cookies.set("dispatch", await newDesk(), {
      httpOnly: true,
      sameSite: "strict",
      secure: req.nextUrl.protocol === "https:",
      maxAge: 86400,
      path: "/",
    });
    return res;
  }
  if (!prev || !id) return fail(401);
  if (prev.active || prev.revision !== body.revision) return fail(409);
  if (body.action === "pair")
    return NextResponse.json({ code: await pair(id) });
  const text = typeof body.speech === "string" ? body.speech.trim() : "";
  if (body.action !== "reset" && (!text || text.length > 400)) return fail(400);
  const start = Date.now();
  const d =
    body.action === "reset"
      ? { ...initial(), revision: prev.revision + 1 }
      : turn(prev, text);
  if (body.action !== "reset") d.ms = Date.now() - start;
  return (await save(id, prev.revision, d)) ? view(d) : fail(409);
}
