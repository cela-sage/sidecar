import { Param, route } from "~~/server/utils/route";
import { removeRecord, type WebRecord } from "~~/server/utils/web/records";

export default route({ slug: Param }, ({ slug }): WebRecord => {
  const gone = removeRecord(slug);
  if (!gone) throw createError({ statusCode: 404, statusMessage: `no web entry '${slug}'` });
  return gone;
});
