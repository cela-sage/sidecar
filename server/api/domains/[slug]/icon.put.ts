import z from "zod";
import { Domains } from "~~/server/utils/project/domain";
import { Param, ownRoute } from "~~/server/utils/route";

const Body = z.object({ icon: z.string() });

export default ownRoute({ slug: Param, body: Body }, ({ slug, body: { icon } }): { slug: string } => ({
  slug: Domains.setIcon({ slug, icon }).slug,
}));
