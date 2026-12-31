import { generateTransparentAsset } from "@vite-pwa/assets-generator/api";
import { iconSvg } from "./face.ts";

const SIZE = 18;

/** One face for a light and a dark menu bar, since an image macOS colours by itself would turn the pale face black. */
export const writeMenuBarIcon = async (path: string): Promise<void> => {
  const face = Buffer.from(iconSvg({ theme: "light", ground: "tile", inset: 28 }));
  await Promise.all(
    [1, 2].map(async (scale) =>
      (await generateTransparentAsset("png", face, SIZE * scale, { padding: 0, outputOptions: {} })).toFile(
        scale === 1 ? path : path.replace(".png", "@2x.png"),
      ),
    ),
  );
};
