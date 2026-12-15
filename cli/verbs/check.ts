import { setTimeout as sleep } from "node:timers/promises";
import z from "zod";
import { Refusal } from "../../lib/sidecar/refusal.ts";
import { type PageEvent, wirePageEvents } from "../../lib/browser/page-events.ts";
import { openTab } from "../../lib/browser/tab.ts";
import { ServerCall } from "../client.ts";

const USAGE = "usage: sidecar check <slug|path>";

const Resolved = z.object({ slug: z.string() });
const Body = z.object({ body: z.string(), base64Encoded: z.boolean() });
const Paused = z.object({
  requestId: z.string(),
  responseStatusCode: z.number().default(200),
  responseHeaders: z.array(z.object({ name: z.string(), value: z.string() })).default([]),
});
const SANDBOX = { name: "Content-Security-Policy", value: "sandbox allow-scripts" };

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

// Served by the route the chat's frame uses, under that frame's allow-scripts sandbox, so only the author's scripts run, on an origin the API refuses.
const eventsOf = async (slug: string): Promise<PageEvent[]> => {
  const { cdp, sessionId, stop } = await openTab({ width: 1280, height: 800 }).catch((error: Error) => {
    throw new Refusal(error.message);
  });
  try {
    const events: PageEvent[] = [];
    wirePageEvents(cdp, events);
    const loaded = new Promise<void>((done) => cdp.on("Page.loadEventFired", () => done()));
    for (const domain of ["Page", "Runtime", "Network"]) await cdp.send({ method: `${domain}.enable`, sessionId });
    // Chrome drops a policy that Fetch.continueResponse adds, so the page is fulfilled again with it, and a redirect, which runs nothing, goes on.
    const sandbox = async (paused: z.output<typeof Paused>): Promise<void> => {
      const { requestId, responseStatusCode: responseCode, responseHeaders } = paused;
      if (responseCode >= 300 && responseCode < 400)
        return void (await cdp.send({ method: "Fetch.continueRequest", params: { requestId }, sessionId }));
      const read = Body.parse(await cdp.send({ method: "Fetch.getResponseBody", params: { requestId }, sessionId }));
      const body = read.base64Encoded ? read.body : Buffer.from(read.body).toString("base64");
      const params = { requestId, responseCode, responseHeaders: [...responseHeaders, SANDBOX], body };
      await cdp.send({ method: "Fetch.fulfillRequest", params, sessionId });
    };
    cdp.on("Fetch.requestPaused", (params) => {
      const paused = Paused.safeParse(params);
      if (!paused.success) return;
      sandbox(paused.data).catch((error: Error) => {
        events.push({ kind: "exception", detail: `the check could not sandbox the page: ${error.message}` });
        const { requestId } = paused.data;
        void cdp.send({
          method: "Fetch.failRequest",
          params: { requestId, errorReason: "BlockedByClient" },
          sessionId,
        });
      });
    });
    const patterns = [{ urlPattern: "*/artifact/*", requestStage: "Response" }];
    await cdp.send({ method: "Fetch.enable", params: { patterns }, sessionId });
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
