import z from "zod";
import { Place } from "~~/shared/types/place";
import type { FollowReply } from "~~/shared/types/review";
import { pointAt } from "~~/server/utils/follow";
import { KeptNotices } from "~~/server/utils/notice/kept";
import { route, SessionKey } from "~~/server/utils/route";

const Body = z.union([
  z.object({ place: Place }),
  z.object({ key: SessionKey }),
  z.object({ notice: z.string().min(1) }),
]);

const listenersOf = (body: z.infer<typeof Body>): number => {
  if ("key" in body) return pointAt({ ...body, source: "prompt" });
  const place = "place" in body ? body.place : KeptNotices.placeOf(body.notice);
  return place ? pointAt({ place, source: "notice" }) : 0;
};

export default route({ body: Body }, ({ body }): FollowReply => ({ listeners: listenersOf(body) }));
