import z from "zod";
import type { FileSave } from "~~/shared/types/file";
import { FileReach } from "~~/server/utils/file/reach";
import { Param, route } from "~~/server/utils/route";

const Body = z.object({ path: z.string().min(1), text: z.string(), base: z.string().min(1) });

// An empty text is a real save, so only its type is checked.
export default route({ key: Param, body: Body }, ({ key, body }): FileSave => {
  return FileReach.saveContent({ key, ...body });
});
