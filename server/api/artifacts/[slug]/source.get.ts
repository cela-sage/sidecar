import { MarkdownSource } from "~~/server/utils/edit/source";
import { readDisk } from "~~/server/utils/file/touched";
import type { FileContent } from "~~/shared/types/file";

export default defineEventHandler(async (event): Promise<FileContent> => {
  const { path } = await MarkdownSource.markdown(getRouterParam(event, "slug") ?? "");
  return readDisk(path);
});
