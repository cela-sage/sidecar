import z from "zod";
import { PullLooks } from "~~/server/utils/pull";
import { route } from "~~/server/utils/route";
import type { PullSeen } from "~~/shared/types/pull";

const Query = z.object({ of: z.string().min(1) });

export default route({ query: Query }, ({ query: { of } }): Promise<PullSeen> => PullLooks.view(of));
