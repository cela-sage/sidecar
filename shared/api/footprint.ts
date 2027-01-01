import type { Footprint } from "../types/footprint.ts";
import { request } from "./request.ts";

export const footprint = {
  read: (): Promise<Footprint> => request("/api/footprint"),
};
