import { spawn } from "node:child_process";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { NuxtBuild } from "../lib/sidecar/nuxt-build.ts";

// A step of pnpm check that reads or writes .nuxt, run under the checkout's lock, so a restart's build never clears .nuxt under it.
const [script = ""] = process.argv.slice(2);
const failed = await NuxtBuild.hold({
  root: dirname(dirname(fileURLToPath(import.meta.url))),
  who: "pnpm check",
  run: () =>
    new Promise((done) => {
      spawn("pnpm", [script], { stdio: "inherit" })
        .on("error", (error) => done(`pnpm ${script} did not start: ${error.message}`))
        .on("close", (code) => done(code === 0 ? undefined : `pnpm ${script} failed`));
    }),
});
if (failed) {
  console.error(failed);
  process.exit(1);
}
