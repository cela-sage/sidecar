import type { PressBook, PressRecord, PressRequest, PressSpot } from "../types/press.ts";
import { request } from "./request.ts";

export const press = {
  book: (conversation: string): Promise<PressBook> => request("/api/presses", { query: { conversation } }),
  other: (body: PressSpot): Promise<PressRecord> => request("/api/presses/other", { body, method: "POST" }),
  send: (body: PressRequest): Promise<PressRecord> => request("/api/presses", { body, method: "POST" }),
};
