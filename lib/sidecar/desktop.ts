import { homedir } from "node:os";
import { join } from "node:path";

const NAME = "Sidecar";

export const Desktop = {
  app: (): string => join(homedir(), "Applications", `${NAME}.app`),
  bundleId: "local.sidecar.desktop",
  name: NAME,
};
