import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { generateTransparentAsset } from "@vite-pwa/assets-generator/api";
import { iconSvg } from "./face.ts";

// Apple's grid sets the tile 100 px in from each edge of 1024, so the face sits level with other apps in the Dock.
export const writeIcns = async (path: string): Promise<void> => {
  const master = Buffer.from(iconSvg({ theme: "dark", ground: "tile", inset: 100 }));
  const scratch = mkdtempSync(join(tmpdir(), "sidecar-icon-"));
  const set = join(scratch, "icon.iconset");
  mkdirSync(set);
  await Promise.all(
    [16, 32, 128, 256, 512].flatMap((size) =>
      [1, 2].map(async (scale) =>
        (await generateTransparentAsset("png", master, size * scale, { padding: 0, outputOptions: {} })).toFile(
          join(set, `icon_${size}x${size}${scale === 2 ? "@2x" : ""}.png`),
        ),
      ),
    ),
  );
  execFileSync("iconutil", ["-c", "icns", "-o", path, set]);
  rmSync(scratch, { force: true, recursive: true });
};
