import z from "zod";
import { Resolve } from "~~/server/utils/artifact/slug";
import { route } from "~~/server/utils/route";

const Body = z.object({ given: z.string().min(1), session: z.string().optional() });

export default route({ body: Body }, ({ body: { given, session } }): { slug: string } => ({
  slug: Resolve.page(given, session || undefined),
}));
