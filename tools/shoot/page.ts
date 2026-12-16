import { setTimeout as sleep } from "node:timers/promises";
import z from "zod";
import { Cdp } from "../../lib/browser/cdp.ts";
import { launchChrome } from "../../lib/browser/chrome.ts";
import type { Theme, Viewport } from "./state.ts";
import { Masks, type MaskBox } from "./masks.ts";
import { actorOf, type Send } from "./actor.ts";
import type { Step } from "./step.ts";

/** A write a shot lets through, by method and path, which only the write set names. */
export interface Let {
  method: string;
  path: RegExp;
}

export interface Shot extends Viewport {
  fullScreen?: boolean;
  lets?: Let[];
  /** The folders the shell's picker hands back, which only the write set gives, so Add a folder has a picker. */
  picks?: string[];
  url: string;
  theme: Theme;
  steps?: Step[];
  storage?: Record<string, string>;
  moving?: string;
}

export interface Taken {
  png: Buffer;
  refused: string[];
  wrote: string[];
  masks: MaskBox[];
}

export interface Shooter {
  shoot: (shot: Shot) => Promise<Taken>;
  stop: () => void;
}

const LOAD_MS = 20_000;
const QUIET_MS = 800;
const QUIET_MAX_MS = 10_000;
const QUIET_EVERY_MS = 200;
const CLICK_QUIET_MAX_MS = 3_000;
const STEP_MS = 400;
const TOOLTIP_MS = 800;
const SETTLE_MS_OF: Partial<Record<Step["do"], number>> = { focus: TOOLTIP_MS, hover: TOOLTIP_MS };

const Context = z.object({ browserContextId: z.string() });
const Created = z.object({ targetId: z.string() });
const Attached = z.object({ sessionId: z.string() });
const Captured = z.object({ data: z.string() });
const Paused = z.object({ requestId: z.string(), request: z.object({ method: z.string(), url: z.string() }) });
type Paused = z.infer<typeof Paused>;
const Chooser = z.object({ backendNodeId: z.number() });
const READ_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const READ_POSTS = new Set(["/api/diagram", "/api/search"]);
const Quiet = z.object({ result: z.object({ value: z.number() }) });

// Outside the Electron shell the app finds no bridge, so the page gets one that opens no windows, and the storage it would have kept.
const bootOf = ({
  fullScreen,
  theme,
  storage,
  picks,
}: Pick<Shot, "fullScreen" | "theme" | "storage" | "picks">): string => `
for (const [key, value] of Object.entries(${JSON.stringify({ ...storage, "cela-theme": theme })})) localStorage.setItem(key, value);
const none = () => () => undefined;
window.sidecarShell = {
  closePopup() {}, isFullScreen: ${fullScreen ? "true" : "false"}, onFullScreen: none, onPopupClosed: none, onPopupOpen: none,
  openInChrome() {}, partition: "persist:shoot", placeLights() {}, placePopup() {},
  ${picks ? `pickFolders: async () => ${JSON.stringify(picks)}, pickImage: async () => undefined, pathOf: () => undefined,` : ""}
};
window.__shootChangedAt = 0;
new MutationObserver(() => (window.__shootChangedAt = performance.now())).observe(document, {
  attributes: true, characterData: true, childList: true, subtree: true,
});`;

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
  let onChooser = (_: number): void => undefined;
  cdp.on("Page.loadEventFired", () => onLoad());
  cdp.on("Page.fileChooserOpened", (params) => {
    const opened = Chooser.safeParse(params);
    if (opened.success) onChooser(opened.data.backendNodeId);
  });
  cdp.on("Fetch.requestPaused", (params) => {
    const paused = Paused.safeParse(params);
    if (paused.success) onPause(paused.data);
    else console.error("[shoot] Chrome paused a request that did not parse");
  });

  // A shot only reads, refusing and naming any write it was not given, and its clip makes Chrome paint a fresh frame rather than hand back the last one.
  const shoot = async ({
    url,
    theme,
    width,
    height,
    steps = [],
    storage = {},
    fullScreen = false,
    lets = [],
    moving,
    picks,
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
      const wrote: string[] = [];
      onPause = ({ requestId, request }) => {
        const { pathname } = new URL(request.url);
        const isRead = READ_METHODS.has(request.method) || READ_POSTS.has(pathname);
        const isLet = !isRead && lets.some((one) => one.method === request.method && one.path.test(pathname));
        if (isLet) wrote.push(`${request.method} ${pathname}`);
        else if (!isRead) refused.push(`${request.method} ${pathname}`);
        const answer =
          isRead || isLet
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
      await send("Page.addScriptToEvaluateOnNewDocument", { source: bootOf({ fullScreen, theme, storage, picks }) });
      if (steps.some((step) => step.do === "choose"))
        await send("Page.setInterceptFileChooserDialog", { enabled: true });
      const loaded = new Promise<void>((done) => (onLoad = done));
      await send("Page.navigate", { url });
      await Promise.race([loaded, sleep(LOAD_MS, undefined, { ref: false })]);
      await settle(send);
      const act = actorOf(send, () => new Promise<number>((done) => (onChooser = done)));
      for (const step of steps) {
        await act(step);
        await sleep(SETTLE_MS_OF[step.do] ?? STEP_MS);
        if (step.do === "click") await quiet(send, { quietMs: STEP_MS, maxMs: CLICK_QUIET_MAX_MS });
      }
      const masks = Masks.of(
        await send("Runtime.evaluate", { expression: Masks.expression(moving), returnByValue: true }),
      );
      const clip = { x: 0, y: 0, width, height, scale: 1 };
      const { data } = Captured.parse(await send("Page.captureScreenshot", { format: "png", clip }));
      return { png: Buffer.from(data, "base64"), refused, wrote, masks };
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
