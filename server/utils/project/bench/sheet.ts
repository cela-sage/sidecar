import sharp from "sharp";
import { InkTokens, type Theme } from "../../look/token.ts";

const DENSITY = 288;
const LARGE = 320;
const SMALL = 32;
const GAP = 24;
const SIDE = { height: LARGE + 2 * GAP, width: LARGE + SMALL + 3 * GAP };
const CLEAR = { alpha: 0, b: 0, g: 0, r: 0 };

const sized = (path: string, size: number): Promise<Buffer> =>
  sharp(path, { density: DENSITY }).rotate().resize(size, size, { background: CLEAR, fit: "contain" }).png().toBuffer();

/** A picture the way the app shows it, large and as small as it gets, on the dark and the light theme. */
const of = async (path: string): Promise<Buffer> => {
  const [large, small] = await Promise.all([sized(path, LARGE), sized(path, SMALL)]);
  const sides = (["dark", "light"] as const).map((theme: Theme, at) => {
    const left = at * SIDE.width;
    const background = InkTokens.color("surface", theme);
    return [
      { input: { create: { ...SIDE, background, channels: 3 as const } }, left, top: 0 },
      { input: large, left: left + GAP, top: GAP },
      { input: small, left: left + LARGE + 2 * GAP, top: GAP },
    ];
  });
  const canvas = { background: CLEAR, channels: 4 as const, height: SIDE.height, width: 2 * SIDE.width };
  return sharp({ create: canvas }).composite(sides.flat()).png().toBuffer();
};

export const PictureSheet = { of };
