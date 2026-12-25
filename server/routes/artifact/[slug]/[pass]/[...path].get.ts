import { Media } from "~~/server/utils/artifact/media";
import { BesidePage } from "~~/server/utils/artifact/beside";
import { FilePass } from "~~/server/utils/file/pass";
import { Param, route } from "~~/server/utils/route";

export default route({ slug: Param, pass: Param }, async ({ slug, pass, event }): Promise<unknown> => {
  const path = getRouterParam(event, "path", { decode: true }) ?? "";
  const file = FilePass.fits({ page: slug }, pass) ? await BesidePage.find({ slug, path }) : undefined;
  if (!file) throw createError({ statusCode: 404, statusMessage: "not here" });
  return Media.send(event, { file, name: file });
});
