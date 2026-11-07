import { homedir } from "node:os";
import { join } from "node:path";

const NAME = "Sidecar";
const LAUNCHER = `${NAME} Server`;

const app = (): string => join(homedir(), "Applications", `${NAME}.app`);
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
