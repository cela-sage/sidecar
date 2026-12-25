import z from "zod";
import { Domains } from "~~/server/utils/project/domain";
import { Param, ownRoute } from "~~/server/utils/route";
import { TaskLane } from "~~/server/utils/workstream/lane";

const Body = z.object({ title: z.string() });

export default ownRoute({ slug: Param, body: Body }, ({ slug, body: { title } }): { slug: string } => {
  const given = Domains.bySlug(slug).slug;
  return { slug: TaskLane.rename({ given, caller: { who: "YOU" }, title }).slug };
});
