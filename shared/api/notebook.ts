import { request, route } from "./request.ts";

export const notebook = {
  interrupt: (slug: string): Promise<void> => request(route`/api/notebooks/${slug}/interrupt`, { method: "POST" }),
  restart: (slug: string): Promise<void> => request(route`/api/notebooks/${slug}/restart`, { method: "POST" }),
  run: (slug: string, cells?: string[]): Promise<void> =>
    request(route`/api/notebooks/${slug}/run`, { body: { cells }, method: "POST" }),
};
