import { resolve } from "node:path";
import { isFile } from "~~/lib/file";
import { Media } from "~~/server/utils/artifact/media";
import { ShownFiles } from "~~/server/utils/file/shown";
import { Param, route } from "~~/server/utils/route";

export default route({ key: Param, pass: Param }, ({ key, pass, event }): Promise<unknown> => {
  const path = resolve("/", getRouterParam(event, "path", { decode: true }) ?? "");
  if (!ShownFiles.isShown(event, { key, pass, path }) || !isFile(path))
    throw createError({ statusCode: 404, statusMessage: "not here" });
  return Media.send(event, { asPage: getQuery(event).as === "page", file: path, name: path });
});
