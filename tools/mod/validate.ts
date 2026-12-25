import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Env } from "../../lib/env.ts";

const config = mkdtempSync(join(tmpdir(), "sidecar-mod-validate-"));

try {
  const validate = spawnSync("claude", ["plugin", "validate", "."], {
    stdio: "inherit",
    env: Env.inherit({ CLAUDE_CONFIG_DIR: config }),
  });
  if (validate.error) {
    console.error("claude is not on the PATH, so the mod's load check cannot run.");
    process.exitCode = 1;
  } else process.exitCode = validate.status ?? 1;
} finally {
  rmSync(config, { recursive: true, force: true });
}
