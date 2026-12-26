import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { Desktop } from "../lib/desktop.ts";

const LOOK = fileURLToPath(new URL("disk", import.meta.url));

// One file with both sizes, which is how Finder keeps a window's picture sharp on a Retina screen.
const drawPicture = async (folder: string): Promise<void> => {
  const sizes = ["open-me.png", "open-me@2x.png"].map((name) => join(folder, name));
  for (const [at, size] of sizes.entries())
    await sharp(join(LOOK, "open-me.svg"), { density: 72 * (at + 1) })
      .png()
      .toFile(size);
  execFileSync("tiffutil", ["-cathidpicheck", ...sizes, "-out", join(folder, "open-me.tiff")]);
  for (const size of sizes) rmSync(size);
};

/** Packs the app alone on its disk, since it moves itself into Applications. LZMA makes a smaller image than the usual zlib. */
const pack = async (app: string, out: string): Promise<string> => {
  const stage = join(out, "dmg");
  const image = join(out, `${Desktop.name}.dmg`);
  const picture = join(stage, ".background");
  rmSync(stage, { force: true, recursive: true });
  mkdirSync(picture, { recursive: true });
  await drawPicture(picture);
  cpSync(join(LOOK, "layout"), join(stage, ".DS_Store"));
  execFileSync("cp", ["-R", app, join(stage, `${Desktop.name}.app`)]);
  const kind = ["-fs", "HFS+", "-format", "ULMO"];
  execFileSync("hdiutil", ["create", "-volname", Desktop.name, "-srcfolder", stage, "-ov", ...kind, image], {
    stdio: "inherit",
  });
  rmSync(stage, { force: true, recursive: true });
  return image;
};

export const DiskImage = { pack };
