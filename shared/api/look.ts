import type { ColorPicks, FacePicks, GivenColor, LookColor } from "../types/look.ts";
import { request, route } from "./request.ts";

export const look = {
  colors: (slug: string): Promise<ColorPicks> => request(route`/api/looks/colors/${slug}`),
  faces: (key: string, rows: number): Promise<FacePicks> =>
    request(route`/api/looks/faces/${key}`, { query: { rows } }),
  more: (key: string): Promise<void> => request(route`/api/looks/faces/${key}/more`, { method: "POST" }),
  paint: (slug: string, color: LookColor): Promise<void> =>
    request(route`/api/looks/colors/${slug}`, { body: { color }, method: "PUT" }),
  tint: (project: string, color: GivenColor): Promise<void> =>
    request(route`/api/looks/projects/${project}`, { body: { color }, method: "PUT" }),
  wear: (key: string, id: string): Promise<void> =>
    request(route`/api/looks/faces/${key}`, { body: { id }, method: "PUT" }),
};
