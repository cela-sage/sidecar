import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { defineNuxtModule } from "@nuxt/kit";
import { generateMaskableAsset, generateTransparentAsset } from "@vite-pwa/assets-generator/api";
import { iconSvg } from "./face.ts";

// Installed-app shims read only PNGs, so every dev start and build draws them fresh from the SVGs.
export default defineNuxtModule({
  meta: { name: "icons" },
  setup: (_, nuxt) => {
    const folder = join(nuxt.options.rootDir, "public", "icons");
    const app = join(folder, "sidecar.svg");
    const maskable = join(folder, "sidecar-maskable.svg");
    const options = { padding: 0, outputOptions: {} };
    nuxt.hook("build:before", async () => {
      writeFileSync(app, iconSvg({ theme: "dark", ground: "tile" }));
      writeFileSync(join(folder, "sidecar-light.svg"), iconSvg({ theme: "light", ground: "tile" }));
      writeFileSync(maskable, iconSvg({ theme: "dark", ground: "square" }));
      await Promise.all([
        ...[192, 512].map(async (size) =>
          (await generateTransparentAsset("png", app, size, options)).toFile(join(folder, `sidecar-${size}.png`)),
        ),
        (await generateMaskableAsset("png", maskable, 512, options)).toFile(join(folder, "sidecar-maskable-512.png")),
        (await generateTransparentAsset("png", app, 1024, options)).toFile(
          join(nuxt.options.rootDir, ".claude-plugin", "icon.png"),
        ),
      ]);
    });
  },
});
