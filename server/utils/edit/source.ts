import { createError } from "h3";
import type { FileSave } from "../../../shared/types/file.ts";
import { ArtifactFile } from "../artifact/file.ts";
import { writeArtifact, type ArtifactSource } from "../artifact/page.ts";
import { hashOf, refusalOf } from "../file/touched.ts";

const markdown = async (slug: string): Promise<ArtifactSource> => {
  const source = await ArtifactFile.demand(slug);
  if (source.format !== "md")
    throw createError({ statusCode: 409, statusMessage: `'${slug}' is not a markdown artifact` });
  return source;
};

const save = async ({ base, path, text }: { base: string; path: string; text: string }): Promise<FileSave> => {
  const refusal = refusalOf({ base, path });
  if (refusal) return refusal;
  await writeArtifact({ path, text });
  return { saved: true, hash: hashOf(text) };
};

export const MarkdownSource = { markdown, save };
