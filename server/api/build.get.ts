import { existsSync } from "node:fs";
import { join } from "node:path";
import build from "#sidecar-build";
import { Sidecar } from "~~/lib/sidecar/paths";
import type { RunningBuild } from "~~/shared/types/build";
import { filled } from "~~/shared/utils/filled";

export default defineEventHandler((): RunningBuild => ({
  isCheckout: existsSync(join(Sidecar.root(), ".git")),
  ...filled({ version: build.sidecar }),
}));
