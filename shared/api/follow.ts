import type { Place } from "../types/place.ts";
import type { FollowReply } from "../types/review.ts";
import { request } from "./request.ts";

export const follow = {
  /** Turns every open page to a place. */
  point: (place: Place): Promise<FollowReply> => request("/api/follow", { body: { place }, method: "POST" }),
};
