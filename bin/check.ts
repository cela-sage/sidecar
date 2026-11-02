import { basename, dirname } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { Sidecar, expandHome } from "../lib/sidecar/paths.ts";
import { Refusal } from "../lib/sidecar/refusal.ts";
import { Resolve } from "../lib/sidecar/resolve.ts";
import { Cdp } from "../tools/render-check/cdp.ts";
import { launchChrome } from "../tools/render-check/chrome.ts";
import { wirePageEvents } from "../tools/render-check/page-events.ts";
import type { PageEvent } from "../tools/render-check/types.ts";
import { Server } from "./server.ts";

const USAGE = "usage: sidecar check <slug|path>";

const slugOf = (given: string): string => {
  if (!given.includes("/")) return Resolve.slug(Resolve.path(given));
  const path = expandHome(given);
  if (dirname(path) !== Sidecar.artifacts()) throw new Refusal(`${given} is not in ${Sidecar.artifacts()}`);
  return Resolve.slug(Resolve.path(basename(path)));
};

// Served by the route the pane and the chat's frame use, so the review layer is gone and only the author's scripts run.
const eventsOf = async (slug: string): Promise<PageEvent[]> => {
  const chrome = await launchChrome(1280, 800, 20_000).catch((error: Error) => {
    throw new Refusal(error.message);
  });
  try {
    const cdp = await Cdp.connect(chrome.wsUrl, 10_000);
    const { targetId } = await cdp.send<{ targetId: string }>("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await cdp.send<{ sessionId: string }>("Target.attachToTarget", { flatten: true, targetId });
    const events: PageEvent[] = [];
    wirePageEvents(cdp, events);
    const loaded = new Promise<void>((done) => cdp.on("Page.loadEventFired", () => done()));
    for (const domain of ["Page", "Runtime", "Network"]) await cdp.send(`${domain}.enable`, {}, sessionId);
    const url = `${Server.loopback}/artifact/${encodeURIComponent(slug)}`;
    await cdp.send("Page.navigate", { url }, sessionId, 30_000);
    await Promise.race([loaded, sleep(20_000)]);
    await sleep(1_500);
    cdp.close();
    return events;
  } finally {
    chrome.stop();
  }
};

const run = async ([given]: string[]): Promise<number> => {
  if (!given) return (console.log(USAGE), 2);
  if (!(await Server.isUp()) && (await Server.start()) !== 0) return 1;
  try {
    const slug = slugOf(given);
    const events = await eventsOf(slug);
    for (const { kind, detail } of events) console.log(`${kind}: ${detail}`);
    console.log(events.length ? `${slug}: ${events.length} failure(s), fix them before you send the path` : `${slug}: runs clean`);
    return events.length ? 1 : 0;
  } catch (error) {
    if (!(error instanceof Refusal)) throw error;
    console.error(`sidecar check: ${error.message}`);
    return error.code;
  }
};

export const CheckCommand = { USAGE, run };
