import z from "zod";

export const MaskBox = z.object({
  x: z.number(),
  y: z.number(),
  width: z.number(),
  height: z.number(),
  why: z.enum(["time", "usage", "motion"]),
});
export type MaskBox = z.infer<typeof MaskBox>;

// The parts that change between two runs of the same build, the clock, an age, the usage meter and a box the state names as moving, measured where they are drawn, so a compare leaves them out and says where.
const expression = (moving?: string): string => `(() => {
  const boxes = [];
  const add = (rect, why) => {
    const left = Math.max(0, Math.floor(rect.left));
    const top = Math.max(0, Math.floor(rect.top));
    const right = Math.min(innerWidth, Math.ceil(rect.right) + 1);
    const bottom = Math.min(innerHeight, Math.ceil(rect.bottom) + 1);
    if (right <= left || bottom <= top) return;
    boxes.push({ x: left, y: top, width: right - left, height: bottom - top, why });
  };
  const time = /\\b(?:just now|\\d+ (?:min|hr|days?) ago|\\d+ (?:hr|min)(?: \\d+ min)?|\\d{1,2}:\\d{2})\\b/g;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    for (const match of (node.textContent ?? "").matchAll(time)) {
      const range = document.createRange();
      range.setStart(node, match.index);
      range.setEnd(node, match.index + match[0].length);
      for (const rect of range.getClientRects()) add(rect, "time");
    }
  }
  for (const meter of document.querySelectorAll('[data-region="settings"] .used')) add(meter.getBoundingClientRect(), "usage");
  ${moving ? `for (const box of document.querySelectorAll(${JSON.stringify(moving)})) add(box.getBoundingClientRect(), "motion");` : ""}
  return JSON.stringify(boxes);
})()`;
const Read = z.object({ result: z.object({ value: z.string() }) });

const of = (read: unknown): MaskBox[] => z.array(MaskBox).parse(JSON.parse(Read.parse(read).result.value));

export const Masks = { expression, of };
