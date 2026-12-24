import { execFile } from "node:child_process";
import { SidecarConfig } from "../../../lib/config.ts";
import { errorText } from "../../../lib/text.ts";
import type { MacNotice } from "../../../shared/types/notice.ts";

type Show = (notice: MacNotice) => void;

const NOTIFY = `on run argv
  display notification (item 2 of argv) with title (item 1 of argv)
end run`;

const shells = new Set<Show>();

const viaScript = ({ title, body }: MacNotice): void => {
  execFile("osascript", ["-e", NOTIFY, title, body], { timeout: 10_000 }, (error) => {
    if (error) console.warn(`[notice] the Mac did not show "${title}": ${errorText(error)}`);
  });
};

/** Hands an app that runs every notification, until it leaves. */
const join = (show: Show): (() => void) => {
  shells.add(show);
  return () => void shells.delete(show);
};

const isOn = (): boolean => SidecarConfig.read().macNotices ?? true;

// The running app shows it, since a click there opens its place, where macOS ties osascript's to Script Editor.
const show = (notice: MacNotice): void => {
  if (!isOn()) return;
  if (!shells.size) return viaScript(notice);
  for (const shell of shells) shell(notice);
};

export const Mac = { isOn, join, show };
