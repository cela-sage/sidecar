import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const HERE = dirname(fileURLToPath(import.meta.url))

function restore(key: string, had: boolean, was: string | undefined): void {
  if (had) process.env[key] = was ?? ""
  else delete process.env[key]
}

export function useFixtures(): () => void {
  // `in` rather than a truth test: an env var set to "" must restore as "", not as unset.
  const hadConfig = "CLAUDE_CONFIG_DIR" in process.env
  const hadBin = "CLAUDE_BIN" in process.env
  const prevConfig = process.env.CLAUDE_CONFIG_DIR
  const prevBin = process.env.CLAUDE_BIN
  process.env.CLAUDE_CONFIG_DIR = join(HERE, "config")
  // Points at nothing, so the job list takes the on-disk path a machine without the CLI would.
  process.env.CLAUDE_BIN = join(HERE, "no-such-claude")
  return () => {
    restore("CLAUDE_CONFIG_DIR", hadConfig, prevConfig)
    restore("CLAUDE_BIN", hadBin, prevBin)
  }
}

// Its own config root, so a session added for the receipts tests cannot shift the session list
// the other suites assert on.
export function useReceiptFixtures(root = join(HERE, "receipts")): () => void {
  const had = "CLAUDE_CONFIG_DIR" in process.env
  const was = process.env.CLAUDE_CONFIG_DIR
  process.env.CLAUDE_CONFIG_DIR = root
  return () => restore("CLAUDE_CONFIG_DIR", had, was)
}

export const FIXTURES_DIR = HERE
export const RECEIPTS_DIR = join(HERE, "receipts")
export const ALPHA_ID = "aaaaaaaa-1111-2222-3333-444444444444"
export const BETA_ID = "bbbbbbbb-2222-3333-4444-555555555555"
export const DELTA_KEY = "dddddddd"
export const FIRST_TURN_ID = "ffffffff-5555-6666-7777-888888888888";
export const FIRST_TURN_KEY = "ffffffff";
export const FIRST_TURN_PROMPT = "This is the workstream delta, so title yourself with that slug.";
export const FIRST_TURN_TITLE = "[Cela] IC delta first turn";

// A first turn lists the first prompt as its name, with its title further back than the tail window reads.
export function useFirstTurn(): () => void {
  const root = mkdtempSync(join(tmpdir(), "sidecar-first-turn-"));
  const put = (path: string, rows: object[]): void => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), rows.map((row) => `${JSON.stringify(row)}\n`).join(""));
  };
  put(`sessions/${process.pid}.json`, [
    { pid: process.pid, sessionId: FIRST_TURN_ID, cwd: "/tmp/delta", name: FIRST_TURN_PROMPT },
  ]);
  put(`jobs/${FIRST_TURN_KEY}/state.json`, [
    { sessionId: FIRST_TURN_ID, name: FIRST_TURN_PROMPT, cwd: "/tmp/delta", state: "working" },
  ]);
  put(`projects/-tmp-delta/${FIRST_TURN_ID}.jsonl`, [
    { type: "user", cwd: "/tmp/delta", sessionId: FIRST_TURN_ID },
    { type: "custom-title", customTitle: FIRST_TURN_TITLE, sessionId: FIRST_TURN_ID },
    { type: "assistant", note: "x".repeat(300_000) },
  ]);
  const restore = useReceiptFixtures(root);
  return () => {
    restore();
    rmSync(root, { recursive: true, force: true });
  };
}
