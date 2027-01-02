import { join } from "node:path";
import { app, BrowserWindow, nativeImage, nativeTheme, Notification } from "electron";
import z from "zod";
import { Desktop } from "../../../lib/desktop.ts";
import { Json } from "../../../lib/json.ts";
import { MacApp } from "../../../lib/mac-app.ts";
import { Pace } from "../../../lib/pace.ts";
import type { NoticePress } from "../../../shared/api/follow.ts";
import { MacLine, type MacNotice, type NoticeReply } from "../../../shared/types/notice.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { api } from "../api.ts";
import { ServerLines } from "../server/lines.ts";

// macOS drops the click of a notification whose object was collected.
const shown = new Map<string, Notification>();

// The press that started the app can reach it once more through the notification it finds, and an answer is given once.
const answered = new Set<string>();

const FIELD = "Write back";

const WORDS_TRIED = { every: 5000, within: 600_000 };

/** Opens its place in Sidecar. Words written in it go along, and are tried again, since nobody can press them twice. */
const point = async (press: NoticePress): Promise<void> => {
  const reach = async (): Promise<boolean> => {
    try {
      await api.follow.notice(press);
      return true;
    } catch (error) {
      console.error("[notice] the click did not reach Sidecar's server", error);
      return !press.text;
    }
  };
  await Pace.until(reach, WORDS_TRIED);
};

const pressWith = (notice: string, reply?: NoticeReply): NoticePress => ({
  notice,
  ...(reply && "text" in reply ? { text: reply.text } : {}),
});

/** Whether the answer went through. One that no longer counts is the caller's to show in Sidecar. */
const give = async (id: string, reply: NoticeReply): Promise<boolean> => {
  if (answered.has(id)) return true;
  answered.add(id);
  const { isTaken } = await api.notice.reply(id, reply).catch((error: unknown) => {
    console.error("[notice] the answer did not reach Sidecar's server", error);
    return { isTaken: false };
  });
  return isTaken;
};

const hear = (notification: Notification, open: () => void): void => {
  const { id } = notification;
  const look = (reply?: NoticeReply): void => {
    open();
    app.focus({ steal: true });
    void point(pressWith(id, reply));
  };
  const answer = async (reply: NoticeReply): Promise<void> => {
    if (!(await give(id, reply))) look(reply);
  };
  shown.set(id, notification);
  notification.on("click", () => look());
  notification.on("action", ({ actionIndex }) => void answer({ pick: actionIndex }));
  notification.on("reply", ({ reply }) => void answer({ text: reply }));
};

const pictureOf = ({ dark, light }: MacNotice["face"]): Electron.NativeImage =>
  nativeImage.createFromBuffer(Buffer.from(nativeTheme.shouldUseDarkColors ? dark : light, "base64"));

const raised = ({ answers, body, face, id, pile, subtitle, takesWords, title }: MacNotice): Notification => {
  const notification = new Notification({
    actions: answers.map((text) => ({ text, type: "button" })),
    body,
    groupId: pile,
    hasReply: takesWords,
    icon: pictureOf(face),
    id,
    replyPlaceholder: FIELD,
    subtitle,
    title,
  });
  notification.on("failed", (_event, error) => console.error(`[notice] macOS did not show it: ${error}`));
  return notification;
};

const clear = (ids: string[]): void => {
  if (!ids.length) return;
  Notification.remove(ids);
  for (const id of ids) shown.delete(id);
};

const show = (notice: MacNotice, open: () => void): void => {
  if (BrowserWindow.getFocusedWindow()) return;
  const notification = raised(notice);
  answered.delete(notice.id);
  hear(notification, open);
  notification.show();
};

// Those of a Sidecar that has closed since wait in Notification Center, with nobody left to hear their click.
const adopt = async (open: () => void): Promise<void> => {
  for (const notification of await Notification.getHistory()) hear(notification, open);
};

/** A process that ends in order takes its notifications with it, so this one kills itself. */
const showAlone = async (words: string): Promise<void> => {
  const leave = (): boolean => process.kill(process.pid, "SIGKILL");
  app.setActivationPolicy("accessory");
  await app.whenReady();
  const line = Json.parse(MacLine, words);
  if (!line) return app.exit(1);
  clear(line.clear);
  await Notification.getHistory();
  if (!line.show) return void leave();
  const notification = raised(line.show);
  notification.on("show", leave);
  notification.on("failed", () => app.exit(1));
  notification.show();
};

const ACTION = /^ACTION_(\d+)$/;
const REPLY = "REPLY_ACTION";
const PUT_AWAY = "com.apple.UNNotificationDismissActionIdentifier";

const Opener = z.object({
  actionIdentifier: z.string().default(""),
  identifier: z.string().min(1),
  userText: z.string().optional(),
});

/** A press in Notification Center while Sidecar was quit, which is what opened it. */
export interface OpeningPress {
  id: string;
  reply?: NoticeReply;
}

const replyOf = ({ actionIdentifier, userText }: z.infer<typeof Opener>): NoticeReply | undefined => {
  const pick = ACTION.exec(actionIdentifier)?.[1];
  if (pick) return { pick: Number(pick) };
  return actionIdentifier === REPLY && userText?.trim() ? { text: userText } : undefined;
};

const pressOf = (opener: unknown): OpeningPress | undefined => {
  const { data } = Opener.safeParse(opener);
  return data && { id: data.identifier, ...filled({ reply: replyOf(data) }) };
};

/** Electron asks macOS to tell of every notification with an answer that is cleared, so clearing one starts a Sidecar that was quit. */
const isPutAway = (opener: unknown): boolean => Opener.safeParse(opener).data?.actionIdentifier === PUT_AWAY;

/** Whether Sidecar is done once it took the press, because an answer that went through needs no window. */
const take = async ({ id, reply }: OpeningPress): Promise<boolean> => {
  if (reply && (await give(id, reply))) return true;
  void point(pressWith(id, reply));
  return false;
};

const listen = (open: () => void): Promise<never> => {
  void adopt(open);
  return ServerLines.follow({
    onLine: (line) => {
      clear(line.clear);
      if (line.show) show(line.show, open);
    },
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

export const Notices = { isPutAway, listen, pressOf, redrawIcon, showAlone, take };
