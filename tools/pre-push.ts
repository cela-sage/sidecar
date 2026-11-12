import { execFileSync, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

const changed = execFileSync("git", ["diff", "--name-only", "--diff-filter=d", "origin/main...HEAD"], {
  encoding: "utf8",
})
  .split("\n")
  .filter((file) => /\.(ts|tsx|mts|vue)$/.test(file) && existsSync(file));

if (changed.length) {
  const lint = spawnSync(
    "pnpm",
    ["exec", "eslint", "--pass-on-unpruned-suppressions", "--no-warn-ignored", ...changed],
    {
      stdio: "inherit",
    },
  );
  process.exitCode = lint.status ?? 1;
}
