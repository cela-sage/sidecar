import { get, type IncomingMessage } from "node:http";
import { createInterface } from "node:readline";
import { setTimeout as sleep } from "node:timers/promises";
import { app, BrowserWindow, Notification } from "electron";
import z from "zod";
import { Json } from "../../lib/json.ts";
import { SidecarServer } from "../../lib/server/address.ts";
import { MacNotice } from "../../shared/types/notice.ts";
import { api } from "./api.ts";

const RETRY_MS = 2000;

// macOS drops the click of a notification whose object was collected.
const shown = new Map<string, Notification>();

const point = async ({ id, place }: Pick<MacNotice, "id" | "place">): Promise<void> => {
  await (place ? api.follow.point(place) : api.follow.notice(id)).catch((error: unknown) =>
    console.error("[notice] the click did not reach Sidecar's server", error),
  );
};

const raised = ({ body, id, title }: MacNotice): Notification => {
  const notification = new Notification({ body, id, title });
  shown.set(id, notification);
  notification.on("failed", (_event, error) => console.error(`[notice] macOS did not show it: ${error}`));
  return notification;
};

const show = (notice: MacNotice, open: () => void): void => {
  if (BrowserWindow.getFocusedWindow()) return;
  const notification = raised(notice);
  notification.on("click", () => {
    open();
    void point(notice);
  });
  notification.show();
};

// Those of a Sidecar that has closed since wait in Notification Center, with nobody left to hear their click.
const adopt = async (open: () => void): Promise<void> => {
  for (const notification of await Notification.getHistory()) {
    const { id } = notification;
    shown.set(id, notification);
    notification.on("click", () => {
      open();
      void point({ id });
    });
  }
};

/** Shows one notice without opening Sidecar. A process that ends in order takes its notifications with it, so this one kills itself. */
const showAlone = async (words: string): Promise<void> => {
  app.setActivationPolicy("accessory");
  await app.whenReady();
  const notice = Json.parse(MacNotice, words);
  if (!notice) return app.exit(1);
  const notification = raised(notice);
  notification.on("show", () => process.kill(process.pid, "SIGKILL"));
  notification.on("failed", () => app.exit(1));
  notification.show();
};

const Clicked = z.object({ identifier: z.string().min(1) });

/** Goes where the notification that opened Sidecar points, when one did. */
const goTo = async (opener: unknown): Promise<void> => {
  const { data } = Clicked.safeParse(opener);
  if (data) await point({ id: data.identifier });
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
  void adopt(open);
  for (;;) {
    await hear(open).catch(() => undefined);
    await sleep(RETRY_MS);
  }
};

export const Notices = { goTo, listen, showAlone };
