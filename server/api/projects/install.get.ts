import { existsSync } from "node:fs";
import { join } from "node:path";
import { Sidecar } from "~~/lib/sidecar/paths";

export default defineEventHandler((): { isCheckout: boolean } => ({
  isCheckout: existsSync(join(Sidecar.root(), ".git")),
}));
