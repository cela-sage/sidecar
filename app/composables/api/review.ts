import type { ReviewAction, ReviewActionReply } from "~~/shared/types/review";
import { request, route } from "./request.ts";

export const review = {
  act: (key: string, body: ReviewAction): Promise<ReviewActionReply> =>
    request(route`/api/sessions/${key}/review`, { body, method: "POST" }),
};
