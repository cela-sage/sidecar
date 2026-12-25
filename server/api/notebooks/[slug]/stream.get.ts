import { Param, route } from "~~/server/utils/route";
import type { NotebookEvent } from "~~/shared/types/notebook";
import { Notebooks } from "~~/server/utils/notebook";

export default route({ slug: Param }, async ({ slug, event }): Promise<void> => {
  const path = await Notebooks.pathOf(slug);
  const stream = createEventStream(event);
  const push = (one: NotebookEvent): void => void stream.push({ data: JSON.stringify(one), event: one.type });
  for (const one of await Notebooks.runs.snapshot(path)) push(one);
  stream.onClosed(Notebooks.runs.on(path, push));
  return stream.send();
});
