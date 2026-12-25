import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { ArtifactFile } from "~~/server/utils/artifact/file";
import { Param, route } from "~~/server/utils/route";

const run = promisify(execFile);

// Chrome refuses a file:// link from Sidecar's own page, so the server hands the file to macOS instead.
export default route({ slug: Param }, async ({ slug }): Promise<void> => {
  const source = await ArtifactFile.demand(slug);
  await run("open", [source.path]).catch((error: unknown) => {
    console.error(`[artifacts] could not open ${source.path} outside`, error);
    throw createError({ statusCode: 500, statusMessage: "the file could not be opened outside Sidecar" });
  });
});
