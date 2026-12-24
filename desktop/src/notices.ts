import { get, type IncomingMessage } from "node:http";
import { createInterface } from "node:readline";
import { setTimeout as sleep } from "node:timers/promises";
import { BrowserWindow, Notification } from "electron";
import { Json } from "../../lib/json.ts";
import { SidecarServer } from "../../lib/server/address.ts";
import { MacNotice } from "../../shared/types/notice.ts";

const RETRY_MS = 2000;

// macOS drops the click of a notification whose object was collected.
const shown = new Map<string, Notification>();

const point = async (place: MacNotice["place"]): Promise<void> => {
  if (!place) return;
  await fetch(`${SidecarServer.loopback}/api/follow`, {
    body: JSON.stringify({ place }),
    headers: { "content-type": "application/json" },
    method: "POST",
  }).catch((error: unknown) => console.error("[notice] the click did not reach Sidecar's server", error));
};

const show = ({ body, id, place, title }: MacNotice, open: () => void): void => {
  if (BrowserWindow.getFocusedWindow()) return;
  const notification = new Notification({ body, id, title });
  shown.set(id, notification);
  notification.on("click", () => {
    open();
    void point(place);
  });
  notification.on("failed", (_event, error) => console.error(`[notice] macOS did not show it: ${error}`));
  notification.show();
};

const opened = (): Promise<IncomingMessage> =>
  new Promise((done, failed) => {
    get(`${SidecarServer.loopback}/api/desktop/notices`, done).on("error", failed);
  });

const hear = async (open: () => void): Promise<void> => {
  for await (const line of createInterface({ input: await opened() })) {
    const notice = Json.parse(MacNotice, line);
    if (notice) show(notice, open);
  }
};

/** Shows what the server says to for as long as the app runs, also with its window closed, and finds a restarted server again. */
const listen = async (open: () => void): Promise<never> => {
  for (;;) {
    await hear(open).catch(() => undefined);
    await sleep(RETRY_MS);
  }
};

export const Notices = { listen };
