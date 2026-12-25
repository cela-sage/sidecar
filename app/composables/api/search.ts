import type { SearchAnswer } from "~~/shared/types/search";
import { request } from "./request.ts";

export const search = {
  ask: (q: string): Promise<SearchAnswer> => request("/api/search", { body: { q }, method: "POST" }),
  rebuild: (): Promise<void> => request("/api/search/rebuild", { body: { retry: true }, method: "POST" }),
};
