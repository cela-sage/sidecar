import { Plan } from "~~/server/utils/usage/plan";

export default defineEventHandler((event): Promise<void> => {
  const stream = createEventStream(event);
  stream.onClosed(Plan.watch((rateLimits) => void stream.push(JSON.stringify(rateLimits))));
  return stream.send();
});
