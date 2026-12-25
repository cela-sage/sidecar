import { Param, route } from "~~/server/utils/route";
import { Tracked } from "~~/server/utils/tracked";

// The file itself and its threads stay, so opening it again brings the entry back as it was.
export default route({ slug: Param }, ({ slug }): { path: string } => {
  const path = Tracked.untrack(slug);
  if (!path) throw createError({ statusCode: 404, statusMessage: `no file entry '${slug}'` });
  return { path };
});
