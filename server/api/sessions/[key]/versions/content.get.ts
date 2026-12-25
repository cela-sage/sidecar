import { stripReviewLayer } from "~~/server/utils/artifact/page";
import { Param, route } from "~~/server/utils/route";
import { VersionAt, Versions } from "~~/server/utils/version/repo";
import type { VersionContent } from "~~/shared/types/version";

// Drawn in Sidecar like the live page, whose gutter already holds the notes.
export default route({ key: Param, query: VersionAt }, async ({ key, query }): Promise<VersionContent> => {
  const got = await Versions.content({ key, ...query });
  return got.found && got.path.endsWith(".html") ? { ...got, content: stripReviewLayer(got.content) } : got;
});
