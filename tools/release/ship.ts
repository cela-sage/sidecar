import { execFileSync, spawn, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { intro, log, outro, taskLog } from "@clack/prompts";
import z from "zod";
import { Signing } from "../../desktop/signing.ts";
import { Desktop } from "../../lib/desktop.ts";
import { Json } from "../../lib/json.ts";
import { BuildQueue } from "../../lib/sidecar/build-queue.ts";
import { HeadBuild } from "../../lib/sidecar/head-build.ts";
import { GithubRelease } from "./github.ts";

const ROOT = dirname(dirname(dirname(fileURLToPath(import.meta.url))));

const read = ([command = "", ...args]: string[]): string =>
  execFileSync(command, args, { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }).trim();

const succeeds = ([command = "", ...args]: string[]): boolean =>
  spawnSync(command, args, { cwd: ROOT, stdio: "ignore" }).status === 0;

const step = (cwd: string, [command = "", ...args]: string[]): void => {
  execFileSync(command, args, { cwd, stdio: "inherit" });
};

type Run = (cwd: string, line: string[]) => Promise<void>;

// A step's own output scrolls past in a few lines while it works, and prints in full only if the step fails.
const folded = async (title: string, work: (run: Run) => Promise<string>): Promise<void> => {
  const shown = taskLog({ title, limit: 6 });
  const said: string[] = [];
  const width = (process.stdout.columns || 120) - 4;
  const run: Run = (cwd, [command = "", ...args]) =>
    new Promise((done, failed) => {
      const child = spawn(command, args, { cwd, stdio: ["ignore", "pipe", "pipe"] });
      for (const stream of [child.stdout, child.stderr])
        createInterface({ input: stream }).on("line", (line) => {
          said.push(line);
          shown.message(line.slice(0, width));
        });
      child
        .on("error", failed)
        .on("close", (code) =>
          code === 0
            ? done()
            : failed(new Error(`${[command, ...args.slice(0, 2)].join(" ")} failed, as it says above`)),
        );
    });
  const started = performance.now();
  const [outcome] = await Promise.allSettled([work(run)]);
  const took = `[${Math.round((performance.now() - started) / 1000)}s]`;
  if (outcome.status === "fulfilled") return shown.success(`${outcome.value} ${took}`);
  shown.error(`${title} failed ${took}`);
  process.stderr.write(`${said.join("\n")}\n`);
  throw outcome.reason;
};

const landing = (site: string, args: string[]): void => {
  if (spawnSync("pnpm", ["--silent", "release", ...args], { cwd: site, stdio: "inherit" }).status !== 0)
    throw new Error("the landing repo's release stopped, as it says above");
};

const megabytes = new Intl.NumberFormat("en", { style: "unit", unit: "megabyte", maximumFractionDigits: 1 });

const notesOf = (version: string, image: string): string => {
  const opening = succeeds(["xcrun", "stapler", "validate", image])
    ? "Apple notarized this build, so it opens like any app."
    : "This build is not notarized, so macOS blocks the first open: open System Settings, then Privacy & Security, and press Open Anyway.";
  return [
    `Sidecar ${version} for Apple silicon Macs.`,
    `Download ${Desktop.name}.dmg, open it and drag Sidecar to Applications. ${opening}`,
    "Sidecar's code is open source under the MIT License, and BRAND.md says what that leaves out. What changed in each version is in CHANGELOG.md.",
  ].join("\n\n");
};

interface Release {
  commit: string;
  version: string;
  named: string;
}

// A release builds the commit at HEAD, as a restart does, and GitHub must hold it so the tag names what was built.
const releaseAtHead = (): Release => {
  if (process.arch !== "arm64")
    throw new Error("Sidecar ships for Apple silicon, so a release builds on an Apple silicon Mac");
  if (Signing.identity().kind === "ad-hoc")
    throw new Error("no Apple signing identity is in the keychain, and Sidecar's server refuses an app signed ad hoc");
  if (!succeeds(["gh", "auth", "status"])) throw new Error("gh is not signed in to GitHub, so run gh auth login first");
  step(ROOT, ["git", "fetch", "--quiet", "origin", "main"]);
  const [commit = "", short = "", ...subject] = read(["git", "log", "-1", "--format=%H %h %s"]).split(" ");
  if (!succeeds(["git", "merge-base", "--is-ancestor", commit, "origin/main"]))
    throw new Error(`${short} at HEAD is not on GitHub's main yet, so push it first`);
  const manifest = Json.parse(z.object({ version: z.string() }), read(["git", "show", `${commit}:package.json`]));
  if (!manifest) throw new Error(`package.json at ${short} names no version`);
  if (succeeds(["gh", "release", "view", `v${manifest.version}`]))
    throw new Error(`Sidecar ${manifest.version} is already released, so main needs a commit that bumps the version`);
  return { commit, version: manifest.version, named: `${short} ${subject.join(" ")}` };
};

// The landing repo's own release script writes what /download reads, so it is cloned fresh rather than copied here.
const ship = async (): Promise<void> => {
  const { commit, version, named } = releaseAtHead();
  intro(`Releasing Sidecar ${version} from ${named}`);
  const scratch = mkdtempSync(join(tmpdir(), "sidecar-release-"));
  const copy = join(scratch, "sidecar");
  const site = join(scratch, "landing");
  try {
    await folded("Getting the landing repo", async (run) => {
      await run(ROOT, ["gh", "repo", "clone", "cela-sage/landing", site, "--", "--depth", "1", "--quiet"]);
      await run(site, ["pnpm", "install", "--frozen-lockfile"]).catch(() => {
        throw new Error(
          "the landing repo's main does not install from its own lockfile, as pnpm says above, so fix it there first",
        );
      });
      return "Got the landing repo";
    });
    landing(site, ["--check"]);
    await HeadBuild.copy({ root: ROOT, copy, commit });
    const desktop = join(copy, "desktop");
    const image = join(desktop, "out", `${Desktop.name}.dmg`);
    await BuildQueue.slot({
      who: "pnpm release",
      root: ROOT,
      run: () =>
        folded(`Building Sidecar ${version}`, async (run) => {
          await run(desktop, [process.execPath, join(desktop, "build.ts"), "--dmg"]);
          return `Built ${Desktop.name}.dmg, ${megabytes.format(statSync(image).size / 1_000_000)}`;
        }),
    });

    const app = join(desktop, "out", `${Desktop.name}-darwin-arm64`, `${Desktop.name}.app`);
    if (!succeeds(["/usr/bin/codesign", "-v", "-R", Desktop.signature.requirement, app]))
      throw new Error(`the app is not signed by team ${Desktop.signature.team}, so Sidecar's server would refuse it`);
    log.success(`Signed by team ${Desktop.signature.team}`);

    landing(site, ["--version", version, "--dmg", image]);
    const page = await GithubRelease.publish({
      root: ROOT,
      tag: `v${version}`,
      commit,
      title: `Sidecar ${version}`,
      notes: notesOf(version, image),
      file: image,
      type: "application/x-apple-diskimage",
    });
    outro(`Sidecar ${version} is out on /download and ${page}`);
  } finally {
    rmSync(scratch, { force: true, recursive: true });
  }
};

await ship().catch((error: unknown) => {
  log.error(`release: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
