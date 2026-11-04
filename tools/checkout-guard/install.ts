import { execFileSync } from "node:child_process";
import { chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const MARK = "# sidecar-checkout-guard";
const SOURCE = join(dirname(fileURLToPath(import.meta.url)), "reference-transaction");

const { values } = parseArgs({
  options: {
    repo: { type: "string" },
    check: { type: "boolean", default: false },
    remove: { type: "boolean", default: false },
  },
});

const repo = values.repo ?? process.cwd();
const target = execFileSync(
  "git",
  ["-C", repo, "rev-parse", "--path-format=absolute", "--git-path", "hooks/reference-transaction"],
  {
    encoding: "utf8",
  },
).trim();
const ours = (): boolean => existsSync(target) && readFileSync(target, "utf8").includes(MARK);

if (values.check) {
  const same = ours() && readFileSync(target, "utf8") === readFileSync(SOURCE, "utf8");
  console.log(same ? `the guard is installed at ${target}` : `the guard is not installed at ${target}`);
  process.exit(same ? 0 : 1);
}

if (values.remove) {
  if (ours()) rmSync(target);
  console.log(`no guard at ${target}`);
  process.exit(0);
}

if (existsSync(target) && !ours()) {
  console.error(`${target} is another reference-transaction hook, so it is left alone`);
  process.exit(1);
}
mkdirSync(dirname(target), { recursive: true });
copyFileSync(SOURCE, target);
chmodSync(target, 0o755);
console.log(`the guard is installed at ${target}`);
