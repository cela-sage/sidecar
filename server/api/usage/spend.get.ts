import z from "zod";
import { SpendGroup, SpendStep, type SpendSum } from "~~/shared/types/usage";
import { route } from "~~/server/utils/route";
import { SpendSums } from "~~/server/utils/usage/spend/sums";

const Query = z.object({
  by: z.enum(SpendStep),
  from: z.coerce.number(),
  group: z.enum(SpendGroup),
  to: z.coerce.number(),
});

export default route({ query: Query }, ({ query }): SpendSum[] => SpendSums.of(query));
