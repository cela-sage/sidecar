import { MarkdownSource } from "~~/server/utils/edit/source";
import { readDisk } from "~~/server/utils/file/touched";
import { Param, route } from "~~/server/utils/route";
import type { FileContent } from "~~/shared/types/file";

export default route({ slug: Param }, async ({ slug }): Promise<FileContent> => {
  const { path } = await MarkdownSource.markdown(slug);
  return readDisk(path);
});
