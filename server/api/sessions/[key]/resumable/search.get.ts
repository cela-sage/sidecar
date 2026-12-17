import z from "zod";
import { Resumable } from "~~/server/utils/conversation/process/resumable";
import { RESUME_SCOPES } from "~~/shared/types/conversation/resumable";

const Query = z.object({ scope: z.enum(RESUME_SCOPES).default("project"), query: z.string().min(1) });

export default defineEventHandler(async (event): Promise<void> => {
  const { scope, query } = await getValidatedQuery(event, Query.parse);
  const stream = createEventStream(event);
  const stop = Resumable.search({
    key: getRouterParam(event, "key") || "",
    scope,
    query,
    onRow: (row) => void stream.push({ event: "row", data: JSON.stringify(row) }),
    onDone: (found) => void stream.push({ event: "done", data: String(found) }),
  });
  stream.onClosed(stop);
  return stream.send();
});
