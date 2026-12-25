import z from "zod";
import { Domains } from "~~/server/utils/project/domain";
import { Param, ownRoute } from "~~/server/utils/route";

const Body = z.object({ emoji: z.string() });

export default ownRoute({ slug: Param, body: Body }, ({ slug, body: { emoji } }): { slug: string } => ({
  slug: Domains.setEmoji({ slug, emoji }).slug,
}));
