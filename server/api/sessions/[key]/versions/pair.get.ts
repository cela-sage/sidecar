import { Param, route } from "~~/server/utils/route";
import { VersionRange, Versions } from "~~/server/utils/version/repo";
import type { VersionPair } from "~~/shared/types/version";

export default route({ key: Param, query: VersionRange }, ({ key, query }): Promise<VersionPair> =>
  Versions.pair({ key, ...query }),
);
