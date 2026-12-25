import z from "zod";
import { Domains } from "~~/server/utils/project/domain";
import { ownRoute } from "~~/server/utils/route";

const Body = z.object({ name: z.string(), project: z.string().min(1) });

export default ownRoute({ body: Body }, ({ body }): { slug: string } => ({ slug: Domains.open(body).slug }));
