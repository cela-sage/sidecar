import { once } from "node:events";
import { sendJsonLines } from "~~/server/utils/json-lines";
import { DesktopApp } from "~~/server/utils/desktop";
import { Mac } from "~~/server/utils/notice/mac";
import type { MacLine } from "~~/shared/types/notice";

// Held open by the app for as long as it runs, which is how the server knows it can show a notification.
export default defineEventHandler((event): Promise<void> =>
  sendJsonLines<MacLine>(event, async ({ onLine, signal }) => {
    const leave = Mac.join(onLine);
    const attending = DesktopApp.attend(event);
    await once(signal, "abort");
    leave();
    await attending;
    DesktopApp.leave(event);
  }),
);
