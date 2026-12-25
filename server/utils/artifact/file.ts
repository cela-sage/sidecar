import { createError } from "h3";
import { readArtifact, type ArtifactSource } from "./page.ts";

/** The artifact's own file on this machine, which a page on the web has none of. */
const demand = async (slug: string): Promise<ArtifactSource> => {
  const source = await readArtifact(slug);
  if (!source || source.kind === "web")
    throw createError({ statusCode: 404, statusMessage: `no file matching '${slug}'` });
  return source;
};

export const ArtifactFile = { demand };
