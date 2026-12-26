import type { ConfigSwitch } from "../types/config.ts";
import { request } from "./request.ts";

export const power = {
  awake: (): Promise<ConfigSwitch> => request("/api/power/awake"),
  setAwake: (body: ConfigSwitch): Promise<void> => request("/api/power/awake", { body, method: "PUT" }),
};
