import { statSync } from "node:fs";
import z from "zod";
import type { FileStat } from "~~/shared/types/file";
import { FileReach } from "~~/server/utils/file/reach";
import { SentImages } from "~~/server/utils/conversation/turn/sent-image";
import { Param, route } from "~~/server/utils/route";

const Query = z.object({ path: z.string().default("") });

// Always a 200, so a chat naming a file that is not there draws nothing and logs no failed request.
export default route({ key: Param, query: Query }, ({ key, query: { path } }): FileStat => {
  const isReached = FileReach.isReadable({ key, path });
  const found = statSync(path, { throwIfNoEntry: false });
  const pasted = isReached && found?.isFile() ? undefined : SentImages.find({ key, path });
  if (found?.isFile() && (isReached || pasted)) return { path, size: found.size };
  return pasted?.bytes ? { path, size: pasted.bytes.length } : { path };
});
