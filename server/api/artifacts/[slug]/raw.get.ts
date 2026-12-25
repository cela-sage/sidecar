import { ArtifactFile } from "~~/server/utils/artifact/file";
import { Media } from "~~/server/utils/artifact/media";
import { Param, route } from "~~/server/utils/route";

export default route({ slug: Param }, async ({ slug, event }): Promise<unknown> => {
  const source = await ArtifactFile.demand(slug);
  return Media.send(event, { file: source.path, name: source.path });
});
