import test from "node:test";
import assert from "node:assert/strict";
import {
  newDesk,
  read,
  save,
  pair,
  claim,
  connect,
  disconnect,
  pool,
} from "../lib/store";
import { example, turn } from "../lib/dispatch";
import { randomUUID } from "node:crypto";
test(
  "isolated Neon sessions, stale updates, duplicate setup, disconnect and callback",
  { skip: !process.env.DATABASE_URL },
  async () => {
    try {
      const a = await newDesk(),
        b = await newDesk(),
        d = (await read(a))!;
      const next = turn(d, example[0]);
      assert.deepEqual(
        (await Promise.all([save(a, 0, next), save(a, 0, next)])).sort(),
        [false, true],
      );
      assert.equal((await read(b))!.offer, null);
      const sid = "CA" + randomUUID().replaceAll("-", "");
      const code = (await pair(a))!;
      const ticket = (await claim(code, sid))!;
      assert.ok(ticket);
      assert.equal(await claim(code, sid), null);
      assert.equal(await connect(ticket, "CAother"), null);
      const session = await connect(ticket, sid);
      assert.ok(session);
      assert.equal(await connect(ticket, sid), null);
      assert.equal(session.data.offer, null);
      assert.equal(await save(a, session.data.revision, next), false);
      const proposed = turn(session.data, example[0]);
      assert.ok(await save(a, session.data.revision, proposed, session.key));
      await disconnect(session.key);
      assert.equal((await read(a))!.offer, null);
      assert.equal(
        await save(a, proposed.revision, turn(proposed, "yes"), session.key),
        false,
      );
    } finally {
      await pool.end();
    }
  },
);
