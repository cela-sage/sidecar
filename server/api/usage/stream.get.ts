import { Plan } from "~~/server/utils/usage/plan";

export default defineEventHandler((event): Promise<void> => {
  const stream = createEventStream(event);
  stream.onClosed(Plan.watch((reading) => void stream.push(JSON.stringify(reading))));
  return stream.send();
});
