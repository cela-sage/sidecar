import type { Helper } from "~~/shared/types/helper";
import { request, route } from "./request.ts";

export const helper = {
  list: (): Promise<Helper[]> => request("/api/helpers"),
  /** Sends it home before its job is done. */
  home: (id: string): Promise<Helper> => request(route`/api/helpers/${id}/home`, { method: "POST" }),
  /** The user has read what it found, which sends it home. */
  seen: (id: string): Promise<Helper> => request(route`/api/helpers/${id}/seen`, { method: "POST" }),
};
