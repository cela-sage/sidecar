import { once } from "node:events";
import { sendJsonLines } from "~~/server/utils/json-lines";
import { MenuBar } from "~~/server/utils/menu-bar";
import type { MenuBarSeen } from "~~/shared/types/desktop";

export default defineEventHandler((event): Promise<void> =>
  sendJsonLines<MenuBarSeen>(event, async ({ onLine, signal }) => {
    const leave = MenuBar.follow(onLine);
    await once(signal, "abort");
    leave();
  }),
);
