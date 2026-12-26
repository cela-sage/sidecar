import { createError } from "h3";
import { readArtifact, type ArtifactSource } from "./page.ts";

const demand = async (slug: string): Promise<ArtifactSource> => {
  const source = await readArtifact(slug);
  if (!source || source.kind === "web")
    throw createError({ statusCode: 404, statusMessage: `no file matching '${slug}'` });
  return source;
};

export const ArtifactFile = { demand };
