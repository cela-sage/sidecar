import z from "zod";
import { Param, route } from "~~/server/utils/route";
import { restoreRecord } from "~~/server/utils/web/records";
import type { WebOpenReply } from "~~/shared/types/web";

const Body = z.looseObject({ slug: z.string() });

export default route({ slug: Param, body: Body }, ({ slug, body }): WebOpenReply => {
  const back = body.slug === slug ? restoreRecord(body) : undefined;
  if (!back) throw createError({ statusCode: 400, statusMessage: `that is not the web entry '${slug}'` });
  return { isNew: true, slug: back.slug, url: back.url };
});
