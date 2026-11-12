import * as Events from "~~/server/db/events.ts";
import { EventListeners } from "~~/server/utils/listeners";

// Each message is named after its topic with its offset as id, so a reconnect resumes it, and ready hands a consumer with no event yet its offset.
export default defineEventHandler((event): Promise<void> => {
  const stream = createEventStream(event);
  const query = getQuery(event);
  const topics = new Set([query.topic].flat().filter((one): one is string => typeof one === "string"));
  const since = Number(query.since ?? getHeader(event, "last-event-id"));
  let offset = Number.isFinite(since) && since >= 0 ? since : Events.end();

  const emit = (): void => {
    const slice = Events.read(offset);
    offset = slice.offset;
    for (const one of slice.events) {
      if (topics.size && !topics.has(one.topic)) continue;
      void stream.push({ id: String(one.offset), event: one.topic, data: JSON.stringify(one) });
    }
  };

  const stop = Events.subscribe(emit);
  const leave = EventListeners.join();
  stream.onClosed(() => {
    stop();
    leave();
  });
  emit();
  void stream.push({ id: String(offset), event: "ready", data: String(offset) });
  return stream.send();
});
