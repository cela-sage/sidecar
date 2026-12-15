import type { FileContent } from "~~/shared/types/files";
import { FileReach } from "~~/server/utils/sessions/reach";

export default defineEventHandler((event): FileContent => {
  const key = getRouterParam(event, "key") || "";
  const path = String(getQuery(event).path ?? "");
  return FileReach.contentOf({ key, path });
});
