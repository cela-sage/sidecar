import z from "zod";
import { Place } from "~~/shared/types/place";
import type { FollowReply } from "~~/shared/types/review";
import { pointAt } from "~~/server/utils/follow";
import { isKey } from "~~/server/utils/conversation/list/paths";

const Body = z.union([
  z.object({ place: Place }),
  z.object({ key: z.string().toLowerCase().refine(isKey, "a session's 8-hex key") }),
]);

export default defineEventHandler(async (event): Promise<FollowReply> => {
  const asked = await readValidatedBody(event, (raw) => Body.parse(raw));
  return { listeners: pointAt({ ...asked, source: "place" in asked ? "notice" : "prompt" }) };
});
