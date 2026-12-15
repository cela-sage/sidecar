import { setTimeout as sleep } from "node:timers/promises";
import z from "zod";
import { Refusal } from "../../lib/sidecar/refusal.ts";
import { type PageEvent, wirePageEvents } from "../../lib/browser/page-events.ts";
import { openTab } from "../../lib/browser/tab.ts";
import { ServerCall } from "../client.ts";

const USAGE = "usage: sidecar check <slug|path>";

const Resolved = z.object({ slug: z.string() });

const slugOf = async (given: string): Promise<string> => {
  const body = { given: ServerCall.givenOf(given), session: ServerCall.sessionOf() };
  const { slug } = await ServerCall.post({
    address: ServerCall.loopback,
    path: "/api/cli/resolve",
    body,
    reply: Resolved,
  });
  return slug;
};

// Served by the route the chat's frame uses, whose own policy sandboxes the page, so only the author's scripts run, on an origin the API refuses.
const eventsOf = async (slug: string): Promise<PageEvent[]> => {
  const { cdp, sessionId, stop } = await openTab({ width: 1280, height: 800 }).catch((error: Error) => {
    throw new Refusal(error.message);
  });
  try {
    const events: PageEvent[] = [];
    wirePageEvents(cdp, events);
    const loaded = new Promise<void>((done) => cdp.on("Page.loadEventFired", () => done()));
    for (const domain of ["Page", "Runtime", "Network"]) await cdp.send({ method: `${domain}.enable`, sessionId });
    const url = `${ServerCall.loopback}/artifact/${encodeURIComponent(slug)}?framed=light`;
    await cdp.send({ method: "Page.navigate", params: { url }, sessionId, timeoutMs: 30_000 });
    await Promise.race([loaded, sleep(20_000)]);
    await sleep(1_500);
    return events;
  } finally {
    stop();
  }
};

const run = async ([given]: string[]): Promise<number> => {
  if (!given) return (console.log(USAGE), 2);
  try {
    const slug = await slugOf(given);
    const events = await eventsOf(slug);
    for (const { kind, detail } of events) console.log(`${kind}: ${detail}`);
    console.log(
      events.length ? `${slug}: ${events.length} failure(s), fix them before you send the path` : `${slug}: runs clean`,
    );
    return events.length ? 1 : 0;
  } catch (error) {
    if (!(error instanceof Refusal)) throw error;
    console.error(`sidecar check: ${error.message}`);
    return error.code;
  }
};

export const CheckCommand = { USAGE, run };
