import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { parseArgs } from "node:util";

interface Shape {
  head: string;
  commits: string;
  objects: number;
  fsck: string;
  hashes: number;
  missing: number;
}

interface Indexed {
  files?: Record<string, { base?: string; versions?: { sha?: string }[] }>;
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

const hashesOf = (store: string): string[] => {
  try {
    const { files = {} } = JSON.parse(readFileSync(join(store, "index.json"), "utf8")) as Indexed;
    const shas = Object.values(files).flatMap(({ base, versions = [] }) =>
      [base, ...versions.map((one) => one.sha)].filter((sha): sha is string => !!sha),
    );
    return [...new Set(shas)];
  } catch {
    return [];
  }
};

const missingOf = (tree: string, hashes: string[]): number => {
  if (!hashes.length) return 0;
  const checked = spawnSync("git", ["cat-file", "--batch-check"], {
    cwd: tree,
    input: `${hashes.join("\n")}\n`,
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
  });
  return checked.stdout.split("\n").filter((line) => line.endsWith(" missing")).length;
};

const shapeOf = (tree: string): Shape => {
  const fsck = git(tree, ["fsck", "--full", "--no-dangling"]);
  const hashes = hashesOf(dirname(tree));
  return {
    head: git(tree, ["rev-parse", "-q", "--verify", "HEAD"]).out,
    commits: git(tree, ["rev-list", "--count", "--all"]).out,
    objects: git(tree, ["rev-list", "--objects", "--all"]).out.split("\n").length,
    fsck: fsck.ok ? "ok" : `failed: ${fsck.out.split("\n")[0]}`,
    hashes: hashes.length,
    missing: missingOf(tree, hashes),
  };
};

const same = (before: Shape, after: Shape): boolean =>
  before.head === after.head &&
  before.commits === after.commits &&
  before.objects === after.objects &&
  before.hashes === after.hashes &&
  before.missing === after.missing &&
  after.fsck === "ok";

const say = (key: string, text: string): void => console.log(`${key.padEnd(10)} ${text}`);

let packed = 0;
let skipped = 0;
let failed = 0;
let freed = 0;
let checked = 0;
let gone = 0;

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
  const absent = before.missing ? `, ${before.missing} of them were missing before too` : "";
  say(
    key,
    `${before.commits} commits, ${before.objects} objects, ${before.hashes} index hashes${absent}, fsck ok before and after, ${size} KB to ${left} KB`,
  );
  freed += size - left;
  checked += before.hashes;
  gone += before.missing;
  packed += 1;
}

console.log(
  `${values.dry ? "dry run: " : ""}${packed} packed, ${skipped} skipped, ${failed} failed, ${Math.round(freed / 1024)} MB freed, ${checked} index hashes checked and ${gone} missing (${stores})`,
);
process.exit(failed ? 1 : 0);
