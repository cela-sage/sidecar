import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { Resumable } from "./resumable.ts";

const HERE = "11111111";
const SHORT = "22222222";
const PAGE_WORDS = "33333333";
const HEADLESS = "44444444";

const idOf = (key: string): string => `${key}-0000-4000-8000-000000000000`;
const said = (content: string): object => ({ type: "user", cwd: "/work", message: { role: "user", content } });
const answer = { type: "assistant", message: { role: "assistant", model: "claude-opus-5-5", content: [{ type: "text", text: "done" }] } };
const blob = { type: "api-request-blob", message: "x".repeat(300 * 1024) };
const setup = { type: "attachment", attachment: "y".repeat(20 * 1024) };
const notes = [{ type: "system" }, { type: "last-prompt", lastPrompt: "" }];

let dir = "";

const conversation = (key: string, rows: object[]): void =>
  writeFileSync(join(dir, "projects", "-work", `${idOf(key)}.jsonl`), `${rows.map((one) => JSON.stringify(one)).join("\n")}\n`);

before(() => {
  dir = mkdtempSync(join(tmpdir(), "sidecar-resumable-"));
  process.env.CLAUDE_CONFIG_DIR = dir;
  mkdirSync(join(dir, "projects", "-work"), { recursive: true });
  conversation(HERE, [said("the one I am in"), answer]);
  conversation(SHORT, [{ type: "custom-title", customTitle: "A short real one" }, setup, said("one prompt"), answer, blob, ...notes]);
  conversation(PAGE_WORDS, [
    { type: "custom-title", customTitle: "Typed in the page" },
    { ...said("words from the sidecar page"), isMeta: true, origin: { kind: "peer", plugin: "sidecar-page" } },
    { ...said("a note from an agent"), isMeta: true, origin: { kind: "peer", plugin: "sidecar-channel" } },
    answer,
  ]);
  conversation(HEADLESS, [{ ...said("from the sdk"), entrypoint: "sdk-cli" }, answer, blob, ...notes]);
});

after(() => {
  delete process.env.CLAUDE_CONFIG_DIR;
  rmSync(dir, { recursive: true, force: true });
});

const titles = async (query = ""): Promise<string[]> =>
  (await Resumable.list({ key: HERE, scope: "all", query })).rows.map((one) => one.title);

test("a turn sitting before a row that outgrows the tail still counts", async () => {
  assert.ok((await titles()).includes("A short real one"), JSON.stringify(await titles()));
});

test("a headless conversation stays out, whatever sits in its tail", async () => {
  assert.ok(!(await titles()).some((one) => one.includes("from the sdk")));
});

test("words he typed in the page are found as a prompt, and an agent's note isn't", async () => {
  assert.deepEqual(await titles("words from the sidecar page"), ["Typed in the page"]);
  assert.deepEqual(await titles("a note from an agent"), []);
});
