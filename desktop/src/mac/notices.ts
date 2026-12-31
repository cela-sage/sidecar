import { join } from "node:path";
import { app, BrowserWindow, Notification } from "electron";
import z from "zod";
import { Desktop } from "../../../lib/desktop.ts";
import { Json } from "../../../lib/json.ts";
import { MacApp } from "../../../lib/mac-app.ts";
import { MacLine, MacNotice } from "../../../shared/types/notice.ts";
import { api } from "../api.ts";
import { ServerLines } from "../server/lines.ts";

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

const clear = (id: string): void => {
  shown.get(id)?.close();
  shown.delete(id);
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

/** A process that ends in order takes its notifications with it, so this one kills itself. */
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

const goTo = async (opener: unknown): Promise<void> => {
  const { data } = Clicked.safeParse(opener);
  if (data) await point({ id: data.identifier });
};

const listen = (open: () => void): Promise<never> => {
  void adopt(open);
  return ServerLines.follow({
    onLine: (line) => ("clear" in line ? clear(line.clear) : show(line, open)),
    path: "/api/desktop/notices",
    schema: MacLine,
  });
};

// On every start, since macOS never says which icon it kept, and it redraws nothing where that one is right.
const redrawIcon = async (): Promise<void> => {
  if (!app.isPackaged) return;
  await MacApp.redrawIcon(join(__dirname, Desktop.iconRedraw)).catch((error: unknown) =>
    console.error("[notice] macOS may keep an old icon on them", error),
  );
};

export const Notices = { goTo, listen, redrawIcon, showAlone };
