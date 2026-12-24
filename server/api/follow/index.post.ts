import z from "zod";
import { Place } from "~~/shared/types/place";
import type { FollowReply } from "~~/shared/types/review";
import { pointAt } from "~~/server/utils/follow";
import { isKey } from "~~/server/utils/conversation/list/paths";
import { isObject } from "~~/lib/text";

const Clicked = z.object({ place: Place });

const fieldOf = (raw: unknown, name: string): string => {
  const value = isObject(raw) ? raw[name] : "";
  return typeof value === "string" ? value : "";
};

export default defineEventHandler(async (event): Promise<FollowReply> => {
  const raw: unknown = await readBody(event);
  const clicked = Clicked.safeParse(raw);
  if (clicked.success) return { listeners: pointAt({ place: clicked.data.place, source: "notice" }) };
  const key = fieldOf(raw, "key").toLowerCase();
  if (!isKey(key)) throw createError({ statusCode: 400, statusMessage: "key must be a session's 8-hex key" });
  const face = fieldOf(raw, "face") || undefined;
  const slug = fieldOf(raw, "slug") || undefined;
  return {
    listeners: pointAt({ face, key, slug, source: fieldOf(raw, "source") === "prompt" ? "prompt" : "claude" }),
  };
});
