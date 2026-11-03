import assert from "node:assert/strict";
import {
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readlinkSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, test } from "node:test";
import { DefaultModel } from "./default-model.ts";

const SAVED = `{
  "permissions": {
    "allow": []
  },
  "model": "claude-sonnet-5-5",
  "modelSettings": {
    "model": "nested stays"
  },
  "hooks": {}
}
`;

let root: string;
let live: string;
let was: string | undefined;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "default-model-"));
  live = join(root, "settings.json");
  was = process.env.CLAUDE_CONFIG_DIR;
  process.env.CLAUDE_CONFIG_DIR = root;
});

afterEach(() => {
  if (was) process.env.CLAUDE_CONFIG_DIR = was;
  else delete process.env.CLAUDE_CONFIG_DIR;
  rmSync(root, { force: true, recursive: true });
});

test("only the model key comes back, with every other byte and the key's place kept", () => {
  writeFileSync(live, SAVED);
  DefaultModel.restore("claude-opus-5-5");
  assert.equal(readFileSync(live, "utf8"), SAVED.replace('"model": "claude-sonnet-5-5"', '"model": "claude-opus-5-5"'));
});

test("a settings file that links into Notes stays a link, and its target takes the write", () => {
  const target = join(root, "notes", "settings.json");
  mkdirSync(join(root, "notes"));
  writeFileSync(target, SAVED);
  symlinkSync(target, live);
  DefaultModel.restore("claude-opus-5-5");
  assert.ok(lstatSync(live).isSymbolicLink());
  assert.equal(readlinkSync(live), target);
  assert.match(readFileSync(target, "utf8"), /"model": "claude-opus-5-5"/);
});

test("no default before the pick means no default after it", () => {
  writeFileSync(live, SAVED);
  DefaultModel.restore();
  assert.equal(JSON.parse(readFileSync(live, "utf8")).model, undefined);
  assert.equal(JSON.parse(readFileSync(live, "utf8")).modelSettings.model, "nested stays");
});

test("a pick puts back the model and the effort together, saved per model or not, and other keys stay", () => {
  const before = {
    effortLevel: "xhigh",
    model: "opus",
    modelSettings: { "claude-opus-5-5": { effortLevel: "xhigh" } },
  };
  writeFileSync(
    live,
    JSON.stringify({
      hooks: {},
      effortLevel: "low",
      model: "sonnet",
      modelSettings: { "claude-opus-5-5": { effortLevel: "low" } },
    }),
  );
  DefaultModel.putBack(before);
  assert.deepEqual(JSON.parse(readFileSync(live, "utf8")), { hooks: {}, ...before });
});

test("what a pick has to put back is read from the file, and only those keys", () => {
  writeFileSync(live, SAVED);
  assert.deepEqual(DefaultModel.held(), {
    effortLevel: undefined,
    model: "claude-sonnet-5-5",
    modelSettings: { model: "nested stays" },
  });
});

test("nothing saved before the pick means nothing saved after it", () => {
  writeFileSync(
    live,
    JSON.stringify({ hooks: {}, model: "opus", modelSettings: { "claude-opus-5-5": { effortLevel: "low" } } }),
  );
  DefaultModel.putBack({});
  assert.deepEqual(JSON.parse(readFileSync(live, "utf8")), { hooks: {} });
});

test("a file it cannot read is left alone", () => {
  writeFileSync(live, "{ not json");
  assert.throws(() => DefaultModel.restore("claude-opus-5-5"));
  assert.equal(readFileSync(live, "utf8"), "{ not json");
});
