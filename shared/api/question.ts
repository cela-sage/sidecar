import type { QuestionChanged } from "../types/events.ts";
import { request, route } from "./request.ts";

export const question = {
  dismiss: (ref: string): Promise<void> => request(route`/api/questions/${ref}/dismiss`, { method: "POST" }),
  list: (): Promise<Required<QuestionChanged>[]> => request("/api/questions"),
};
