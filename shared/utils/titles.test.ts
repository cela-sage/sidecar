import assert from "node:assert/strict";
import { test } from "node:test";
import { Titles } from "./titles.ts";

test("a role title belongs to the task its slug or its ticket names, and an own title belongs to none", () => {
  const owns = (name: string, slug: string): boolean => {
    const title = Titles.parse(name);
    return !!title && Titles.belongsTo(title, slug);
  };
  assert.equal(owns("[Cela] TL sidecar-task-board follower", "sidecar-task-board"), true);
  assert.equal(owns("[Cela] PL sidecar-task-board plan", "sidecar-task-board"), true);
  assert.equal(owns("[AC] PR-222 TL rebase", "pr-222"), true);
  assert.equal(owns("[Cela] TL sidecar-task-board follower", "follower"), false);
  assert.equal(owns("[AC] PR-506 Database migration", "pr-506"), false);
  assert.equal(Titles.parse("no brackets here"), undefined);
});
