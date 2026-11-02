import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { Lock } from "./lock.ts";

const root = mkdtempSync(join(tmpdir(), "lock-"));

after(() => rmSync(root, { recursive: true, force: true }));

test("a second holder waits for the first, never overlaps it, and says that it waited", async () => {
  const file = join(root, "together");
  const events: string[] = [];
  const said: number[] = [];
  const work = (name: string) => async (): Promise<string> => {
    events.push(`${name} in`);
    await sleep(1200);
    events.push(`${name} out`);
    return name;
  };
  const first = Lock.around({ file, run: work("first"), waited: (seconds) => said.push(seconds) });
  await sleep(100);
  const second = Lock.around({ file, run: work("second"), waited: (seconds) => said.push(seconds) });
  assert.deepEqual(await Promise.all([first, second]), ["first", "second"]);
  assert.deepEqual(events, ["first in", "first out", "second in", "second out"]);
  assert.equal(said.length, 1);
  assert.ok((said[0] ?? 0) >= 1);
});

test("a holder that fails still lets go, and one out of patience gives up as held", async () => {
  const file = join(root, "alone");
  const noop = (): void => {};
  await assert.rejects(Lock.around({ file, run: () => Promise.reject(new Error("broke")), waited: noop }), /broke/);
  const long = Lock.around({ file, run: () => sleep(1500), waited: noop });
  await sleep(100);
  const late = Lock.around({ file, run: () => Promise.resolve(), waited: noop, patienceSeconds: 0 });
  await assert.rejects(late, (error) => Lock.isHeld(error));
  await long;
});
