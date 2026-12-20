import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const NAME = "Sidecar";
const LAUNCHER = `${NAME} Server`;
const BUNDLE_ID = "local.sidecar.desktop";
// The team that signs Sidecar's releases, pinned in code so an app re-signed under any other team never sets its own pin.
const TEAM = "WHH7D6M363";

const PLACES = [join("/Applications", `${NAME}.app`), join(homedir(), "Applications", `${NAME}.app`)];

// A disk image installs into /Applications and a checkout's own build into ~/Applications, so the first one present wins.
const app = (): string => PLACES.find((place) => existsSync(place)) ?? join(homedir(), "Applications", `${NAME}.app`);
const launcherIn = (bundle: string): string => join(bundle, "Contents", "Helpers", `${LAUNCHER}.app`);
const launcherProgram = (bundle: string): string => join(launcherIn(bundle), "Contents", "MacOS", LAUNCHER);
const node = (bundle: string): string => join(launcherIn(bundle), "Contents", "MacOS", "node");

// The app's fuses keep its binary from running as Node, and SIGUSR1 would open an inspector into the server for any process.
const serverProgram = (bundle: string, entry: string): string[] => [
  launcherProgram(bundle),
  node(bundle),
  "--disable-sigusr1",
  entry,
];

export const Desktop = {
  app,
  bundleId: BUNDLE_ID,
  hello: { header: "x-sidecar-desktop", path: "/api/desktop/hello" },
  launcher: { id: "local.sidecar.server", in: launcherIn, name: LAUNCHER, node, program: launcherProgram },
  name: NAME,
  serverProgram,
  signature: {
    requirement: `=anchor apple generic and certificate leaf[subject.OU] = "${TEAM}" and identifier "${BUNDLE_ID}"`,
    team: TEAM,
  },
};
