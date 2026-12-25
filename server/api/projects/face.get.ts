import z from "zod";
import { Media } from "~~/server/utils/artifact/media";
import { ProjectEdit } from "~~/server/utils/project/edit";
import { route } from "~~/server/utils/route";

const Query = z.object({ path: ProjectEdit.Path });

export default route({ query: Query }, ({ query: { path }, event }): Promise<unknown> => {
  if (!ProjectEdit.isPicture(path)) throw createError({ statusCode: 404, statusMessage: "not an image file" });
  return Media.send(event, { file: path, name: path });
});
