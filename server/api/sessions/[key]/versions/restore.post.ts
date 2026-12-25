import z from "zod";
import type { RestoreResult } from "~~/shared/types/version";
import { VersionAt, Versions } from "~~/server/utils/version/repo";
import { Param, route } from "~~/server/utils/route";

const Body = VersionAt.extend({ force: z.boolean().default(false) });

export default route({ key: Param, body: Body }, ({ key, body }): Promise<RestoreResult> =>
  Versions.restore({ key, ...body }),
);
