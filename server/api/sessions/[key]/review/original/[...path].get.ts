import { resolve } from "node:path";
import { isFile } from "~~/lib/file";
import { Media } from "~~/server/utils/artifact/media";
import { FileReach } from "~~/server/utils/file/reach";
import { ReviewShown } from "~~/server/utils/review/snapshot";
import { Param, route } from "~~/server/utils/route";

const noOriginal = () => createError({ statusCode: 404, statusMessage: "no original" });

// An asset the review does not track was never changed, so an original page loads it from the disk as it is.
export default route({ key: Param }, async ({ key, event }): Promise<unknown> => {
  const path = resolve("/", getRouterParam(event, "path", { decode: true }) ?? "");
  if (!FileReach.isReadable({ key, path })) throw noOriginal();
  const file = ReviewShown.isTracked({ key, path }) ? await ReviewShown.originalOf({ key, path }) : path;
  if (!file || !isFile(file)) throw noOriginal();
  return Media.send(event, { asPage: getQuery(event).as === "page", file, name: path });
});
