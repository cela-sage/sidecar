import { setTimeout as sleep } from "node:timers/promises";
import type { Cdp } from "../support/browser/cdp.ts";
import type { LivePage } from "../support/browser/page.ts";

interface TraceEvent {
  name: string;
  ph: string;
  pid: number;
  tid: number;
  dur?: number;
  tdur?: number;
  args?: { name?: string };
}

interface Metrics {
  layouts: number;
  styles: number;
  heapBytes: number;
  nodes: number;
  listeners: number;
}

export interface IdleWindow {
  cpu: Record<string, number>;
  mainThreadPercent: number;
  microtaskMs: number;
  layoutsPerSecond: number;
  stylesPerSecond: number;
  framesPerSecond: number;
  paintsPerSecond: number;
  heapBytes: number;
  nodes: number;
  listeners: number;
  requests: Record<string, { count: number; bytes: number }>;
  streamed: Record<string, number>;
  animations: Record<string, number>;
}

export interface IdleProbe {
  measure: (seconds: number) => Promise<IdleWindow>;
  settled: () => Promise<Metrics>;
}

const TRACE_START_MS = 120_000;
const CATEGORIES = [
  "toplevel",
  "devtools.timeline",
  "disabled-by-default-devtools.timeline",
  "disabled-by-default-devtools.timeline.frame",
];

const COUNTED_ANIMATIONS = `(() => {
  const inView = (el) => {
    const box = el.getBoundingClientRect();
    if (!box.width || !box.height) return false;
    if (box.bottom <= 0 || box.right <= 0 || box.top >= innerHeight || box.left >= innerWidth) return false;
    for (let up = el.parentElement; up; up = up.parentElement) {
      const style = getComputedStyle(up);
      if (style.visibility === "hidden" || style.opacity === "0") return false;
      if (style.overflow === "visible") continue;
      const clip = up.getBoundingClientRect();
      if (box.bottom <= clip.top || box.top >= clip.bottom || box.right <= clip.left || box.left >= clip.right) return false;
    }
    return true;
  };
  const rows = {};
  for (const one of document.getAnimations()) {
    const el = one.effect && one.effect.target;
    if (one.playState !== "running" || !el) continue;
    const key = (one.animationName || one.transitionProperty || "script") + (inView(el) ? " in view" : " out of view");
    rows[key] = (rows[key] || 0) + 1;
  }
  return rows;
})()`;

const metricsOf = async (page: LivePage): Promise<Metrics> => {
  const { metrics } = await page.send<{ metrics: { name: string; value: number }[] }>("Performance.getMetrics");
  const read = (name: string): number => metrics.find((one) => one.name === name)?.value ?? 0;
  return {
    layouts: read("LayoutCount"),
    styles: read("RecalcStyleCount"),
    heapBytes: read("JSHeapUsedSize"),
    nodes: read("Nodes"),
    listeners: read("JSEventListeners"),
  };
};

const cpuOf = async (cdp: Cdp): Promise<Record<string, number>> => {
  const { processInfo } = await cdp.send<{ processInfo: { type: string; cpuTime: number }[] }>(
    "SystemInfo.getProcessInfo",
  );
  const total: Record<string, number> = {};
  for (const { type, cpuTime } of processInfo) total[type] = (total[type] ?? 0) + cpuTime;
  return total;
};

const perSecond = (count: number, seconds: number): number => Math.round((count / seconds) * 10) / 10;

export const attachProbe = async (cdp: Cdp, page: LivePage): Promise<IdleProbe> => {
  const collected: TraceEvent[] = [];
  let finishTrace: (() => void) | undefined;
  cdp.on("Tracing.dataCollected", ({ value }) => collected.push(...(value as TraceEvent[])));
  cdp.on("Tracing.tracingComplete", () => finishTrace?.());

  const paths = new Map<string, string>();
  let requests: IdleWindow["requests"] = {};
  let streamed: IdleWindow["streamed"] = {};
  cdp.on("Network.requestWillBeSent", ({ requestId, request }) => {
    const { pathname } = new URL((request as { url: string }).url);
    paths.set(requestId as string, pathname);
    (requests[pathname] ??= { count: 0, bytes: 0 }).count += 1;
  });
  cdp.on("Network.loadingFinished", ({ requestId, encodedDataLength }) => {
    const row = requests[paths.get(requestId as string) ?? ""];
    if (row) row.bytes += encodedDataLength as number;
  });
  cdp.on("Network.eventSourceMessageReceived", ({ eventName }) => {
    streamed[eventName as string] = (streamed[eventName as string] ?? 0) + 1;
  });
  await page.send("Performance.enable", { timeDomain: "threadTicks" });
  await page.send("Network.enable");

  const settled = async (): Promise<Metrics> => {
    await page.send("HeapProfiler.collectGarbage");
    return metricsOf(page);
  };

  const measure = async (seconds: number): Promise<IdleWindow> => {
    requests = {};
    streamed = {};
    collected.length = 0;
    await cdp.send(
      "Tracing.start",
      { transferMode: "ReportEvents", traceConfig: { includedCategories: CATEGORIES, excludedCategories: ["*"] } },
      undefined,
      TRACE_START_MS,
    );
    const [cpuThen, then] = [await cpuOf(cdp), await metricsOf(page)];
    await sleep(seconds * 1000);
    const [cpuNow, now] = [await cpuOf(cdp), await metricsOf(page)];
    const traced = new Promise<void>((done) => (finishTrace = done));
    await cdp.send("Tracing.end");
    await traced;
    const animations = await page.run<IdleWindow["animations"]>(COUNTED_ANIMATIONS);
    const heap = await settled();

    const threads = new Map<string, string>();
    for (const { name, pid, tid, args } of collected)
      if (name === "thread_name") threads.set(`${pid}:${tid}`, args?.name ?? "");
    let mainMs = 0;
    let microtaskMs = 0;
    let frames = 0;
    let paints = 0;
    for (const { name, ph, pid, tid, tdur = 0, dur = 0 } of collected) {
      if (name === "DrawFrame") frames += 1;
      if (name === "Paint") paints += 1;
      if (ph !== "X" || threads.get(`${pid}:${tid}`) !== "CrRendererMain") continue;
      const ms = (tdur || dur) / 1000;
      if (name === "RunTask") mainMs += ms;
      if (name === "BlinkScheduler_PerformMicrotaskCheckpoint") microtaskMs += ms;
    }
    collected.length = 0;

    return {
      cpu: Object.fromEntries(
        Object.keys(cpuNow).map((type) => [
          type,
          Math.round((((cpuNow[type] ?? 0) - (cpuThen[type] ?? 0)) / seconds) * 1000) / 10,
        ]),
      ),
      mainThreadPercent: Math.round((mainMs / (seconds * 1000)) * 1000) / 10,
      microtaskMs: Math.round(microtaskMs),
      layoutsPerSecond: perSecond(now.layouts - then.layouts, seconds),
      stylesPerSecond: perSecond(now.styles - then.styles, seconds),
      framesPerSecond: perSecond(frames, seconds),
      paintsPerSecond: perSecond(paints, seconds),
      heapBytes: heap.heapBytes,
      nodes: heap.nodes,
      listeners: heap.listeners,
      requests,
      streamed,
      animations,
    };
  };

  return { measure, settled };
};
