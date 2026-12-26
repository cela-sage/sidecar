import { Param, route } from "~~/server/utils/route";
import { VersionAt, Versions } from "~~/server/utils/version/repo";
import type { VersionContent } from "~~/shared/types/version";

export default route({ key: Param, query: VersionAt }, ({ key, query }): Promise<VersionContent> =>
  Versions.content({ key, ...query }),
);
