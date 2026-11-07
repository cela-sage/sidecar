import * as Events from "../../db/events.ts";

export interface Spawn {
  key: string;
  by: string;
}

const record = ({ key, by }: Spawn): void => Events.publish({ topic: "session.spawned", key, data: { key, by } });

const spawners = (): Map<string, string> => {
  const found = new Map<string, string>();
  for (const one of Events.read(0, ["session.spawned"]).events) {
    if (one.topic === "session.spawned" && !found.has(one.data.key)) found.set(one.data.key, one.data.by);
  }
  return found;
};

export const Spawns = { record, spawners };
