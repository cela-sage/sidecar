import type { StillNeeded } from "../types/desktop.ts";
import { request } from "./request.ts";

export const desktop = {
  close: (signal?: AbortSignal): Promise<void> => request("/api/desktop/closing", { method: "POST", signal }),
  stillNeeded: (signal?: AbortSignal): Promise<StillNeeded> => request("/api/desktop/closing", { signal }),
};
