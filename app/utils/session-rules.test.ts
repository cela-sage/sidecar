import assert from "node:assert/strict";
import { test } from "node:test";
import { SessionRules } from "./session-rules.ts";

const said = (check: Parameters<typeof SessionRules.answerOf>[0], mode = "Auto"): string => {
  const { before, rule = "", after = "" } = SessionRules.answerOf(check, mode);
  return `${before}${rule}${after}`;
};

test("the answer names the rule, its list and the file that holds it", () => {
  assert.equal(
    said({ answered: true, decision: "ask", rule: "Bash(git push:*)", place: "project" }),
    "It asks first, because Bash(git push:*) is in Ask, in Project.",
  );
  assert.equal(
    said({ answered: true, decision: "allow", rule: "Bash(git status:*)", place: "user" }),
    "It runs without asking, because Bash(git status:*) is in Allow, in All projects.",
  );
  assert.equal(
    said({ answered: true, decision: "deny", rule: "Bash(rm -rf:*)", place: "local" }),
    "It never runs, because Bash(rm -rf:*) is in Deny, in Only you.",
  );
});

test("a rule in no file, such as a grant for this session, says its list and stops", () => {
  assert.equal(
    said({ answered: true, decision: "allow", rule: "Bash(ls:*)" }),
    "It runs without asking, because Bash(ls:*) is in Allow.",
  );
});

test("with no rule the mode decides, whatever it decided", () => {
  assert.equal(said({ answered: true, decision: "ask" }), "No rule answers it, so Auto decides.");
  assert.equal(said({ answered: true, decision: "allow" }, "Default"), "No rule answers it, so Default decides.");
});

test("a session that never answers is told apart from a verdict", () => {
  assert.equal(SessionRules.answerOf({ answered: false }, "Auto").isQuiet, true);
});
