import assert from "node:assert/strict";
import { lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, test } from "node:test";
import { Rules } from "./rules.ts";

let root: string;
let cwd: string;
let user: string;
let local: string;
let was: string | undefined;

const read = (path: string): { permissions?: Record<string, string[]>; model?: string } =>
  JSON.parse(readFileSync(path, "utf8"));

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "rules-"));
  cwd = join(root, "work");
  mkdirSync(cwd);
  user = join(root, "settings.json");
  local = join(cwd, ".claude", "settings.local.json");
  was = process.env.CLAUDE_CONFIG_DIR;
  process.env.CLAUDE_CONFIG_DIR = root;
});

afterEach(() => {
  if (was) process.env.CLAUDE_CONFIG_DIR = was;
  else delete process.env.CLAUDE_CONFIG_DIR;
  rmSync(root, { force: true, recursive: true });
});

test("a rule makes its folder and its file, and lists under where it was saved", () => {
  Rules.add({ cwd, list: "ask", place: "local", rule: "Bash(git push:*)" });
  assert.deepEqual(read(local).permissions, { ask: ["Bash(git push:*)"] });
  assert.deepEqual(
    Rules.of(cwd).filter((one) => one.place !== "managed"),
    [{ list: "ask", place: "local", rule: "Bash(git push:*)" }],
  );
});

test("every other key keeps its place, and the same rule twice stays one", () => {
  writeFileSync(user, `{\n  "permissions": {\n    "defaultMode": "auto"\n  },\n  "model": "opus"\n}\n`);
  Rules.add({ cwd, list: "deny", place: "user", rule: "Bash(rm -rf:*)" });
  Rules.add({ cwd, list: "deny", place: "user", rule: "Bash(rm -rf:*)" });
  assert.equal(
    readFileSync(user, "utf8"),
    `{\n  "permissions": {\n    "defaultMode": "auto",\n    "deny": [\n      "Bash(rm -rf:*)"\n    ]\n  },\n  "model": "opus"\n}\n`,
  );
});

test("a settings file that links into Notes stays a link", () => {
  const target = join(root, "notes.json");
  writeFileSync(target, "{}\n");
  symlinkSync(target, user);
  Rules.add({ cwd, list: "allow", place: "user", rule: "Read" });
  assert.ok(lstatSync(user).isSymbolicLink());
  assert.deepEqual(read(target).permissions, { allow: ["Read"] });
});

test("taking one out says where it stood, so an undo puts it back there", () => {
  for (const rule of ["Read", "Bash(ls:*)", "Glob"]) Rules.add({ cwd, list: "allow", place: "local", rule });
  const at = Rules.remove({ cwd, list: "allow", place: "local", rule: "Bash(ls:*)" });
  assert.equal(at, 1);
  assert.deepEqual(read(local).permissions?.allow, ["Read", "Glob"]);
  Rules.add({ cwd, list: "allow", place: "local", rule: "Bash(ls:*)", at });
  assert.deepEqual(read(local).permissions?.allow, ["Read", "Bash(ls:*)", "Glob"]);
});

test("taking out the last one leaves no empty list, and other permissions stay", () => {
  writeFileSync(user, JSON.stringify({ permissions: { allow: ["Read"], defaultMode: "auto" }, model: "opus" }));
  Rules.remove({ cwd, list: "allow", place: "user", rule: "Read" });
  assert.deepEqual(read(user), { permissions: { defaultMode: "auto" }, model: "opus" });
  writeFileSync(user, JSON.stringify({ permissions: { allow: ["Read"] }, model: "opus" }));
  Rules.remove({ cwd, list: "allow", place: "user", rule: "Read" });
  assert.deepEqual(read(user), { model: "opus" });
});

test("a file that doesn't parse is left alone, and lists nothing", () => {
  writeFileSync(user, "{ not json");
  assert.throws(() => Rules.add({ cwd, list: "allow", place: "user", rule: "Read" }));
  assert.equal(readFileSync(user, "utf8"), "{ not json");
  assert.deepEqual(
    Rules.of(cwd).filter((one) => one.place === "user"),
    [],
  );
});
