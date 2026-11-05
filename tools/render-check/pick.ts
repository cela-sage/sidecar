import { setTimeout as sleep } from "node:timers/promises";
import { type LivePage, Report, until } from "./live-page.ts";

const { check } = Report;

interface Box {
  bottom: number;
  left: number;
  right: number;
  top: number;
}

interface Composer {
  focused?: string;
  quote?: string;
}

export interface PickOptions {
  name: string;
  page: LivePage;
  target: () => Promise<Box | undefined>;
  words: string;
}

const RING = 2;
const SLACK = 0.5;
const STAY_MS = 1200;

// Chrome's own box for the block, so the check never measures with the sidecar's geometry it is checking.
const quadsOf = async (page: LivePage, objectId: string | undefined): Promise<Box | undefined> => {
  if (!objectId) return undefined;
  const { quads } = await page.send<{ quads: number[][] }>("DOM.getContentQuads", { objectId });
  const [left = 0, top = 0, , , right = 0, bottom = 0] = quads[0] ?? [];
  return quads[0] && { bottom, left, right, top };
};

const inFrame =
  (page: LivePage, expression: string): (() => Promise<Box | undefined>) =>
  async () => {
    const { result } = await page.send<{ result: { objectId?: string } }>("Runtime.evaluate", { expression });
    return quadsOf(page, result.objectId);
  };

// A live site is another origin, so the element is found from a world of the check's own inside its frame.
const inLiveFrame =
  (page: LivePage, selector: string): (() => Promise<Box | undefined>) =>
  async () => {
    const { frameTree } = await page.send<{ frameTree: { childFrames?: { frame: { id: string } }[] } }>(
      "Page.getFrameTree",
    );
    for (const { frame } of frameTree.childFrames ?? []) {
      const { executionContextId } = await page.send<{ executionContextId: number }>("Page.createIsolatedWorld", {
        frameId: frame.id,
      });
      const { result } = await page.send<{ result: { objectId?: string } }>("Runtime.evaluate", {
        contextId: executionContextId,
        expression: `document.querySelector(${JSON.stringify(selector)})`,
      });
      const box = await quadsOf(page, result.objectId);
      if (box) return box;
    }
    return undefined;
  };

const pointer = async (page: LivePage, type: string, x: number, y: number): Promise<void> => {
  const pressed = type !== "mouseMoved";
  await page.send("Input.dispatchMouseEvent", {
    type,
    x,
    y,
    button: pressed ? "left" : "none",
    clickCount: pressed ? 1 : 0,
  });
};

const press = async (page: LivePage, key: string, code: string, keyCode: number): Promise<void> => {
  await page.send("Input.dispatchKeyEvent", { type: "keyDown", key, code, windowsVirtualKeyCode: keyCode });
  await page.send("Input.dispatchKeyEvent", { type: "keyUp", key, code, windowsVirtualKeyCode: keyCode });
};

const drift = (ring: Box, block: Box): number =>
  Math.max(
    Math.abs(ring.left - (block.left - RING)),
    Math.abs(ring.top - (block.top - RING)),
    Math.abs(ring.right - (block.right + RING)),
    Math.abs(ring.bottom - (block.bottom + RING)),
  );

const show = (box?: Box): string =>
  box ? [box.left, box.top, box.right, box.bottom].map((n) => n.toFixed(1)).join(",") : "none";

const onBlock = async ({ name, page, target, words }: PickOptions): Promise<void> => {
  if (!(await page.run<boolean>(`!!document.querySelector('[data-region="comment-banner"]')`)))
    await page.run(
      `[...document.querySelectorAll('[data-region="comment-arm"]')].find((el) => el.getBoundingClientRect().width > 0)?.click()`,
    );
  await sleep(400);
  const block = await target();
  if (!block) {
    check(`${name}: the block is on the page`, false);
    return;
  }
  const x = (block.left + block.right) / 2;
  const y = (block.top + block.bottom) / 2;
  await pointer(page, "mouseMoved", x - 4, y);
  await pointer(page, "mouseMoved", x, y);
  await until(() => page.run<boolean>(`!!document.querySelector('[data-region="comment-mode"] .ring')`), 3000);
  await sleep(300);
  const ring = await page.run<Box | undefined>(`(() => {
    const ring = document.querySelector('[data-region="comment-mode"] .ring')?.getBoundingClientRect();
    return ring && { bottom: ring.bottom, left: ring.left, right: ring.right, top: ring.top };
  })()`);
  check(
    `${name}: the ring sits on the block under the pointer`,
    !!ring && drift(ring, block) <= SLACK,
    `ring ${show(ring)}, block ${show(block)}`,
  );

  await pointer(page, "mousePressed", x, y);
  await pointer(page, "mouseReleased", x, y);
  await sleep(STAY_MS);
  const composer = await page.run<Composer | undefined>(`(() => {
    const root = document.querySelector('[data-region="comment-popover"]');
    return root && { focused: document.activeElement?.tagName, quote: root.querySelector('.tell-quote')?.textContent.trim() };
  })()`);
  check(
    `${name}: a click opens the composer on that block and it stays open to write in`,
    !!composer?.quote?.includes(words) && composer.focused === "TEXTAREA",
    JSON.stringify(composer),
  );
  await page.send("Input.insertText", { text: `A note on ${name}` });
  await press(page, "Enter", "Enter", 13);
  await sleep(600);
  const toast = await page.run<string | undefined>(
    `document.querySelector('[data-region="toaster"]')?.textContent.replace(/\\s+/g, ' ').trim()`,
  );
  check(
    `${name}: Enter puts the note in the tray`,
    !(await page.run<boolean>(`!!document.querySelector('[data-region="comment-popover"]')`)) &&
      !!toast?.includes("In the tray"),
    toast ?? "no toast",
  );
  await press(page, "Escape", "Escape", 27);
  await sleep(300);
};

export const Pick = { inFrame, inLiveFrame, onBlock };
