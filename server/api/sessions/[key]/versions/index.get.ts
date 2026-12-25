import z from "zod";
import { Param, route } from "~~/server/utils/route";
import { Versions } from "~~/server/utils/version/repo";
import type { ConversationVersions } from "~~/shared/types/version";

const Query = z.object({ path: z.string().optional() });

export default route({ key: Param, query: Query }, ({ key, query }): Promise<ConversationVersions> =>
  Versions.list({ key, ...query }),
);
