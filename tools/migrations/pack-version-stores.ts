import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";

interface Shape {
  head: string;
  commits: string;
  objects: number;
  fsck: string;
}

const { values } = parseArgs({
  options: {
    home: { type: "string" },
    dry: { type: "boolean", default: false },
  },
});

const expand = (path: string): string => (path.startsWith("~/") ? join(homedir(), path.slice(2)) : path);
const home = expand(values.home ?? join(process.env.CLAUDE_CONFIG_DIR || join(homedir(), ".claude"), "sidecar"));
const stores = join(home, "versions");

const git = (tree: string, args: string[]): { out: string; ok: boolean } => {
  const run = spawnSync("git", args, { cwd: tree, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
  return { out: run.stdout.trim(), ok: run.status === 0 };
};

const kilobytes = (path: string): number =>
  Number(spawnSync("du", ["-sk", path], { encoding: "utf8" }).stdout.split("\t")[0]);

const shapeOf = (tree: string): Shape => {
  const fsck = git(tree, ["fsck", "--full", "--no-dangling"]);
  return {
    head: git(tree, ["rev-parse", "-q", "--verify", "HEAD"]).out,
    commits: git(tree, ["rev-list", "--count", "--all"]).out,
    objects: git(tree, ["rev-list", "--objects", "--all"]).out.split("\n").length,
    fsck: fsck.ok ? "ok" : `failed: ${fsck.out.split("\n")[0]}`,
  };
};

const same = (before: Shape, after: Shape): boolean =>
  before.head === after.head &&
  before.commits === after.commits &&
  before.objects === after.objects &&
  after.fsck === "ok";

const say = (key: string, text: string): void => console.log(`${key.padEnd(10)} ${text}`);

let packed = 0;
let skipped = 0;
let failed = 0;
let freed = 0;

for (const key of existsSync(stores) ? readdirSync(stores).sort() : []) {
  const tree = join(stores, key, "tree");
  if (!existsSync(join(tree, ".git"))) {
    say(key, "no store here, left alone");
    skipped += 1;
    continue;
  }
  if (existsSync(join(stores, key, "lock"))) {
    say(key, "a build holds its lock, run it again later");
    skipped += 1;
    continue;
  }
  const before = shapeOf(tree);
  if (before.fsck !== "ok") {
    say(key, `fsck ${before.fsck}, left alone`);
    failed += 1;
    continue;
  }
  const size = kilobytes(join(stores, key));
  if (values.dry) {
    say(key, `would pack ${before.commits} commits and ${before.objects} objects, ${size} KB`);
    continue;
  }
  rmSync(join(tree, ".git", "hooks"), { recursive: true, force: true });
  git(tree, ["config", "gc.auto", "256"]);
  git(tree, ["config", "gc.autoDetach", "false"]);
  const gc = git(tree, ["gc", "-q"]);
  const after = shapeOf(tree);
  const left = kilobytes(join(stores, key));
  if (!gc.ok || !same(before, after)) {
    say(
      key,
      `CHANGED: gc ${gc.ok ? "ok" : "failed"}, before ${JSON.stringify(before)}, after ${JSON.stringify(after)}`,
    );
    failed += 1;
    continue;
  }
  say(key, `${before.commits} commits, ${before.objects} objects, fsck ok before and after, ${size} KB to ${left} KB`);
  freed += size - left;
  packed += 1;
}

console.log(
  `${values.dry ? "dry run: " : ""}${packed} packed, ${skipped} skipped, ${failed} failed, ${Math.round(freed / 1024)} MB freed (${stores})`,
);
process.exit(failed ? 1 : 0);
