import { resolve } from "node:path";
import { isFile } from "~~/lib/file";
import { Media } from "~~/server/utils/artifact/media";
import { originalOf } from "~~/server/utils/review/ledger";
import { FileReach } from "~~/server/utils/file/reach";

const noOriginal = () => createError({ statusCode: 404, statusMessage: "no original" });

// An asset the review does not track was never changed, so an original page loads it from the disk as it is.
export default defineEventHandler((event): Promise<unknown> => {
  const key = getRouterParam(event, "key") || "";
  const path = resolve("/", getRouterParam(event, "path", { decode: true }) ?? "");
  const asPage = getQuery(event).as === "page";
  const original = originalOf({ key, path });
  if (original.kind === "created" || !FileReach.isReadable({ key, path })) throw noOriginal();
  if (original.kind === "blob") return Media.send(event, { asPage, file: original.file, name: path });
  if (!isFile(path)) throw noOriginal();
  return Media.send(event, { asPage, file: path, name: path });
});
