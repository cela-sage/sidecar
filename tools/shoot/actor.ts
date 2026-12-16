import { readFileSync } from "node:fs";
import { basename, extname } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import z from "zod";
import { Refusal } from "../../lib/sidecar/refusal.ts";
import { keyStrokeOf, type Step, type StepOf, type StepTarget } from "./step.ts";

export type Send = (method: string, params?: Record<string, unknown>) => Promise<unknown>;

const LOAD_MS = 20_000;
const FIND_MS = 3_000;
const FIND_EVERY_MS = 100;
const TYPE_OF: Record<string, string> = { ".jpg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml" };
const Found = z.object({
  result: z.object({ value: z.object({ x: z.number(), y: z.number() }).optional() }),
});

// Text matches whole first, then as a start, because a menu row's text runs on into its key hint.
// The aim is the middle of the first line box, so a link that wraps is hovered on its words and not between its lines.
const locate = ({ at, text, nth = 0 }: StepTarget, then = ""): string => `(() => {
  const words = (el) => (el.textContent ?? "").replace(/\\s+/g, " ").trim();
  const shown = [...document.querySelectorAll(${JSON.stringify(at)})].filter((el) => {
    const box = el.getBoundingClientRect();
    return box.width > 0 && box.height > 0;
  });
  const text = ${JSON.stringify(text ?? "")};
  const whole = text ? shown.filter((el) => words(el) === text) : shown;
  const picked = whole.length || !text ? whole : shown.filter((el) => words(el).startsWith(text));
  const el = picked[${nth}];
  if (!el) return undefined;
  el.scrollIntoView({ block: "nearest", inline: "nearest" });
  ${then}
  const box = el.getClientRects()[0] ?? el.getBoundingClientRect();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
})()`;

const HOLD_MS = 1_000;
const End = z.object({ top: z.number(), height: z.number(), isAtEnd: z.boolean() });
type End = z.infer<typeof End>;
const Evaluated = z.object({ result: z.object({ value: z.unknown().optional() }) });

// The scroller under the middle of the window is the one a person would wheel, the reader's pane around a framed page.
const SCROLLER = `let node = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
  while (node && !(node.scrollHeight > node.clientHeight && /auto|scroll/.test(getComputedStyle(node).overflowY))) node = node.parentElement;
  const scroller = node ?? document.scrollingElement;`;

const SCROLL_END = `(() => {
  ${SCROLLER}
  if (scroller.scrollHeight <= scroller.clientHeight) return undefined;
  const isAtEnd = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 1;
  if (!isAtEnd) scroller.scrollTop = scroller.scrollHeight;
  return { top: scroller.scrollTop, height: scroller.scrollHeight, isAtEnd };
})()`;

const scrollTopOf = (top: number): string => `(() => {
  ${SCROLLER}
  scroller.scrollTop = ${top};
})()`;

// A framed page takes its height after it loads and the reader can still move its pane, so the end must hold across two reads.
const holdEnd = async (send: Send): Promise<void> => {
  const deadline = Date.now() + LOAD_MS;
  let last: End | undefined;
  while (Date.now() < deadline) {
    const { result } = Evaluated.parse(await send("Runtime.evaluate", { expression: SCROLL_END, returnByValue: true }));
    const now = End.optional().parse(result.value);
    if (now?.isAtEnd && last?.isAtEnd && now.top === last.top && now.height === last.height) return;
    last = now;
    await sleep(HOLD_MS);
  }
  throw new Refusal(
    `the scroller under the middle of the window did not hold at its end within ${LOAD_MS / 1000} s, so no shot was saved`,
  );
};

// Focus presses a key first, because Chrome rings a scripted focus only after the keyboard was used.
export const actorOf = (send: Send, chooser: () => Promise<number> = () => new Promise(() => undefined)) => {
  const find = async (target: StepTarget, then?: string): Promise<{ x: number; y: number }> => {
    const until = Date.now() + FIND_MS;
    while (Date.now() < until) {
      const reply = Found.parse(
        await send("Runtime.evaluate", { expression: locate(target, then), returnByValue: true }),
      );
      if (reply.result.value) return reply.result.value;
      await sleep(FIND_EVERY_MS);
    }
    const named = target.text ? `${target.at} with the text "${target.text}"` : target.at;
    throw new Error(`nothing on the page matches ${named}${target.nth ? ` at ${target.nth}` : ""}`);
  };

  const move = (point: { x: number; y: number }): Promise<unknown> =>
    send("Input.dispatchMouseEvent", { type: "mouseMoved", ...point });

  const press = async (chord: string): Promise<void> => {
    const stroke = keyStrokeOf(chord);
    const key = {
      code: stroke.code,
      key: stroke.key,
      modifiers: stroke.modifiers,
      nativeVirtualKeyCode: stroke.keyCode,
      windowsVirtualKeyCode: stroke.keyCode,
    };
    const typed = stroke.text ? { text: stroke.text, unmodifiedText: stroke.text } : {};
    await send("Input.dispatchKeyEvent", { ...key, ...typed, type: stroke.text ? "keyDown" : "rawKeyDown" });
    await send("Input.dispatchKeyEvent", { ...key, type: "keyUp" });
  };

  const click = async (step: StepOf["click"]): Promise<void> => {
    const point = await find(step);
    const button = step.button ?? "left";
    const buttons = button === "left" ? 1 : 2;
    await move(point);
    await send("Input.dispatchMouseEvent", { type: "mousePressed", ...point, button, buttons, clickCount: 1 });
    await send("Input.dispatchMouseEvent", { type: "mouseReleased", ...point, button, buttons: 0, clickCount: 1 });
  };

  const ACT: { [K in keyof StepOf]: (step: StepOf[K]) => Promise<unknown> } = {
    click,
    choose: async (step) => {
      const opened = chooser();
      await click({ ...step, do: "click" });
      const backendNodeId = await Promise.race([opened, sleep(FIND_MS, 0)]);
      if (!backendNodeId) throw new Error(`nothing at ${step.at} opened a file chooser`);
      await send("DOM.setFileInputFiles", { files: step.files, backendNodeId });
    },
    focus: async (step) => {
      await press("Shift");
      await find(step, "el.focus();");
    },
    hover: async (step) => move(await find(step)),
    paste: async (step) => {
      const files = step.files.map((path) => ({
        name: basename(path),
        type: TYPE_OF[extname(path)] ?? "application/octet-stream",
        data: readFileSync(path).toString("base64"),
      }));
      await find(
        step,
        `el.focus();
        const given = new DataTransfer();
        for (const one of ${JSON.stringify(files)}) given.items.add(new File([Uint8Array.from(atob(one.data), (c) => c.charCodeAt(0))], one.name, { type: one.type }));
        el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: given, bubbles: true, cancelable: true }));`,
      );
    },
    press: (step) => press(step.key),
    scroll: async ({ at, axis = "y", nth, text, to }) => {
      if (!at) return to === "end" ? holdEnd(send) : send("Runtime.evaluate", { expression: scrollTopOf(to) });
      const [side, length] = axis === "x" ? ["scrollLeft", "scrollWidth"] : ["scrollTop", "scrollHeight"];
      return find({ at, nth, text }, `el.${side} = ${to === "end" ? `el.${length}` : String(to)};`);
    },
    type: (step) => send("Input.insertText", { text: step.text }),
    wait: (step) => sleep(step.ms),
  };

  const actOf = <K extends keyof StepOf>(kind: K, step: StepOf[K]): Promise<unknown> => ACT[kind](step);
  return (step: Step): Promise<unknown> => actOf(step.do, step);
};
