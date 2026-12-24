import { execFile } from "node:child_process";
import { errorText } from "../../../lib/text.ts";
import { EventListeners } from "../event/index.ts";

export interface Notice {
  title: string;
  subtitle: string;
  text: string;
}

export type Raised = "page" | "mac";

const NOTIFY = `on run argv
  display notification (item 1 of argv) with title (item 2 of argv) subtitle (item 3 of argv)
end run`;

const mac = ({ title, subtitle, text }: Notice): void => {
  execFile("osascript", ["-e", NOTIFY, text, title, subtitle], { timeout: 10_000 }, (error) => {
    if (error) console.warn(`sidecar: the notification "${title}" did not show: ${errorText(error)}`);
  });
};

// An open Sidecar raises its own notification, whose click opens the task, where osascript's opens Script Editor.
const raise = (notice: Notice): Raised => {
  if (EventListeners.count()) return "page";
  mac(notice);
  return "mac";
};

export const TaskNotice = { mac, raise };
