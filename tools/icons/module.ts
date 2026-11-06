import { join } from "node:path";
import { defineNuxtModule } from "@nuxt/kit";
import { generateMaskableAsset, generateTransparentAsset } from "@vite-pwa/assets-generator/api";

// Installed-app shims read only PNGs, so every dev start and build draws them fresh from the SVGs.
export default defineNuxtModule({
  meta: { name: "icons" },
  setup: (_, nuxt) => {
    const folder = join(nuxt.options.rootDir, "public", "icons");
    const app = join(folder, "sidecar.svg");
    const maskable = join(folder, "sidecar-maskable.svg");
    const options = { padding: 0, outputOptions: {} };
    nuxt.hook("build:before", async () => {
      await Promise.all([
        ...[192, 512].map(async (size) =>
          (await generateTransparentAsset("png", app, size, options)).toFile(
            join(folder, `sidecar-${size}.png`),
          ),
        ),
        (await generateMaskableAsset("png", maskable, 512, options)).toFile(
          join(folder, "sidecar-maskable-512.png"),
        ),
      ]);
    });
  },
});
