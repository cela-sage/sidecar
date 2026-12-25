import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { confirm, isCancel, log } from "@clack/prompts";
import { Signing } from "../../desktop/signing.ts";
import { Desktop } from "../../lib/desktop.ts";
import { Git } from "../../lib/git.ts";
import { Releases } from "../../lib/update.ts";

const ROOT = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const FILE = join("lib", "signers.json");

/** Takes a Developer ID that is new on this Mac into the teams Sidecar trusts, once the user says so, and says whether it did. */
const welcome = async (canRelease: () => unknown): Promise<boolean> => {
  const found = Signing.newcomer();
  if (!found) return false;
  canRelease();
  const isWanted = await confirm({
    message: `This Mac can now sign as ${found.name}, which Apple notarizes. Sign Sidecar with it from now on?`,
  });
  if (isCancel(isWanted)) throw new Error("stopped before anything was built");
  if (!isWanted) return false;
  if (!Git.holdsSync(ROOT, "merge-base", "--is-ancestor", "origin/main", "HEAD"))
    throw new Error("GitHub's main is ahead of this checkout, so pull it first and the new signer goes on top");
  const teams = [...Desktop.signature.teams, found.team];
  writeFileSync(join(ROOT, FILE), `${JSON.stringify(teams).replaceAll(",", ", ")}\n`);
  Git.readSync(ROOT, "commit", "--quiet", "--only", FILE, "-m", `chore(signing): Sidecar is signed by ${found.team}`);
  Git.readSync(ROOT, "push", "--quiet", "origin", "HEAD:main");
  log.success(`Sidecar trusts ${found.name}, pushed to main in ${FILE}`);
  return true;
};

export interface LeftBehind {
  team: string;
  /** Whether a build under its own signature can bring its apps along, or their users download this one by hand. */
  canFollow: boolean;
}

const isAccepted = async (team: string): Promise<boolean> => {
  log.warn(
    `The installed apps trust team ${team} alone, and its certificate is not in the keychain. Xcode makes it again in Settings, Accounts, Manage Certificates.`,
  );
  const answer = await confirm({
    message: "Release without it, so everyone who has Sidecar downloads this version by hand once?",
    initialValue: false,
  });
  return !isCancel(answer) && answer;
};

/**
 * The older teams whose apps still wait for a build that trusts the newest one. macOS lets an app take only what its own
 * signature names, so they get this release under the old one, and from the next on they follow the new.
 */
const leftBehind = async (): Promise<LeftBehind[]> => {
  const { team, teams } = Desktop.signature;
  const older = teams.filter((one) => one !== team);
  if (!older.length || (await Releases.latest(team))) return [];
  const left = older.map((one) => ({ team: one, canFollow: !!Signing.identityOf(one) }));
  for (const one of left)
    if (!one.canFollow && !(await isAccepted(one.team))) throw new Error("stopped before anything was built");
  return left;
};

/** Who signs a release, when that changes. */
export const Signers = { leftBehind, welcome };
