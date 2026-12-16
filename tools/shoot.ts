import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { parseArgs } from "node:util";
import z from "zod";
import { openTab } from "../lib/browser/tab.ts";

const USAGE =
  "usage: node tools/shoot.ts <loopback url> [--size 1280x800] [--theme light|dark] [--scroll top|end] [--out shot.png], saved in the shoot folder of the temp dir";
const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);
const LOAD_MS = 20_000;
const SETTLE_MS = 2_500;

const Args = z.object({
  url: z.url().refine((url) => LOOPBACK.has(new URL(url).hostname), "only a page served on this Mac"),
  size: z
    .string()
    .regex(/^\d+x\d+$/)
    .default("1280x800"),
  theme: z.enum(["light", "dark"]).default("light"),
  scroll: z.enum(["top", "end"]).default("top"),
  out: z
    .string()
    .regex(/^[\w.-]+\.png$/, "a file name ending in .png, never a path")
    .default("shot.png"),
});
const Shot = z.object({ data: z.string() });

// Outside the Electron shell the app finds no bridge, so the page gets one that opens no windows, and the theme it would have stored.
const bootOf = (theme: string): string => `
localStorage.setItem("cela-theme", ${JSON.stringify(theme)});
const none = () => () => undefined;
window.sidecarShell = {
  closePopup() {}, isFullScreen: false, onFullScreen: none, onPopupClosed: none, onPopupOpen: none,
  openInChrome() {}, partition: "persist:shoot", placeLights() {}, placePopup() {},
};`;

// The scroller under the middle of the window is the one a person would wheel, the reader's pane around a framed page.
const SCROLL_END = `(() => {
  let node = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
  while (node && !(node.scrollHeight > node.clientHeight && /auto|scroll/.test(getComputedStyle(node).overflowY))) node = node.parentElement;
  const scroller = node ?? document.scrollingElement;
  scroller.scrollTop = scroller.scrollHeight;
})()`;

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: { size: { type: "string" }, theme: { type: "string" }, scroll: { type: "string" }, out: { type: "string" } },
});
const args = Args.safeParse({ url: positionals[0], ...values });
if (!args.success) {
  console.error(`${z.prettifyError(args.error)}\n${USAGE}`);
  process.exit(2);
}
const { url, size, theme, scroll, out } = args.data;
const [width = 0, height = 0] = size.split("x").map(Number);

// A scale emulated over CDP misses a sandboxed frame, which runs in its own process and lays out at half its box.
const { cdp, sessionId, stop } = await openTab({ width, height, scale: 2 });
try {
  const send = (method: string, params: Record<string, unknown> = {}): Promise<unknown> =>
    cdp.send({ method, params, sessionId, timeoutMs: LOAD_MS });
  const loaded = new Promise<void>((done) => cdp.on("Page.loadEventFired", () => done()));
  await send("Page.enable");
  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 0, mobile: false });
  await send("Page.addScriptToEvaluateOnNewDocument", { source: bootOf(theme) });
  await send("Page.navigate", { url });
  await Promise.race([loaded, sleep(LOAD_MS)]);
  await sleep(SETTLE_MS);
  if (scroll === "end") {
    await send("Runtime.evaluate", { expression: SCROLL_END });
    await sleep(SETTLE_MS);
  }
  const { data } = Shot.parse(await send("Page.captureScreenshot", { format: "png" }));
  const folder = join(tmpdir(), "shoot");
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, out), Buffer.from(data, "base64"));
  console.log(join(folder, out));
} finally {
  stop();
}
