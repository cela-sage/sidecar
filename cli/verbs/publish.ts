import * as Events from "../../lib/sidecar/events.ts";
import type { Topics } from "../../shared/types/events.ts";

// Works with the sidecar down too: the event waits in the log and streams once a sidecar reads it.
function publish(args: string[]): number {
  const [topic = "", body = "{}"] = args;
  if (!Events.isTopic(topic)) {
    console.error(`sidecar: no topic '${topic}'. Topics: ${Events.TOPICS.join(", ")}`);
    return 2;
  }
  try {
    Events.publish({ topic, data: JSON.parse(body) as Topics[typeof topic] });
  } catch (error) {
    console.error(`sidecar: ${error instanceof Error ? error.message : String(error)}`);
    return 2;
  }
  console.log(`published ${topic} to ${Events.logFile()}`);
  return 0;
}

export const PublishCommand = { run: publish };
