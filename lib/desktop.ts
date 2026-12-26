import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import signers from "./signers.json" with { type: "json" };

const NAME = "Sidecar";
const LAUNCHER = `${NAME} Server`;
const BUNDLE_ID = "local.sidecar.desktop";

const PLACES = [join("/Applications", `${NAME}.app`), join(homedir(), "Applications", `${NAME}.app`)];

// A disk image installs into /Applications and a checkout's own build into ~/Applications, so the first one present wins.
const app = (): string => PLACES.find((place) => existsSync(place)) ?? join(homedir(), "Applications", `${NAME}.app`);
const launcherIn = (bundle: string): string => join(bundle, "Contents", "Helpers", `${LAUNCHER}.app`);
const launcherProgram = (bundle: string): string => join(launcherIn(bundle), "Contents", "MacOS", LAUNCHER);
const program = (bundle: string): string => join(bundle, "Contents", "MacOS", NAME);
const node = (bundle: string): string => join(launcherIn(bundle), "Contents", "MacOS", "node");

// The app's fuses keep its binary from running as Node, and SIGUSR1 would open an inspector into the server for any process.
const serverProgram = (bundle: string, entry: string): string[] => [
  launcherProgram(bundle),
  node(bundle),
  "--disable-sigusr1",
  entry,
];

/** Runs a program of the app's as Sidecar and not as the terminal or the editor this was started from. */
const asItself = (bundle: string, ...program: string[]): [string, ...string[]] => [
  launcherProgram(bundle),
  "--as-itself",
  ...program,
];

const isInApp = (path: string): boolean => /\.app\/Contents\/Resources\//.test(path);

/** What an app has to be signed as to be one of these teams' Sidecar, in Apple's language for it. */
const signedBy = (teams: string[]): string => {
  const units = teams.map((team) => `certificate leaf[subject.OU] = "${team}"`);
  return `anchor apple generic and identifier "${BUNDLE_ID}" and (${units.join(" or ")})`;
};

export const Desktop = {
  app,
  asItself,
  bundleId: BUNDLE_ID,
  isInApp,
  hello: { devPeer: "x-sidecar-dev-peer", header: "x-sidecar-desktop", path: "/api/desktop/hello" },
  launcher: { id: "local.sidecar.server", in: launcherIn, name: LAUNCHER, node, program: launcherProgram },
  name: NAME,
  /** Has the app show the one notification that follows and leave, for a server that has no running app to tell. */
  noticeFlag: "--notice",
  program,
  serverProgram,
  // The teams that sign Sidecar's releases, the newest last, pinned in code so an app re-signed under any other team never sets its own pin.
  signature: { requirement: signedBy(signers), signedBy, team: signers.at(-1) ?? "", teams: signers },
};
