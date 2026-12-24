import type { DrawnDiagram } from "~~/shared/types/diagram";
import { request } from "./request.ts";

export const diagram = {
  draw: (text: string): Promise<DrawnDiagram> => request("/api/diagram", { body: { text }, method: "POST" }),
};
