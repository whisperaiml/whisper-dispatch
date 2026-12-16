import { randomUUID, randomInt } from "node:crypto";
import { db } from "../store";
import type { Trip } from "./catalog";
export type Phase =
  | "queued"
  | "hotel_call"
  | "verified"
  | "unavailable"
  | "callback"
  | "approved"
  | "declined"
  | "failed";
export type Event = { at: string; label: string };
export type Job = {
  id: string;
  desk: string;
  profile: Trip;
  phase: Phase;
  quote: number | null;
  room: boolean;
  parking: boolean;
  driver: string;
  code: string;
  events: Event[];
  hotel_sid: string | null;
  callback_sid: string | null;
  sms: string | null;
  sim: boolean;
  created: string;
};
const init = () =>
  db(`CREATE TABLE IF NOT EXISTS truck_jobs(id uuid primary key,desk uuid unique references dispatch_desks(id) on delete cascade,profile jsonb not null,phase text not null,quote integer,room boolean default false,parking boolean default false,driver text not null,code text not null unique,events jsonb not null,hotel_sid text,callback_sid text,sms text,sim boolean not null,created timestamptz default now());
 CREATE INDEX IF NOT EXISTS truck_jobs_desk ON truck_jobs(desk);
 CREATE TABLE IF NOT EXISTS truck_origins(desk uuid primary key references dispatch_desks(id) on delete cascade,caller text not null);`);
let initialized: ReturnType<typeof init> | undefined;
export async function tables() {
  try {
    await (initialized ??= init());
  } catch (e) {
    initialized = undefined;
    throw e;
  }
}
export const event = (label: string) =>
  JSON.stringify([{ at: new Date().toISOString(), label }]);
export async function setCaller(desk: string, caller: string) {
  await tables();
  await db(
    "insert into truck_origins values($1,$2) on conflict(desk) do update set caller=EXCLUDED.caller",
    [desk, caller],
  );
}
export async function latest(desk: string): Promise<Job | undefined> {
  await tables();
  return (
    await db(
      "select * from truck_jobs where desk=$1 order by created desc limit 1",
      [desk],
    )
  )[0] as Job;
}
export async function job(id: string): Promise<Job | undefined> {
  await tables();
  return (await db("select * from truck_jobs where id=$1", [id]))[0] as Job;
}
export async function createJob(desk: string, t: Trip, sim: boolean) {
  await tables();
  const prior = await latest(desk);
  if (prior) return prior;
  const driver = sim
    ? "browser"
    : (await db("select caller from truck_origins where desk=$1", [desk]))[0]
        ?.caller;
  const allowed = sim || /^\+1\d{10}$/.test(driver || "");
  const throttled =
    !sim &&
    Number(
      (
        await db(
          "select count(*) n from truck_jobs where driver=$1 and created>now()-interval '1 hour' and not sim",
          [driver || ""],
        )
      )[0].n,
    ) >= 4;
  const phase = allowed && !throttled ? "queued" : "failed";
  const msg = throttled
    ? "Demo call limit reached for this number"
    : !allowed
      ? "Callback unavailable for this caller ID"
      : "Driver approved front-desk call and callback";
  const [r] = await db(
    `insert into truck_jobs(id,desk,profile,phase,driver,code,events,sim) values($1,$2,$3,$4,$5,$6,$7,$8) on conflict(desk) do nothing returning *`,
    [
      randomUUID(),
      desk,
      t,
      phase,
      driver || "",
      String(randomInt(10000000, 100000000)),
      event(msg),
      sim,
    ],
  );
  return (r ?? (await latest(desk))) as Job;
}
export async function transition(
  id: string,
  from: Phase[],
  to: Phase,
  label: string,
  add: { quote?: number; room?: boolean; parking?: boolean } = {},
): Promise<Job | undefined> {
  const [r] = await db(
    `update truck_jobs set phase=$3,events=events||$4::jsonb,quote=coalesce($5,quote),room=coalesce($6,room),parking=coalesce($7,parking) where id=$1 and phase=any($2::text[]) returning *`,
    [
      id,
      from,
      to,
      event(label),
      add.quote ?? null,
      add.room ?? null,
      add.parking ?? null,
    ],
  );
  return r as Job | undefined;
}
export function publicJob(j: Job | undefined) {
  return j
    ? {
        id: j.id.slice(0, 8),
        phase: j.phase,
        quote: j.quote,
        room: j.room,
        parking: j.parking,
        events: j.events,
        sim: j.sim,
        sms: j.sms,
        profile: j.profile,
      }
    : null;
}
