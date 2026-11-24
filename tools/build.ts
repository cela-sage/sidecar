import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { NuxtBuild } from "../lib/sidecar/nuxt-build.ts";

// The gate's build keeps folders of its own, so pnpm check reads the .nuxt the last release built.
const failed = await NuxtBuild.run({
  root: dirname(dirname(fileURLToPath(import.meta.url))),
  nuxtDir: ".nuxt-check",
  output: ".output-check",
  who: "pnpm build",
});
if (failed) {
  console.error(failed);
  process.exit(1);
}
