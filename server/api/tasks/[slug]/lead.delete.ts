import z from "zod";
import { Desk } from "~~/server/utils/desk";
import { ownRoute, Param, SessionKey } from "~~/server/utils/route";

const Query = z.object({ key: SessionKey });

export default ownRoute({ slug: Param, query: Query }, ({ slug, query: { key } }): { cancelled: true } => {
  Desk.cancelLead(slug, key);
  return { cancelled: true };
});
