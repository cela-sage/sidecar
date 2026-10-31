import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { Roles } from "./roles.ts";

const home = realpathSync(mkdtempSync(join(tmpdir(), "roles-")));
const log = join(home, "start.log");
const was = { ...process.env };
const FAKE = join(dirname(fileURLToPath(import.meta.url)), "__fixtures__", "starting-claude.ts");

const started = (): string[][] =>
  readFileSync(log, "utf8")
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line).args);

before(() => {
  Object.assign(process.env, { CLAUDE_CONFIG_DIR: home, CLAUDE_BIN: FAKE, START_LOG: log });
});

after(() => {
  process.env = was;
});

test("a launch names the agent, the model and the effort, and a prompt opening with a dash comes after --", async () => {
  const ran = await Roles.launch({
    agent: "individual-contributor",
    cwd: home,
    prompt: "- fix a\n- fix b",
    by: "YOU",
    name: "[Cela] IC board fix",
    model: "sonnet",
    effort: "xhigh",
  });
  assert.deepEqual(ran, { key: "aabbccdd" });
  assert.deepEqual(started().at(-1), [
    ...["--bg", "--agent", "individual-contributor", "--name", "[Cela] IC board fix"],
    ...["--model", "sonnet", "--effort", "xhigh", "--", "- fix a\n- fix b"],
  ]);
});

test("a launch with no agent starts a plain conversation", async () => {
  await Roles.launch({ cwd: home, prompt: "look at the login", by: "YOU" });
  assert.deepEqual(started().at(-1), ["--bg", "--", "look at the login"]);
});
