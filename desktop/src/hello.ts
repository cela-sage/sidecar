import { request } from "node:http";
import { setTimeout as sleep } from "node:timers/promises";
import type { BrowserWindow, OnBeforeSendHeadersListenerDetails } from "electron";
import z from "zod";
import { Desktop } from "../../lib/desktop.ts";
import { Json } from "../../lib/json.ts";
import { SidecarServer } from "../../lib/server/address.ts";
import type { DesktopHello } from "../../shared/types/desktop.ts";

const Reply = z.object({ token: z.string().min(1) }) satisfies z.ZodType<DesktopHello>;

let token: Promise<string | undefined> | undefined;

// Node's own http, so the server traces the connection to this process, which carries the app's signature, and not to Chromium's network service.
const ask = (): Promise<string | undefined> =>
  new Promise((done) => {
    const url = `${SidecarServer.loopback}${Desktop.hello.path}`;
    const asking = request(url, { method: "POST", timeout: 15_000 }, (reply) => {
      let body = "";
      reply.setEncoding("utf8");
      reply.on("data", (chunk: string) => {
        body += chunk;
      });
      reply.on("end", () => {
        const got = Json.parse(Reply, body)?.token;
        if (!got) console.error(`[hello] Sidecar's server refused the app: ${reply.statusCode} ${body.slice(0, 200)}`);
        done(got);
      });
    });
    asking.on("timeout", () => asking.destroy(new Error("no answer in 15 seconds")));
    asking.on("error", (error) => {
      console.error(`[hello] the app could not say hello to Sidecar's server: ${String(error)}`);
      done(undefined);
    });
    asking.end();
  });

// A failed hello stands for a few seconds, so a server that refuses or predates it is asked once per burst and a restarted one is found again.
const forgetLater = async (asking: Promise<string | undefined>): Promise<void> => {
  if (await asking) return;
  await sleep(5000);
  if (token === asking) token = undefined;
};

// One hello serves until a 401 says the server restarted.
const held = (): Promise<string | undefined> => {
  if (token) return token;
  const asking = ask();
  token = asking;
  void forgetLater(asking);
  return asking;
};

// A 401 says the server restarted and the token went with it.
const forget = (): void => {
  token = undefined;
};

type RequestDetails = Pick<OnBeforeSendHeadersListenerDetails, "frame" | "webContentsId">;

const isTopFrameOf = (win: BrowserWindow, { frame, webContentsId }: RequestDetails): boolean =>
  webContentsId === win.webContents.id && !!frame && !frame.parent;

// Only the window's top frame sends the token, and Electron keeps one listener per session for each event, so a second one would silently replace these.
const prove = (win: BrowserWindow): void => {
  const server = new URL(SidecarServer.url);
  const filter = { urls: [`${server.origin}/api/*`, `ws://${server.host}/api/*`] };
  const { webRequest } = win.webContents.session;
  webRequest.onBeforeSendHeaders(filter, async (details, done) => {
    if (!isTopFrameOf(win, details)) return done({});
    const proof = await held();
    done(proof ? { requestHeaders: { ...details.requestHeaders, [Desktop.hello.header]: proof } } : {});
  });
  webRequest.onHeadersReceived(filter, (details, done) => {
    if (details.statusCode === 401 && isTopFrameOf(win, details)) forget();
    done({});
  });
};

export const Hello = { forget, held, prove };
