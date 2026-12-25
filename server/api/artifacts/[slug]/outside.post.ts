import { ArtifactFile } from "~~/server/utils/artifact/file";
import { Param, route } from "~~/server/utils/route";
import { Command } from "~~/lib/command.ts";

// Chrome refuses a file:// link from Sidecar's own page, so the server hands the file to macOS instead.
export default route({ slug: Param }, async ({ slug }): Promise<void> => {
  const source = await ArtifactFile.demand(slug);
  await Command.run(["open", source.path]).catch((error: unknown) => {
    console.error(`[artifacts] could not open ${source.path} outside`, error);
    throw createError({ statusCode: 500, statusMessage: "the file could not be opened outside Sidecar" });
  });
});
