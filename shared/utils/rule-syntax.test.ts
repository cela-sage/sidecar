import assert from "node:assert/strict";
import { test } from "node:test";
import { RuleSyntax } from "./rule-syntax.ts";

test("every form of rule Claude Code takes passes", () => {
  for (const rule of [
    "Read",
    "Bash(git status:*)",
    "Read(~/Notes/**)",
    "WebFetch(domain:github.com)",
    "mcp__claude_ai_Gmail__send_message",
    "mcp__claude-in-chrome",
  ])
    assert.equal(RuleSyntax.problemOf(rule), undefined);
});

test("the field says what is wrong, and only that", () => {
  assert.equal(RuleSyntax.problemOf("Bash(git push:*"), "Close the bracket, as in Bash(git push:*).");
  assert.equal(RuleSyntax.problemOf("git push"), "Start with the tool, as in Bash(git push:*).");
});
