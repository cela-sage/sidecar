import { resolve } from "node:path";
import { isFile } from "~~/lib/files";
import { FramedPage } from "~~/server/utils/framed-page";
import { Media } from "~~/server/utils/media";
import { FileReach } from "~~/server/utils/sessions/reach";
import { SentImages } from "~~/server/utils/sessions/sent-images";

const notHere = () => createError({ statusCode: 404, statusMessage: "not here" });

// The path rides in the URL rather than the query, so a page's relative assets resolve to their own files here.
export default defineEventHandler((event): Promise<unknown> | Buffer => {
  const key = getRouterParam(event, "key") || "";
  const path = resolve("/", getRouterParam(event, "path", { decode: true }) ?? "");
  const isReached = FileReach.isReadable({ key, path });
  const isOnDisk = isFile(path);
  const pasted = isReached && isOnDisk ? undefined : SentImages.find({ key, path });
  if (isOnDisk && (isReached || pasted)) {
    return Media.send(event, { asPage: getQuery(event).as === "page", file: path, name: path });
  }
  if (!pasted?.bytes) throw notHere();
  const type = pasted.type ?? "application/octet-stream";
  FramedPage.guardRaw(event, type);
  setResponseHeaders(event, { "cache-control": "no-store", "content-type": type });
  return pasted.bytes;
});
