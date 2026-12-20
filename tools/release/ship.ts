import { execFileSync, spawn, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import z from "zod";
import { Signing } from "../../desktop/signing.ts";
import { Desktop } from "../../lib/desktop.ts";
import { Json } from "../../lib/json.ts";
import { BuildQueue } from "../../lib/sidecar/build-queue.ts";
import { HeadBuild } from "../../lib/sidecar/head-build.ts";

const ROOT = dirname(dirname(dirname(fileURLToPath(import.meta.url))));

const read = ([command = "", ...args]: string[]): string =>
  execFileSync(command, args, { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }).trim();

const succeeds = ([command = "", ...args]: string[]): boolean =>
  spawnSync(command, args, { cwd: ROOT, stdio: "ignore" }).status === 0;

const step = (cwd: string, [command = "", ...args]: string[]): void => {
  execFileSync(command, args, { cwd, stdio: "inherit" });
};

// Its stderr waits for the end too, so a refusal never lands in the middle of a live line.
const output = (cwd: string, [command = "", ...args]: string[]): Promise<string> =>
  new Promise((done, failed) => {
    const said = { stdout: "", stderr: "" };
    const child = spawn(command, args, { cwd, stdio: ["ignore", "pipe", "pipe"] });
    child.stdout.setEncoding("utf8").on("data", (chunk: string) => (said.stdout += chunk));
    child.stderr.setEncoding("utf8").on("data", (chunk: string) => (said.stderr += chunk));
    child
      .on("error", failed)
      .on("close", (code) =>
        code === 0
          ? done(said.stdout.trim())
          : failed(new Error(`${[command, ...args.slice(0, 2)].join(" ")} failed: ${said.stderr.trim()}`)),
      );
  });

const megabytes = new Intl.NumberFormat("en", { maximumFractionDigits: 0 });

// gh prints nothing while it uploads, so the line counts the seconds until GitHub answers.
const uploading = async (label: string, work: Promise<string>): Promise<string> => {
  const started = Date.now();
  const seconds = (): number => Math.round((Date.now() - started) / 1000);
  const live = process.stdout.isTTY;
  const draw = (): boolean => process.stdout.write(`\r  ${label}: uploading, ${seconds()} s`);
  if (live) draw();
  else console.info(`  ${label}: uploading`);
  const ticking = live ? setInterval(draw, 1000) : undefined;
  const [outcome] = await Promise.allSettled([work]);
  clearInterval(ticking);
  const ended = { fulfilled: "uploaded", rejected: "failed" }[outcome.status];
  console.info(`${live ? "\r" : ""}  ${label}: ${ended} after ${seconds()} s`);
  if (outcome.status === "rejected") throw outcome.reason;
  return outcome.value;
};

const buildImage = (desktop: string): Promise<void> =>
  new Promise((done, failed) => {
    spawn(process.execPath, [join(desktop, "build.ts"), "--dmg"], { cwd: desktop, stdio: "inherit" })
      .on("error", failed)
      .on("close", (code) => (code === 0 ? done() : failed(new Error("the disk image did not build"))));
  });

const notesOf = (version: string, image: string): string => {
  const opening = succeeds(["xcrun", "stapler", "validate", image])
    ? "Apple notarized this build, so it opens like any app."
    : "This build is not notarized, so macOS blocks the first open: open System Settings, then Privacy & Security, and press Open Anyway.";
  return [
    `Sidecar ${version} for Apple silicon Macs.`,
    `Download ${Desktop.name}.dmg, open it and drag Sidecar to Applications. ${opening}`,
    "Sidecar is open source under the MIT License. What changed in each version is in CHANGELOG.md.",
  ].join("\n\n");
};

interface Release {
  commit: string;
  version: string;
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
  console.info(`releasing Sidecar ${manifest.version} from ${short} ${subject.join(" ")}, the commit at HEAD`);
  return { commit, version: manifest.version };
};

// The landing repo's own release script writes what /download reads, so it is cloned fresh rather than copied here.
const ship = async (): Promise<void> => {
  const { commit, version } = releaseAtHead();
  const scratch = mkdtempSync(join(tmpdir(), "sidecar-release-"));
  const copy = join(scratch, "sidecar");
  const site = join(scratch, "landing");
  try {
    step(ROOT, ["gh", "repo", "clone", "cela-sage/landing", site, "--", "--depth", "1", "--quiet"]);
    if (spawnSync("pnpm", ["install", "--frozen-lockfile"], { cwd: site, stdio: "inherit" }).status !== 0)
      throw new Error(
        "the landing repo's main does not install from its own lockfile, as pnpm says above, so fix it there first",
      );
    step(site, ["pnpm", "release", "--check"]);
    await HeadBuild.copy({ root: ROOT, copy, commit });
    const desktop = join(copy, "desktop");
    await BuildQueue.slot({ who: "pnpm release", root: ROOT, run: () => buildImage(desktop) });

    const app = join(desktop, "out", `${Desktop.name}-darwin-arm64`, `${Desktop.name}.app`);
    if (!succeeds(["/usr/bin/codesign", "-v", "-R", Desktop.signature.requirement, app]))
      throw new Error(`the app is not signed by team ${Desktop.signature.team}, so Sidecar's server would refuse it`);

    const image = join(desktop, "out", `${Desktop.name}.dmg`);
    step(site, ["pnpm", "release", "--version", version, "--dmg", image]);
    const notes = notesOf(version, image);
    const size = megabytes.format(statSync(image).size / 1_000_000);
    const page = await uploading(
      `GitHub release v${version}, ${Desktop.name}.dmg (${size} MB)`,
      output(ROOT, [
        "gh",
        "release",
        "create",
        `v${version}`,
        image,
        "--target",
        commit,
        "--title",
        `Sidecar ${version}`,
        "--notes",
        notes,
      ]),
    );
    console.info(`Sidecar ${version} is out on /download and ${page}`);
  } finally {
    rmSync(scratch, { force: true, recursive: true });
  }
};

await ship().catch((error: unknown) => {
  console.error(`release: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
