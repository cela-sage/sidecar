import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import z from "zod";
import { type BrowserTab, openTab } from "./tab.ts";

export interface FilmLook {
  path: string;
  /** Seconds into the film. Left out, the frames are spread over all of it. */
  at?: number[];
}

export interface FilmFrame {
  at: number;
  png: Buffer;
}

const SPREAD = 6;
const WIDTH = 960;
const LOADS_MS = 15_000;
const SHOWS_MS = 5_000;
const PAGE = `<!doctype html><style>*{margin:0}video{display:block;width:100vw;height:100vh}</style><video muted preload="auto"></video>`;

const Answer = z.object({
  exceptionDetails: z
    .object({ exception: z.object({ description: z.string() }).partial() })
    .partial()
    .optional(),
  result: z.object({ value: z.unknown() }).partial(),
});
const Size = z.object({ duration: z.number().catch(0), height: z.number().positive(), width: z.number().positive() });
const Shot = z.object({ data: z.string() });

const evaluate = async ({ cdp, sessionId }: BrowserTab, expression: string): Promise<unknown> => {
  const params = { awaitPromise: true, expression, returnByValue: true };
  const { exceptionDetails, result } = Answer.parse(await cdp.send({ method: "Runtime.evaluate", params, sessionId }));
  if (exceptionDetails) throw new Error("Chrome cannot play this film");
  return result.value;
};

const opened = async (tab: BrowserTab, path: string): Promise<z.infer<typeof Size>> => {
  const loaded = `new Promise((done, failed) => {
    const film = document.querySelector("video");
    film.onloadeddata = () => done({ duration: film.duration, height: film.videoHeight, width: film.videoWidth });
    film.onerror = failed;
    setTimeout(failed, ${LOADS_MS});
    film.src = ${JSON.stringify(pathToFileURL(path).href)};
  })`;
  return Size.parse(await evaluate(tab, loaded));
};

// A frame that is up already is never presented again, so the wait for one ends by itself.
const shown = (at: number): string => `new Promise((done) => {
  const film = document.querySelector("video");
  film.requestVideoFrameCallback(() => requestAnimationFrame(() => done()));
  setTimeout(done, ${SHOWS_MS});
  film.currentTime = ${at};
})`;

const spread = (duration: number): number[] =>
  Array.from({ length: SPREAD }, (_, place) => Math.round(((place + 0.5) / SPREAD) * duration * 10) / 10);

const shoot = async (tab: BrowserTab, { path, at }: FilmLook): Promise<FilmFrame[]> => {
  const { cdp, sessionId } = tab;
  const { duration, height, width } = await opened(tab, path);
  const size = { height: Math.round((WIDTH * height) / width), width: WIDTH };
  const params = { ...size, deviceScaleFactor: 1, mobile: false };
  await cdp.send({ method: "Emulation.setDeviceMetricsOverride", params, sessionId });
  const frames: FilmFrame[] = [];
  for (const second of at ?? spread(duration)) {
    await evaluate(tab, shown(second));
    const { data } = Shot.parse(
      await cdp.send({ method: "Page.captureScreenshot", params: { format: "png" }, sessionId }),
    );
    frames.push({ at: second, png: Buffer.from(data, "base64") });
  }
  return frames;
};

/** Frames of a film, taken by the installed Chrome, which plays what the app itself plays. */
const frames = async (look: FilmLook): Promise<FilmFrame[]> => {
  const folder = mkdtempSync(join(tmpdir(), "sidecar-film-"));
  const page = join(folder, "film.html");
  writeFileSync(page, PAGE);
  const tab = await openTab({ height: 720, width: WIDTH }).catch((error: unknown) => {
    rmSync(folder, { force: true, recursive: true });
    throw error;
  });
  const { cdp, sessionId, stop } = tab;
  try {
    const loaded = new Promise<void>((done) => cdp.on("Page.loadEventFired", () => done()));
    await cdp.send({ method: "Page.enable", sessionId });
    await cdp.send({ method: "Page.navigate", params: { url: pathToFileURL(page).href }, sessionId });
    await loaded;
    return await shoot(tab, look);
  } finally {
    stop();
    rmSync(folder, { force: true, recursive: true });
  }
};

export const Film = { frames };
