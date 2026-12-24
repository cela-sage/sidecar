import type { PressBook, PressRecord, PressRequest } from "~~/shared/types/press";
import { request } from "./request.ts";

export const press = {
  book: (conversation: string): Promise<PressBook> => request("/api/presses", { query: { conversation } }),
  send: (body: PressRequest): Promise<PressRecord> => request("/api/presses", { body, method: "POST" }),
};
