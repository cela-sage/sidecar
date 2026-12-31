import type { Wait } from "../types/wait.ts";
import { request, route } from "./request.ts";

export const wait = {
  list: (key: string): Promise<Wait[]> => request(route`/api/sessions/${key}/waits`),
  forget: (id: string): Promise<string> => request(route`/api/waits/${id}`, { method: "DELETE" }),
};
