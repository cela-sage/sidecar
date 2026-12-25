import { resolve } from "node:path";
import { isFile } from "~~/lib/file";
import { FramedPage } from "~~/server/utils/frame";
import { Media } from "~~/server/utils/artifact/media";
import { FileReach } from "~~/server/utils/file/reach";
import { SentImages } from "~~/server/utils/conversation/turn/sent-image";
import { Param, route } from "~~/server/utils/route";

const notHere = () => createError({ statusCode: 404, statusMessage: "not here" });

// The path rides in the URL rather than the query, so a page's relative assets resolve to their own files here.
export default route({ key: Param }, ({ key, event }): Promise<unknown> | Buffer => {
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
