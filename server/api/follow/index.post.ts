import z from "zod";
import { Place } from "~~/shared/types/place";
import type { FollowReply } from "~~/shared/types/review";
import { pointAt } from "~~/server/utils/follow";
import { route, SessionKey } from "~~/server/utils/route";

const Body = z.union([z.object({ place: Place }), z.object({ key: SessionKey })]);

export default route({ body: Body }, ({ body }): FollowReply => ({
  listeners: pointAt({ ...body, source: "place" in body ? "notice" : "prompt" }),
}));
