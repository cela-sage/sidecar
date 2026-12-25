import { getArtifact } from "~~/server/utils/artifact/page";
import { Param, route } from "~~/server/utils/route";
import type { ArtifactDetail } from "~~/shared/types/artifact";

export default route({ slug: Param }, async ({ slug }): Promise<ArtifactDetail> => {
  const artifact = await getArtifact(slug);
  if (!artifact) throw createError({ statusCode: 404, statusMessage: `no artifact matching '${slug}'` });
  return artifact;
});
