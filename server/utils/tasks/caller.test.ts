import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import {
  FIRST_TURN_ID,
  FIRST_TURN_KEY,
  FIRST_TURN_TITLE,
  useFirstTurn,
  useFixtures,
} from "../sessions/__fixtures__/env.ts";
import { TaskCaller } from "./caller.ts";

let restore: () => void;

before(() => {
  restore = useFixtures();
});

after(() => restore());

test("a first turn that Claude Code lists by its first prompt still acts under the role in its title", () => {
  const done = useFirstTurn();
  try {
    assert.deepEqual(TaskCaller.of(FIRST_TURN_ID), { who: "IC", from: FIRST_TURN_TITLE, key: FIRST_TURN_KEY });
    assert.equal(TaskCaller.keyByTitle(FIRST_TURN_TITLE), FIRST_TURN_KEY);
    assert.deepEqual(TaskCaller.author(FIRST_TURN_ID), { by: FIRST_TURN_KEY, who: "IC" });
  } finally {
    done();
  }
});

test("no session is the user, and a session nothing knows is refused so it never lands as him", () => {
  assert.deepEqual(TaskCaller.author(""), { by: "YOU", who: "YOU" });
  assert.throws(() => TaskCaller.author("ffffffff-0000-4000-8000-000000000000"), /knows no conversation ffffffff/);
});
