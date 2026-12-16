import { setTimeout as sleep } from "node:timers/promises";
import z from "zod";
import { Cdp } from "../../lib/browser/cdp.ts";
import { launchChrome } from "../../lib/browser/chrome.ts";
import { Refusal } from "../../lib/sidecar/refusal.ts";
import type { Theme, Viewport } from "./state.ts";
import { Masks, type MaskBox } from "./masks.ts";
import { keyStrokeOf, type Step, type StepOf, type StepTarget } from "./step.ts";

export interface Shot extends Viewport {
  fullScreen?: boolean;
  url: string;
  theme: Theme;
  steps?: Step[];
  storage?: Record<string, string>;
}

export interface Taken {
  png: Buffer;
  refused: string[];
  masks: MaskBox[];
}

export interface Shooter {
  shoot: (shot: Shot) => Promise<Taken>;
  stop: () => void;
}

type Send = (method: string, params?: Record<string, unknown>) => Promise<unknown>;

const LOAD_MS = 20_000;
const QUIET_MS = 800;
const QUIET_MAX_MS = 10_000;
const QUIET_EVERY_MS = 200;
const CLICK_QUIET_MAX_MS = 3_000;
const STEP_MS = 400;
const TOOLTIP_MS = 800;
const SETTLE_MS_OF: Partial<Record<Step["do"], number>> = { focus: TOOLTIP_MS, hover: TOOLTIP_MS };
const FIND_MS = 3_000;
const FIND_EVERY_MS = 100;

const Context = z.object({ browserContextId: z.string() });
const Created = z.object({ targetId: z.string() });
const Attached = z.object({ sessionId: z.string() });
const Captured = z.object({ data: z.string() });
const Paused = z.object({ requestId: z.string(), request: z.object({ method: z.string(), url: z.string() }) });
type Paused = z.infer<typeof Paused>;
const READ_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const READ_POSTS = new Set(["/api/diagram", "/api/search"]);
const Quiet = z.object({ result: z.object({ value: z.number() }) });
const Found = z.object({
  result: z.object({ value: z.object({ x: z.number(), y: z.number() }).optional() }),
});

// Outside the Electron shell the app finds no bridge, so the page gets one that opens no windows, and the storage it would have kept.
const bootOf = ({ fullScreen, theme, storage }: Pick<Shot, "fullScreen" | "theme" | "storage">): string => `
for (const [key, value] of Object.entries(${JSON.stringify({ ...storage, "cela-theme": theme })})) localStorage.setItem(key, value);
const none = () => () => undefined;
window.sidecarShell = {
  closePopup() {}, isFullScreen: ${fullScreen ? "true" : "false"}, onFullScreen: none, onPopupClosed: none, onPopupOpen: none,
  openInChrome() {}, partition: "persist:shoot", placeLights() {}, placePopup() {},
};
window.__shootChangedAt = 0;
new MutationObserver(() => (window.__shootChangedAt = performance.now())).observe(document, {
  attributes: true, characterData: true, childList: true, subtree: true,
});`;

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
const actorOf = (send: Send) => {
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

  const ACT: { [K in keyof StepOf]: (step: StepOf[K]) => Promise<unknown> } = {
    click: async (step) => {
      const point = await find(step);
      const button = step.button ?? "left";
      const buttons = button === "left" ? 1 : 2;
      await move(point);
      await send("Input.dispatchMouseEvent", { type: "mousePressed", ...point, button, buttons, clickCount: 1 });
      await send("Input.dispatchMouseEvent", { type: "mouseReleased", ...point, button, buttons: 0, clickCount: 1 });
    },
    focus: async (step) => {
      await press("Shift");
      await find(step, "el.focus();");
    },
    hover: async (step) => move(await find(step)),
    press: (step) => press(step.key),
    scroll: async ({ at, nth, text, to }) => {
      if (!at) return to === "end" ? holdEnd(send) : send("Runtime.evaluate", { expression: scrollTopOf(to) });
      return find({ at, nth, text }, `el.scrollTop = ${to === "end" ? "el.scrollHeight" : String(to)};`);
    },
    type: (step) => send("Input.insertText", { text: step.text }),
    wait: (step) => sleep(step.ms),
  };

  const actOf = <K extends keyof StepOf>(kind: K, step: StepOf[K]): Promise<unknown> => ACT[kind](step);
  return (step: Step): Promise<unknown> => actOf(step.do, step);
};

