import type { DeskTriage } from "../types/desk.ts";
import { request } from "./request.ts";

export const desk = {
  triage: (): Promise<DeskTriage> => request("/api/desk"),
};
