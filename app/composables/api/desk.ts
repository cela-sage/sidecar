import type { DeskTriage } from "~~/shared/types/desk";
import { request } from "./request.ts";

export const desk = {
  triage: (): Promise<DeskTriage> => request("/api/desk"),
};
