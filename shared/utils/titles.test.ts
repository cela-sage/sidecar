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
  assert.equal(Titles.parse("[Cela] TL sidecar-task-board PL handoff")?.role, "TL");
});

test("a conversation dropped on a task becomes its Task Lead, keeping the deadline and, in the same project, the ticket", () => {
  const lead = (was: string, token = "Cela"): string => Titles.asLead({ was, token, slug: "sidecar-tasks-face" });
  assert.equal(lead("[Cela] sidecar macOS zoom"), "[Cela] TL sidecar-tasks-face sidecar macOS zoom");
  assert.equal(
    lead("[AC] Oct 5 PR-222 rebase and ac-ui bump", "AC"),
    "[AC] Oct 5 PR-222 TL sidecar-tasks-face rebase and ac-ui bump",
  );
  assert.equal(lead("[AC] PR-222 rebase and ac-ui bump"), "[Cela] TL sidecar-tasks-face rebase and ac-ui bump");
  assert.equal(
    lead("Sep 30 — Sample deadline", "solo"),
    "[solo] Sep 30 TL sidecar-tasks-face Sample deadline",
  );
  assert.equal(lead("[Ops] PL rollout-plan review"), "[Cela] TL sidecar-tasks-face review");
  assert.equal(lead("Notes"), "[Cela] TL sidecar-tasks-face Notes");
  const title = Titles.parse(lead("[Cela] sidecar PL review"));
  assert.equal(title?.role, "TL");
  assert.equal(!!title && Titles.belongsTo(title, "sidecar-tasks-face"), true);
});

test("a conversation dropped on a project takes its token, losing a role it had and a ticket from elsewhere", () => {
  const into = (was: string, token = "AC"): string => Titles.inProject({ was, token });
  assert.equal(into("[Cela] dark mode island visibility"), "[AC] dark mode island visibility");
  assert.equal(into("[AC] Oct 5 PR-222 rebase and ac-ui bump"), "[AC] Oct 5 PR-222 rebase and ac-ui bump");
  assert.equal(into("Sep 30 — Sample deadline", "solo"), "[solo] Sep 30 Sample deadline");
  assert.equal(into("[Ops] TL rollout-plan review"), "[AC] review");
});
