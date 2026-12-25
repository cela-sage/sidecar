import z from "zod";
import { route } from "~~/server/utils/route";
import type { DomainsListed } from "~~/shared/types/workstream/lane";
import { LaneCli } from "~~/server/utils/workstream/cli";

const Body = z.object({ project: z.string().min(1) });

export default route({ body: Body }, ({ body }): Promise<DomainsListed> => LaneCli.listDomains(body));
