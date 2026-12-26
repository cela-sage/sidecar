import type { ConfigSwitch } from "../types/config.ts";
import type { WrapView } from "../types/wrap.ts";
import { request } from "./request.ts";

export const wrap = {
  /** Has Chief of Staff offer to have everyone wrap up. */
  offer: (): Promise<void> => request("/api/wrap/offer", { method: "POST" }),
  resuming: (): Promise<ConfigSwitch> => request("/api/wrap/resuming"),
  setResuming: (body: ConfigSwitch): Promise<void> => request("/api/wrap/resuming", { body, method: "PUT" }),
  view: (): Promise<WrapView> => request("/api/wrap"),
};
