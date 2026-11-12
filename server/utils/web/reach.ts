import { Reach } from "../../../lib/web/reach.ts";

const reaches = new Map<string, Promise<Reach>>();

export const reachOf = (host: string): Promise<Reach> => {
  const name = host.replace(/^\[|\]$/g, "").toLowerCase();
  let held = reaches.get(name);
  if (!held) {
    held = Reach.resolve(name);
    reaches.set(name, held);
  }
  return held;
};
