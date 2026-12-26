import type { Helper } from "../types/helper.ts";
import { request, route } from "./request.ts";

export const helper = {
  list: (): Promise<Helper[]> => request("/api/helpers"),
  home: (id: string): Promise<Helper> => request(route`/api/helpers/${id}/home`, { method: "POST" }),
  seen: (id: string): Promise<Helper> => request(route`/api/helpers/${id}/seen`, { method: "POST" }),
};
