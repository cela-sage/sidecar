import { statSync } from "node:fs";
import type { FileStat } from "~~/shared/types/file";
import { FileReach } from "~~/server/utils/file/reach";
import { SentImages } from "~~/server/utils/conversation/turn/sent-image";

// Always a 200, so a chat naming a file that is not there draws nothing and logs no failed request.
export default defineEventHandler((event): FileStat => {
  const key = getRouterParam(event, "key") || "";
  const path = String(getQuery(event).path ?? "");
  const isReached = FileReach.isReadable({ key, path });
  const found = statSync(path, { throwIfNoEntry: false });
  const pasted = isReached && found?.isFile() ? undefined : SentImages.find({ key, path });
  if (found?.isFile() && (isReached || pasted)) return { path, size: found.size };
  return pasted?.bytes ? { path, size: pasted.bytes.length } : { path };
});
