import { once } from "node:events";
import { sendJsonLines } from "~~/server/utils/json-lines";
import { Mac } from "~~/server/utils/notice/mac";
import type { MacNotice } from "~~/shared/types/notice";

// Held open by the app for as long as it runs, which is how the server knows it can show a notification.
export default defineEventHandler((event): Promise<void> =>
  sendJsonLines<MacNotice>(event, async ({ onLine, signal }) => {
    const leave = Mac.join(onLine);
    await once(signal, "abort");
    leave();
  }),
);
