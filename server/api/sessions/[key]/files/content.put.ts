import z from "zod";
import type { FileSave } from "~~/shared/types/files";
import { FileReach } from "~~/server/utils/sessions/reach";

const Body = z.object({ path: z.string().min(1), text: z.string(), base: z.string().min(1) });

// An empty text is a real save, so only its type is checked.
export default defineEventHandler(async (event): Promise<FileSave> => {
  const key = getRouterParam(event, "key") || "";
  const body = Body.safeParse(await readBody(event));
  if (!body.success) throw createError({ statusCode: 400, statusMessage: "path, text and base are required" });
  return FileReach.saveContent({ key, ...body.data });
});
