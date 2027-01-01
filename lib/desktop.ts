import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { canWrite } from "./file.ts";
import signers from "./signers.json" with { type: "json" };

const NAME = "Sidecar";
const LAUNCHER = `${NAME} Server`;
const BUNDLE_ID = "local.sidecar.desktop";

const EVERYONES = join("/Applications", `${NAME}.app`);
const OWN = join(homedir(), "Applications", `${NAME}.app`);

const PLACES = [EVERYONES, OWN];

const isRunning = (bundle: string): boolean => process.execPath.startsWith(join(bundle, "/"));

// Another user's app stands in /Applications too, and nobody moves a folder they may not write in.
const isMine = (bundle: string): boolean => [bundle, dirname(bundle)].every(canWrite);

// An app's own code means that app, and any other the first that is its user's, since another user's can stand beside it.
const app = (): string => PLACES.find(isRunning) ?? PLACES.find(isMine) ?? PLACES.find((one) => existsSync(one)) ?? OWN;
const launcherIn = (bundle: string): string => join(bundle, "Contents", "Helpers", `${LAUNCHER}.app`);
const launcherProgram = (bundle: string): string => join(launcherIn(bundle), "Contents", "MacOS", LAUNCHER);
const program = (bundle: string): string => join(bundle, "Contents", "MacOS", NAME);
const node = (bundle: string): string => join(launcherIn(bundle), "Contents", "MacOS", "node");

// Activity Monitor shows a program by its file's name, so `node` is a link to the one that carries the server's.
const nodeFile = (bundle: string): string => join(launcherIn(bundle), "Contents", "Helpers", LAUNCHER);

// The app's fuses keep its binary from running as Node, and SIGUSR1 would open an inspector into the server for any process.
const serverProgram = (bundle: string, entry: string): string[] => [
  launcherProgram(bundle),
  node(bundle),
  "--disable-sigusr1",
  entry,
];

const asItself = (bundle: string, ...program: string[]): [string, ...string[]] => [
  launcherProgram(bundle),
  "--as-itself",
  ...program,
];

const isInApp = (path: string): boolean => /\.app\/Contents\/Resources\//.test(path);

const signedBy = (teams: string[]): string => {
  const units = teams.map((team) => `certificate leaf[subject.OU] = "${team}"`);
  return `anchor apple generic and identifier "${BUNDLE_ID}" and (${units.join(" or ")})`;
};

export const Desktop = {
  app,
  asItself,
  bundleId: BUNDLE_ID,
  everyones: EVERYONES,
  iconRedraw: "icon-redraw",
  isInApp,
  isMine,
  hello: { devPeer: "x-sidecar-dev-peer", header: "x-sidecar-desktop", path: "/api/desktop/hello" },
  launcher: { id: "local.sidecar.server", in: launcherIn, name: LAUNCHER, node, nodeFile, program: launcherProgram },
  menuBarIcon: "menu-bar.png",
  name: NAME,
  noticeFlag: "--notice",
  own: OWN,
  places: PLACES,
  program,
  serverProgram,
  // Pinned in code, so an app re-signed under any other team never sets its own pin.
  signature: { requirement: signedBy(signers), signedBy, team: signers.at(-1) ?? "", teams: signers },
};
