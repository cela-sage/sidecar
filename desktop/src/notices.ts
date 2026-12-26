import { app, BrowserWindow, Notification } from "electron";
import z from "zod";
import { Json } from "../../lib/json.ts";
import { MacNotice } from "../../shared/types/notice.ts";
import { api } from "./api.ts";
import { ServerLines } from "./server/lines.ts";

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

/** Shows what the server says to, also with the window closed. */
const listen = (open: () => void): Promise<never> => {
  void adopt(open);
  return ServerLines.follow({
    onLine: (notice) => show(notice, open),
    path: "/api/desktop/notices",
    schema: MacNotice,
  });
};

export const Notices = { goTo, listen, showAlone };
