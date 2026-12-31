import type { ConfigSwitch } from "../types/config.ts";
import { request } from "./request.ts";

export const menuBar = {
  shown: (): Promise<ConfigSwitch> => request("/api/menu-bar/shown"),
  show: (body: ConfigSwitch): Promise<void> => request("/api/menu-bar/shown", { body, method: "PUT" }),
};
