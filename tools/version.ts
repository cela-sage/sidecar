import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Bumper } from "conventional-recommended-bump";
import semver, { type ReleaseType } from "semver";
import z from "zod";
import { Json } from "../lib/json.ts";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const BRANCH = "main";
const SOURCE = "package.json";
const PLUGIN = ".claude-plugin/plugin.json";
const CHANGELOG = "CHANGELOG.md";

const BUMPING = [
  { type: "feat" },
  { type: "fix" },
  { type: "perf" },
  { type: "revert" },
  { type: "refactor" },
  { type: "build" },
  { type: "chore", scope: "deps" },
];

const Manifest = z.looseObject({ version: z.string() });

interface GitOptions {
  input?: string;
  index?: string;
}

const git = (args: string[], { input, index }: GitOptions = {}): string => {
  const env = index ? { ...process.env, GIT_INDEX_FILE: index } : process.env;
  return execFileSync("git", args, { cwd: ROOT, encoding: "utf8", input, env, maxBuffer: 64 * 1024 * 1024 });
};

const manifestAt = (tip: string, path: string): z.output<typeof Manifest> => {
  const manifest = Json.parse(Manifest, git(["show", `${tip}:${path}`]));
  if (!manifest) throw new Error(`${path} on ${BRANCH} names no version`);
  return manifest;
};

// The preset bumps a breaking change a major, a feat a minor and every other type in BUMPING a patch.
const bumpSince = async (since: string, tip: string): Promise<ReleaseType | undefined> => {
  const found = await new Bumper(ROOT)
    .loadPreset(
      { name: "conventionalcommits", types: BUMPING },
      () => import("conventional-changelog-conventionalcommits"),
    )
    .tag(since)
    .commits({ to: tip })
    .bump();
  return "releaseType" in found ? found.releaseType : undefined;
};

interface Change {
  path: string;
  text: string;
}

interface CommitOptions {
  tip: string;
  changes: Change[];
  message: string;
}

// Built in a scratch index, so a run never touches a working tree and a rejected push only builds again on the new tip.
const commitOn = ({ tip, changes, message }: CommitOptions): string => {
  const scratch = mkdtempSync(join(tmpdir(), "sidecar-version-"));
  const index = join(scratch, "index");
  try {
    git(["read-tree", tip], { index });
    for (const { path, text } of changes) {
      const blob = git(["hash-object", "-w", "--stdin"], { input: text }).trim();
      git(["update-index", "--cacheinfo", `100644,${blob},${path}`], { index });
    }
    const tree = git(["write-tree"], { index }).trim();
    return git(["commit-tree", tree, "-p", tip, "-m", message]).trim();
  } finally {
    rmSync(scratch, { force: true, recursive: true });
  }
};

interface VersionedOptions {
  tip: string;
  path: string;
  version: string;
}

const versioned = ({ tip, path, version }: VersionedOptions): Change => ({
  path,
  text: `${JSON.stringify({ ...manifestAt(tip, path), version }, undefined, 2)}\n`,
});

// Before 1.0 a breaking change takes the minor, as the preamble of CHANGELOG.md says.
const releaseOf = (version: string, bump: ReleaseType): ReleaseType =>
  bump === "major" && semver.major(version) === 0 ? "minor" : bump;

interface NextOptions {
  version: string;
  shipped: string;
  release: ReleaseType;
}

// The plugin's number names the folder a marketplace install unpacks into, so a bump never lands below it.
const nextVersion = ({ version, shipped, release }: NextOptions): string => {
  const bumped = semver.inc(version, release);
  if (!bumped) throw new Error(`${SOURCE} names ${version}, which is not a version`);
  if (semver.gte(bumped, shipped)) return bumped;
  return semver.inc(shipped, release) ?? bumped;
};

const landed = async (): Promise<boolean> => {
  git(["fetch", "--quiet", "origin", BRANCH]);
  const tip = git(["rev-parse", `origin/${BRANCH}`]).trim();
  const since = git(["log", "-1", "--format=%H", "-G", '"version":', tip, "--", SOURCE]).trim();
  if (!since) throw new Error(`${SOURCE} on ${BRANCH} has never named a version`);
  const bump = await bumpSince(since, tip);
  if (!bump) {
    console.info(`no commit since ${since.slice(0, 7)} moves the version`);
    return true;
  }

  const { version } = manifestAt(tip, SOURCE);
  const release = releaseOf(version, bump);
  const next = nextVersion({ version, shipped: manifestAt(tip, PLUGIN).version, release });

  const changelog = git(["show", `${tip}:${CHANGELOG}`]).replace("\n## Unreleased\n", `\n## ${next}\n`);
  const commit = commitOn({
    tip,
    changes: [
      versioned({ tip, path: SOURCE, version: next }),
      versioned({ tip, path: PLUGIN, version: next }),
      { path: CHANGELOG, text: changelog },
    ],
    message: `chore(release): ${next}`,
  });
  const pushed = spawnSync("git", ["push", "--quiet", "origin", `${commit}:refs/heads/${BRANCH}`], {
    cwd: ROOT,
    stdio: "inherit",
  });
  if (pushed.status !== 0) return false;
  console.info(`Sidecar ${next}, a ${release} bump from ${version} for the commits since ${since.slice(0, 7)}`);
  return true;
};

const bumpMain = async ({ tries = 5 } = {}): Promise<void> => {
  for (let attempt = 1; attempt <= tries; attempt++) {
    if (await landed()) return;
    console.info(`${BRANCH} moved before the bump landed, so it is counted again on the new tip`);
  }
  throw new Error(`${BRANCH} kept moving, so no bump landed in ${tries} tries`);
};

await bumpMain().catch((error: unknown) => {
  console.error(`version: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
