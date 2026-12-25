import { Param, route } from "~~/server/utils/route";
import { VersionRange, Versions } from "~~/server/utils/version/repo";
import type { FileDiff } from "~~/shared/types/version";

export default route({ key: Param, query: VersionRange }, ({ key, query }): Promise<FileDiff> =>
  Versions.diff({ key, ...query }),
);
