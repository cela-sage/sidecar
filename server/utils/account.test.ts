import assert from "node:assert/strict";
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { read } from "../../lib/sidecar/events.ts";
import { Account } from "./account.ts";

let dir = "";
const fake = (body: string): void => {
  const path = join(dir, "claude");
  writeFileSync(path, `#!/bin/sh\n${body}\n`);
  chmodSync(path, 0o755);
  process.env.CLAUDE_BIN = path;
};
const changes = (): unknown[] =>
  read()
    .events.filter((one) => one.topic === "account.changed")
    .map((one) => one.data);
const settled = async (count: number): Promise<void> => {
  for (let tries = 0; tries < 100 && changes().length < count; tries += 1) await sleep(50);
};

before(() => {
  dir = mkdtempSync(join(tmpdir(), "sidecar-account-"));
  process.env.CLAUDE_CONFIG_DIR = dir;
});
after(() => {
  delete process.env.CLAUDE_BIN;
  delete process.env.CLAUDE_CONFIG_DIR;
  rmSync(dir, { recursive: true, force: true });
});

test("a login that lands says so, one that fails says why, and a newer one replaces a waiting one", async () => {
  fake(`printf '%s\\n' "$@" > "${dir}/argv"`);
  Account.login("console");
  await settled(1);
  assert.deepEqual(changes(), [{ kind: "signed-in" }]);

  fake("echo no browser here >&2; exit 1");
  Account.login("claudeai");
  await settled(2);
  assert.deepEqual(changes().at(-1), { kind: "failed", reason: "no browser here" });

  fake("sleep 30");
  Account.login("claudeai");
  fake("exit 0");
  Account.login("claudeai");
  await settled(3);
  await sleep(200);
  assert.deepEqual(changes().at(-1), { kind: "signed-in" });
  assert.equal(changes().length, 3, "the replaced login reports nothing");
});

test("a logout stops a login still waiting, and says when it is done", async () => {
  fake("sleep 30");
  Account.login("claudeai");
  fake("exit 0");
  await Account.logout();
  await sleep(200);
  assert.deepEqual(changes().at(-1), { kind: "signed-out" });

  fake("exit 3");
  await assert.rejects(Account.logout());
});
