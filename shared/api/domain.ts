import { request, route } from "./request.ts";

export const domain = {
  rename: (slug: string, title: string): Promise<void> =>
    request(route`/api/domains/${slug}/title`, { body: { title }, method: "PUT" }),
  setIcon: (slug: string, icon: string): Promise<void> =>
    request(route`/api/domains/${slug}/icon`, { body: { icon }, method: "PUT" }),
};
