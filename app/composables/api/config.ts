import type { ConfigChange, ConfigList } from "~~/shared/types/conversation/config";
import { request, route } from "./request.ts";

export const config = {
  list: (key: string): Promise<ConfigList> => request(route`/api/sessions/${key}/config`),
  set: (key: string, body: { key: string; value: unknown }): Promise<ConfigChange> =>
    request(route`/api/sessions/${key}/config`, { body, method: "POST" }),
};
