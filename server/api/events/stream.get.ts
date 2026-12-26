import z from "zod";
import * as Events from "~~/server/db/events.ts";
import { route } from "~~/server/utils/route";

const Query = z.object({
  since: z.string().optional(),
  topic: z.union([z.string(), z.array(z.string())]).default([]),
});
const Offset = z.coerce.number().nonnegative();

export default route({ query: Query }, ({ event, query }): Promise<void> => {
  const stream = createEventStream(event);
  const topics = new Set([query.topic].flat());
  const since = Offset.safeParse(query.since ?? getHeader(event, "last-event-id"));
  let offset = since.data ?? Events.end();

  const emit = (): void => {
    const slice = Events.read(offset);
    offset = slice.offset;
    for (const one of slice.events) {
      if (topics.size && !topics.has(one.topic)) continue;
      void stream.push({ id: String(one.offset), event: one.topic, data: JSON.stringify(one) });
    }
  };

  const stop = Events.subscribe(emit);
  stream.onClosed(stop);
  emit();
  void stream.push({ id: String(offset), event: "ready", data: String(offset) });
  return stream.send();
});
