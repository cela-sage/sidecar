import type { Place } from "../types/place.ts";
import type { FollowReply } from "../types/review.ts";
import { request } from "./request.ts";

export const follow = {
  /** Turns every open page to where a clicked notification goes, by its id. */
  notice: (id: string): Promise<FollowReply> => request("/api/follow", { body: { notice: id }, method: "POST" }),
  /** Turns every open page to a place. */
  point: (place: Place): Promise<FollowReply> => request("/api/follow", { body: { place }, method: "POST" }),
};
