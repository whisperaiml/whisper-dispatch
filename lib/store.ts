import pg from "pg";
import { randomUUID, randomInt } from "node:crypto";
import { initial, type Desk } from "./dispatch";
const globalStore = globalThis as typeof globalThis & {
  whisperPool?: pg.Pool;
  whisperReady?: Promise<unknown>;
};
const url = process.env.DATABASE_URL;
export const pool = (globalStore.whisperPool ??= new pg.Pool({
  connectionString: url,
  max: 4,
  connectionTimeoutMillis: 6000,
  idleTimeoutMillis: 12000,
}));
export async function db(sql: string, values: unknown[] = []) {
  if (!url) throw Error("DATABASE_URL missing");
  globalStore.whisperReady ??= pool
    .query(
      `CREATE TABLE IF NOT EXISTS dispatch_desks(
 id uuid primary key, code text unique, code_until timestamptz, data jsonb not null, expires timestamptz not null default now()+ interval '24 hours',
 ticket uuid unique, call_sid text unique, session_key uuid unique, lease timestamptz);
 CREATE TABLE IF NOT EXISTS dispatch_calls(sid text primary key, created timestamptz default now());`,
    )
    .catch((e) => {
      delete globalStore.whisperReady;
      throw e;
    });
  await globalStore.whisperReady;
  return (await pool.query(sql, values)).rows;
}
export async function newDesk() {
  const id = randomUUID();
  await db("DELETE FROM dispatch_desks WHERE expires<now()");
  await db("INSERT INTO dispatch_desks(id,data) VALUES ($1,$2)", [
    id,
    initial(),
  ]);
  return id;
}
export async function read(id: string): Promise<Desk | undefined> {
  const [r] = await db(
    "SELECT data,lease>now() AS connected FROM dispatch_desks WHERE id=$1 AND expires>now()",
    [id],
  );
  if (!r) return;
  return { ...r.data, active: !!r.connected };
}
export async function save(
  id: string,
  rev: number,
  data: Desk,
  key: string | null = null,
) {
  const rows = await db(
    `UPDATE dispatch_desks SET data=$3, lease=case when $4::uuid is null then null else now()+interval '3 minutes' end
 WHERE id=$1 AND (data->>'revision')::int=$2 AND expires>now()
 AND (($4::uuid is null AND (lease is null or lease<=now())) OR (session_key=$4 AND lease>now())) RETURNING id`,
    [id, rev, data, key],
  );
  return !!rows.length;
}
export async function pair(id: string) {
  for (let i = 0; i < 4; i++) {
    const code = String(randomInt(10000000, 100000000));
    try {
      const rows = await db(
        "UPDATE dispatch_desks SET code=$2,code_until=now()+interval '10 minutes' WHERE id=$1 AND expires>now() AND (lease is null OR lease<=now()) RETURNING id",
        [id, code],
      );
      return rows.length ? code : null;
    } catch (e) {
      if ((e as { code: string }).code !== "23505") throw e;
    }
  }
  return null;
}
export async function claim(code: string, sid: string) {
  const ticket = randomUUID();
  const rows = await db(
    `WITH once AS (INSERT INTO dispatch_calls(sid) VALUES($1) ON CONFLICT DO NOTHING RETURNING sid)
 UPDATE dispatch_desks SET code=null,ticket=$2,call_sid=$1,session_key=null,lease=now()+interval '45 seconds',
 data=data || jsonb_build_object('offer',null,'selected',false,'revision',(data->>'revision')::int+1)
 WHERE code=$3 AND code_until>now() AND expires>now() AND EXISTS (SELECT 1 FROM once) RETURNING id`,
    [sid, ticket, code],
  );
  return rows.length ? ticket : null;
}
export async function connect(ticket: string, sid: string) {
  const key = randomUUID();
  const [r] = await db(
    "UPDATE dispatch_desks SET ticket=null,session_key=$3,lease=now()+interval '3 minutes' WHERE ticket=$1 AND call_sid=$2 AND lease>now() RETURNING data",
    [ticket, sid, key],
  );
  return r ? { key, data: { ...r.data, active: true } } : null;
}
export async function disconnect(key: string) {
  await db(
    `UPDATE dispatch_desks SET session_key=null,lease=null,data=data || jsonb_build_object('offer',null,'selected',false,'revision',(data->>'revision')::int+1) WHERE session_key=$1`,
    [key],
  );
}
export const uuid = (s: unknown): s is string =>
  typeof s === "string" &&
  /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(s);
