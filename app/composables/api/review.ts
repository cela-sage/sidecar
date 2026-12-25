import type { ReviewAsk, ReviewFile, ReviewReply } from "~~/shared/types/review";
import { request, route } from "./request.ts";

export const review = {
  act: (key: string, body: ReviewAsk): Promise<ReviewReply> =>
    request(route`/api/sessions/${key}/review`, { body, method: "POST" }),
  /** One changed file as it was and as it is, refused where nothing in it waits any more. */
  file: (key: string, path: string): Promise<ReviewFile> =>
    request(route`/api/sessions/${key}/review/file`, { query: { path } }),
};
