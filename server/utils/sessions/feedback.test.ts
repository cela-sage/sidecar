import assert from "node:assert/strict";
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { Feedback } from "./feedback.ts";

const home = mkdtempSync(join(tmpdir(), "sidecar-feedback-"));
const heard = join(home, "heard");
const fake = join(home, "claude");
const before = process.env.CLAUDE_BIN;

const answering = (response: string): void => {
  writeFileSync(
    fake,
    `#!/bin/sh\necho "$*" > "${heard}.args"\nread -r line\necho "$line" > "${heard}"\nprintf '%s\\n' '{"type":"system"}' '${response}'\nsleep 30\n`,
  );
  chmodSync(fake, 0o755);
  process.env.CLAUDE_BIN = fake;
};

after(() => {
  if (before) process.env.CLAUDE_BIN = before;
  else delete process.env.CLAUDE_BIN;
  rmSync(home, { recursive: true, force: true });
});

test("a sent report gives its id, carrying the words and nothing of the person's setup", async () => {
  answering('{"type":"control_response","response":{"subtype":"success","request_id":"sidecar-feedback","response":{"feedback_id":"7f3a91c0"}}}');
  assert.deepEqual(await Feedback.send("the dock lost its scroll"), { id: "7f3a91c0" });
  const { request } = JSON.parse(readFileSync(heard, "utf8")) as { request: object };
  assert.deepEqual(request, { subtype: "submit_feedback", description: "the dock lost its scroll" });
  assert.match(readFileSync(`${heard}.args`, "utf8"), /--safe-mode/);
});

test("a report the engine refuses gives its reason", async () => {
  answering('{"type":"control_response","response":{"subtype":"success","request_id":"sidecar-feedback","response":{"feedback_id":null,"unavailable_reason":"/feedback requires Anthropic credentials"}}}');
  assert.deepEqual(await Feedback.send("words"), { deny: "/feedback requires Anthropic credentials" });
});

test("a process that ends without answering says so", async () => {
  writeFileSync(fake, "#!/bin/sh\nexit 0\n");
  chmodSync(fake, 0o755);
  assert.deepEqual(await Feedback.send("words"), { deny: "Claude Code did not answer" });
});

test("a process that ends before it reads a long message says so too", async () => {
  writeFileSync(fake, "#!/bin/sh\nexit 0\n");
  chmodSync(fake, 0o755);
  assert.deepEqual(await Feedback.send("words ".repeat(1_000_000)), { deny: "Claude Code did not answer" });
});
