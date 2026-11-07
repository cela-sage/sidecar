import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const NAME = "Sidecar";
const LAUNCHER = `${NAME} Server`;

const PLACES = [join("/Applications", `${NAME}.app`), join(homedir(), "Applications", `${NAME}.app`)];

// A disk image installs into /Applications and a checkout's own build into ~/Applications, so the first one present wins.
const app = (): string => PLACES.find((place) => existsSync(place)) ?? join(homedir(), "Applications", `${NAME}.app`);
const binary = (bundle: string): string => join(bundle, "Contents", "MacOS", NAME);
const launcherIn = (bundle: string): string => join(bundle, "Contents", "Helpers", `${LAUNCHER}.app`);
const launcherProgram = (bundle: string): string => join(launcherIn(bundle), "Contents", "MacOS", LAUNCHER);

export const Desktop = {
  app,
  binary,
  bundleId: "local.sidecar.desktop",
  launcher: { id: "local.sidecar.server", in: launcherIn, name: LAUNCHER, program: launcherProgram },
  name: NAME,
};
