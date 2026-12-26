import type { Place } from "../types/place.ts";
import type { FollowReply } from "../types/review.ts";
import { request } from "./request.ts";

export const follow = {
  notice: (id: string): Promise<FollowReply> => request("/api/follow", { body: { notice: id }, method: "POST" }),
  point: (place: Place): Promise<FollowReply> => request("/api/follow", { body: { place }, method: "POST" }),
};
