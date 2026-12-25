import z from "zod";
import { parseTarget } from "~~/lib/web/target";
import { Param, route } from "~~/server/utils/route";
import { updateRecord } from "~~/server/utils/web/records";
import { Trail } from "~~/shared/utils/web";

const Body = z.object({
  title: z.string().trim().catch(""),
  trail: z.unknown().transform(Trail.of),
  url: z.string().transform(parseTarget),
});

export default route({ slug: Param, body: Body }, ({ slug, body: { title, trail, url } }): { ok: true } => {
  if (!url) throw createError({ statusCode: 400, statusMessage: "a page moves only to an http or https address" });
  if (!updateRecord(slug, { title, trail, url }))
    throw createError({ statusCode: 404, statusMessage: `no web entry '${slug}'` });
  return { ok: true };
});
