import { once } from "node:events";
import { sendJsonLines } from "~~/server/utils/json-lines";
import { Power } from "~~/server/utils/power";
import type { ConfigSwitch } from "~~/shared/types/config";

// Held open by the app, since the Mac stays awake only for as long as the app itself asks it to.
export default defineEventHandler((event): Promise<void> =>
  sendJsonLines<ConfigSwitch>(event, async ({ onLine, signal }) => {
    const leave = Power.follow(onLine);
    await once(signal, "abort");
    leave();
  }),
);
