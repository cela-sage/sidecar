import { Etag } from "~~/server/utils/etag";
import { liveSessions } from "~~/server/utils/conversation/list";

export default defineEventHandler((event): string | undefined => {
  const query = getQuery(event);
  const key = typeof query.key === "string" && query.key ? query.key : undefined;
  return Etag.json(event, liveSessions({ scope: query.scope === "live" ? "live" : "all", key }));
});
