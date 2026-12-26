import z from "zod";
import { liveSessions } from "~~/server/utils/conversation/list";
import { Etag } from "~~/server/utils/etag";
import { route } from "~~/server/utils/route";

const Query = z.object({
  key: z.string().min(1).optional().catch(undefined),
  only: z
    .string()
    .min(1)
    .transform((keys) => keys.split(","))
    .optional(),
  scope: z.enum(["all", "live"]).catch("all"),
});

export default route({ query: Query }, ({ query, event }): string | undefined => Etag.json(event, liveSessions(query)));
