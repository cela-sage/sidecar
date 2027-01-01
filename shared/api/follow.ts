import type { Place } from "../types/place.ts";
import type { FollowReply } from "../types/review.ts";
import { request } from "./request.ts";

export interface NoticePress {
  notice: string;
  text?: string;
}

export const follow = {
  notice: (press: NoticePress): Promise<FollowReply> => request("/api/follow", { body: press, method: "POST" }),
  point: (place: Place): Promise<FollowReply> => request("/api/follow", { body: { place }, method: "POST" }),
};
