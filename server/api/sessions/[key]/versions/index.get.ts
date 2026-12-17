import type { ConversationVersions } from "~~/shared/types/version";
import { Versions } from "~~/server/utils/version/repo";

export default defineEventHandler((event): Promise<ConversationVersions> => {
  const key = getRouterParam(event, "key") || "";
  const path = getQuery(event).path;
  return Versions.list({ key, path: typeof path === "string" ? path : undefined });
});
