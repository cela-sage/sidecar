import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { isAbsolute, join } from "node:path";
import { parseArgs } from "node:util";
import z from "zod";
import { Manifest, type Entry } from "./manifest.ts";
import type { MaskBox } from "./masks.ts";
import { Png, type Pixels } from "./png.ts";

const USAGE =
  "usage: node tools/shoot/compare.ts <before folder> <after folder> [--tolerance 24] [--out <file>], two folders run.ts wrote, the list saved as compare.md in the after folder";

const Args = z.object({
  before: z.string().refine(isAbsolute, "an absolute folder"),
  after: z.string().refine(isAbsolute, "an absolute folder"),
  tolerance: z.coerce.number().int().min(0).max(255).default(24),
  out: z.string().refine(isAbsolute, "an absolute file").optional(),
});

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Difference {
  entry: Entry;
  changed: number;
  box?: Box;
  masks: MaskBox[];
  size?: string;
}

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: { tolerance: { type: "string" }, out: { type: "string" } },
});
const parsed = Args.safeParse({ before: positionals[0], after: positionals[1], ...values });
if (!parsed.success) {
  console.error(`${z.prettifyError(parsed.error)}\n${USAGE}`);
  process.exit(2);
}
const { before, after, tolerance, out = join(after, "compare.md") } = parsed.data;

const shotsOf = (folder: string): Map<string, Entry> => {
  const path = join(folder, "index.json");
  if (!existsSync(path)) throw new Error(`compare: ${folder} holds no index.json, so it is not a run's folder`);
  const { entries } = Manifest.parse(JSON.parse(readFileSync(path, "utf8")));
  return new Map(entries.filter((one) => !one.missed && !one.absent).map((one) => [one.file, one]));
};

const masked = ({
  pixels: { width, height },
  scale,
  masks,
}: {
  pixels: Pixels;
  scale: number;
  masks: MaskBox[];
}): Uint8Array => {
  const out = new Uint8Array(width * height);
  for (const mask of masks) {
    const left = Math.max(0, Math.floor(mask.x * scale));
    const top = Math.max(0, Math.floor(mask.y * scale));
    const right = Math.min(width, Math.ceil((mask.x + mask.width) * scale));
    const bottom = Math.min(height, Math.ceil((mask.y + mask.height) * scale));
    for (let y = top; y < bottom; y += 1) out.fill(1, y * width + left, y * width + right);
  }
  return out;
};

// The tolerance is on a pixel's colour and never on how many changed, so a label that moved one pixel still shows as a thin box.
const differenceOf = (one: Entry, other: Entry): Difference => {
  const masks = [...(one.masks ?? []), ...(other.masks ?? [])];
  const a = Png.decode(readFileSync(join(before, one.file)));
  const b = Png.decode(readFileSync(join(after, other.file)));
  if (a.width !== b.width || a.height !== b.height) {
    return { entry: other, changed: 0, masks, size: `${a.width}×${a.height} against ${b.width}×${b.height}` };
  }
  const scale = a.width / other.width;
  const skip = masked({ pixels: a, scale, masks });
  let changed = 0;
  let [left, top, right, bottom] = [a.width, a.height, -1, -1];
  for (let y = 0; y < a.height; y += 1) {
    for (let x = 0; x < a.width; x += 1) {
      const at = y * a.width + x;
      if (skip[at]) continue;
      let far = false;
      for (let channel = 0; channel < 3; channel += 1) {
        const delta = (a.data[at * a.channels + channel] ?? 0) - (b.data[at * b.channels + channel] ?? 0);
        if (Math.abs(delta) > tolerance) far = true;
      }
      if (!far) continue;
      changed += 1;
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
    }
  }
  if (!changed) return { entry: other, changed, masks };
  const box = {
    x: Math.floor(left / scale),
    y: Math.floor(top / scale),
    width: Math.ceil((right - left + 1) / scale),
    height: Math.ceil((bottom - top + 1) / scale),
  };
  return { entry: other, changed, box, masks };
};

const boxText = ({ x, y, width, height }: Box): string => `${x},${y} ${width}×${height}`;
const masksText = (masks: MaskBox[]): string =>
  masks.map((mask) => `${mask.why} ${boxText(mask)}`).join("; ") || "none";
const stateOf = ({ area, id, width, theme }: Entry): string => `${area}/${id} at ${width} ${theme}`;

const olds = shotsOf(before);
const news = shotsOf(after);
const differences: Difference[] = [];
for (const [file, entry] of news) {
  const old = olds.get(file);
  if (old) differences.push(differenceOf(old, entry));
}
const onlyBefore = [...olds.keys()].filter((file) => !news.has(file));
const onlyAfter = [...news.keys()].filter((file) => !olds.has(file));
const changed = differences.filter((one) => one.changed || one.size);

const lines = [
  "# Compare",
  "",
  `Before ${before}, after ${after}. A pixel counts as changed when a colour channel moves by more than ${tolerance} of 255. Boxes are in window points, x,y from the top left, then width×height; the count is of shot pixels, at twice the points. A mask is a box measured where the page drew a clock, an age or the usage meter, left out of the count and listed so a reader sees it.`,
  "",
  `${changed.length} of ${differences.length} shots differ, ${onlyBefore.length} are in the before only and ${onlyAfter.length} in the after only.`,
  "",
  "## Shots that differ",
  "",
  "| Shot | Changed pixels | Box | Masks |",
  "| --- | --- | --- | --- |",
  ...changed.map(
    (one) =>
      `| ${stateOf(one.entry)} | ${one.size ? `size ${one.size}` : one.changed} | ${one.box ? boxText(one.box) : ""} | ${masksText(one.masks)} |`,
  ),
  "",
  "## In one set only",
  "",
  ...onlyBefore.map((file) => `- before only: ${file}`),
  ...onlyAfter.map((file) => `- after only: ${file}`),
  ...(onlyBefore.length || onlyAfter.length ? [] : ["None."]),
  "",
];
writeFileSync(out, lines.join("\n"));
console.log(
  `compare: ${changed.length} of ${differences.length} shots differ, ${onlyBefore.length} before only, ${onlyAfter.length} after only, listed in ${out}`,
);
