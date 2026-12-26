import type { ReviewAsk, ReviewFile, ReviewReply } from "../types/review.ts";
import { request, route } from "./request.ts";

export const review = {
  act: (key: string, body: ReviewAsk): Promise<ReviewReply> =>
    request(route`/api/sessions/${key}/review`, { body, method: "POST" }),
  file: (key: string, path: string): Promise<ReviewFile> =>
    request(route`/api/sessions/${key}/review/file`, { query: { path } }),
};
