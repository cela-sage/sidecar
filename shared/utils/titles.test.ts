import assert from "node:assert/strict";
import { test } from "node:test";
import { Titles } from "./titles.ts";

test("a role title belongs to the task its slug or its ticket names, and an own title belongs to none", () => {
  const owns = (name: string, slug: string): boolean => {
    const title = Titles.parse(name);
    return !!title && Titles.belongsTo(title, slug);
  };
  assert.equal(owns("[Cela] IC sidecar-task-board follower", "sidecar-task-board"), true);
  assert.equal(owns("[Cela] SL sidecar-task-board design", "sidecar-task-board"), true);
  assert.equal(owns("[Acme] ACME-222 IC rebase", "acme-222"), true);
  assert.equal(owns("[Cela] IC sidecar-task-board follower", "follower"), false);
  assert.equal(owns("[Acme] ACME-506 Database migration", "acme-506"), false);
  assert.equal(Titles.parse("no brackets here"), undefined);
  assert.equal(Titles.parse("[Cela] IC sidecar-task-board DL handoff")?.role, "IC");
});

test("a conversation dropped on a task becomes its Individual Contributor, keeping the deadline and, in the same project, the ticket", () => {
  const lead = (was: string, token = "Cela"): string => Titles.asLead({ was, token, slug: "sidecar-tasks-face" });
  assert.equal(lead("[Cela] sidecar macOS zoom"), "[Cela] IC sidecar-tasks-face sidecar macOS zoom");
  assert.equal(
    lead("[Acme] Oct 5 ACME-222 rebase and acme-ui bump", "Acme"),
    "[Acme] Oct 5 ACME-222 IC sidecar-tasks-face rebase and acme-ui bump",
  );
  assert.equal(lead("[Acme] ACME-222 rebase and acme-ui bump"), "[Cela] IC sidecar-tasks-face rebase and acme-ui bump");
  assert.equal(
    lead("Sep 30 — Sample deadline", "me"),
    "[me] Sep 30 IC sidecar-tasks-face Sample deadline",
  );
  assert.equal(lead("[Ops] SL rollout-plan review"), "[Cela] IC sidecar-tasks-face review");
  assert.equal(lead("[Ops] DL rollout-plan review"), "[Cela] IC sidecar-tasks-face rollout-plan review");
  assert.equal(lead("Notes"), "[Cela] IC sidecar-tasks-face Notes");
  const title = Titles.parse(lead("[Cela] sidecar DL review"));
  assert.equal(title?.role, "IC");
  assert.equal(!!title && Titles.belongsTo(title, "sidecar-tasks-face"), true);
});

test("a title's subject is the first five words of a text that carry a letter or a number", () => {
  assert.equal(Titles.subjectOf("- fix a\n- fix b and the rest"), "fix a fix b and");
  assert.equal(Titles.subjectOf("  "), "");
});

test("a Solution Lead takes the same title, with its own role", () => {
  const made = Titles.asLead({ was: "design the board", token: "Cela", slug: "board", role: "SL" });
  assert.equal(made, "[Cela] SL board design the board");
  const title = Titles.parse(made);
  assert.equal(title?.role, "SL");
  assert.equal(!!title && Titles.belongsTo(title, "board"), true);
});

test("a conversation dropped on a project takes its token, losing a role it had and a ticket from elsewhere", () => {
  const into = (was: string, token = "Acme"): string => Titles.inProject({ was, token });
  assert.equal(into("[Cela] dark mode island visibility"), "[Acme] dark mode island visibility");
  assert.equal(into("[Acme] Oct 5 ACME-222 rebase and acme-ui bump"), "[Acme] Oct 5 ACME-222 rebase and acme-ui bump");
  assert.equal(into("Sep 30 — Sample deadline", "me"), "[me] Sep 30 Sample deadline");
  assert.equal(into("[Ops] IC rollout-plan review"), "[Acme] review");
});