// The tree keeps redrawing for seconds after load, and a pointer that arrives meanwhile hovers nothing, so steps wait for quiet.
const quiet = async (send: Send, { quietMs, maxMs }: { quietMs: number; maxMs: number }): Promise<void> => {
  const until = Date.now() + maxMs;
  while (Date.now() < until) {
    const { result } = Quiet.parse(
      await send("Runtime.evaluate", {
        expression: "performance.now() - window.__shootChangedAt",
        returnByValue: true,
      }),
    );
    if (result.value >= quietMs) return;
    await sleep(QUIET_EVERY_MS);
  }
};

const settle = async (send: Send): Promise<void> => {
  await quiet(send, { quietMs: QUIET_MS, maxMs: QUIET_MAX_MS });
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 0, y: 0 });
};

// Chrome starts at scale 2 and a shot emulates only its size, since an emulated scale misses a sandboxed frame, which runs in its own process and lays out at half its box.
export const launchShooter = async ({ width, height }: Viewport): Promise<Shooter> => {
  const chrome = await launchChrome({ width, height, scale: 2, timeoutMs: LOAD_MS });
  const cdp = await Cdp.connect(chrome.wsUrl, 10_000).catch((error: unknown) => {
    chrome.stop();
    throw error;
  });
  let onLoad = (): void => undefined;
  let onPause = (_: Paused): void => undefined;
  cdp.on("Page.loadEventFired", () => onLoad());
  cdp.on("Fetch.requestPaused", (params) => {
    const paused = Paused.safeParse(params);
    if (paused.success) onPause(paused.data);
    else console.error("[shoot] Chrome paused a request that did not parse");
  });

  // A shot only reads, refusing and naming any write, and its clip makes Chrome paint a fresh frame rather than hand back the last one.
  const shoot = async ({
    url,
    theme,
    width,
    height,
    steps = [],
    storage = {},
    fullScreen = false,
  }: Shot): Promise<Taken> => {
    const { browserContextId } = Context.parse(
      await cdp.send({ method: "Target.createBrowserContext", params: { disposeOnDetach: true } }),
    );
    try {
      const { targetId } = Created.parse(
        await cdp.send({ method: "Target.createTarget", params: { url: "about:blank", browserContextId } }),
      );
      const { sessionId } = Attached.parse(
        await cdp.send({ method: "Target.attachToTarget", params: { flatten: true, targetId } }),
      );
      const send: Send = (method, params = {}) => cdp.send({ method, params, sessionId, timeoutMs: LOAD_MS });
      const refused: string[] = [];
      onPause = ({ requestId, request }) => {
        const { pathname } = new URL(request.url);
        const isRead = READ_METHODS.has(request.method) || READ_POSTS.has(pathname);
        if (!isRead) refused.push(`${request.method} ${pathname}`);
        const answer = isRead
          ? send("Fetch.continueRequest", { requestId })
          : send("Fetch.failRequest", { requestId, errorReason: "BlockedByClient" });
        answer.catch((error: unknown) => console.error(`[shoot] ${request.method} ${pathname} hung: ${String(error)}`));
      };
      await send("Fetch.enable", { patterns: [{ urlPattern: "*/api/*", requestStage: "Request" }] });
      await send("Page.enable");
      await send("Page.bringToFront");
      await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 0, mobile: false });
      await send("Emulation.setFocusEmulationEnabled", { enabled: true });
      await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
      await send("Page.addScriptToEvaluateOnNewDocument", { source: bootOf({ fullScreen, theme, storage }) });
      const loaded = new Promise<void>((done) => (onLoad = done));
      await send("Page.navigate", { url });
      await Promise.race([loaded, sleep(LOAD_MS, undefined, { ref: false })]);
      await settle(send);
      const act = actorOf(send);
      for (const step of steps) {
        await act(step);
        await sleep(SETTLE_MS_OF[step.do] ?? STEP_MS);
        if (step.do === "click") await quiet(send, { quietMs: STEP_MS, maxMs: CLICK_QUIET_MAX_MS });
      }
      const masks = Masks.of(await send("Runtime.evaluate", { expression: Masks.EXPRESSION, returnByValue: true }));
      const clip = { x: 0, y: 0, width, height, scale: 1 };
      const { data } = Captured.parse(await send("Page.captureScreenshot", { format: "png", clip }));
      return { png: Buffer.from(data, "base64"), refused, masks };
    } finally {
      await cdp
        .send({ method: "Target.disposeBrowserContext", params: { browserContextId } })
        .catch((error: unknown) => console.error(`[shoot] the page's browser context stayed open: ${String(error)}`));
    }
  };

  const stop = (): void => {
    cdp.close();
    chrome.stop();
  };

  return { shoot, stop };
};
