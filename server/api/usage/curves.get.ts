import z from "zod";
import type { LimitCurve } from "~~/shared/types/usage";
import { route } from "~~/server/utils/route";
import { LimitHistory } from "~~/server/utils/usage/history";

const Query = z.object({ from: z.coerce.number(), to: z.coerce.number() });

export default route({ query: Query }, ({ query }): LimitCurve[] => LimitHistory.within(query));
