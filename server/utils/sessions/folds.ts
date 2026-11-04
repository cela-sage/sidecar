import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import z from "zod";
import { readTextSafe } from "../../../lib/files.ts";
import * as Events from "../../../lib/sidecar/events.ts";
import { Sidecar } from "../../../lib/sidecar/paths.ts";

const Stored = z.record(z.string(), z.array(z.string()));

const file = (): string => join(Sidecar.home(), "folds.json");

const snapshot = (): Record<string, string[]> => {
  try {
    return Stored.parse(JSON.parse(readTextSafe(file()) ?? "{}"));
  } catch {
    return {};
  }
};

const save = (next: Record<string, string[]>): void => {
  mkdirSync(dirname(file()), { recursive: true });
  writeFileSync(file(), `${JSON.stringify(next, undefined, 2)}\n`);
};

const set = ({ key, id, isHidden }: { key: string; id: string; isHidden: boolean }): string[] => {
  const { [key]: held = [], ...rest } = snapshot();
  const ids = isHidden ? [...new Set([...held, id])] : held.filter((one) => one !== id);
  save(ids.length ? { ...rest, [key]: ids } : rest);
  Events.publish({ topic: "conversation.folded", key, data: { key, ids } });
  return ids;
};

const forget = (key: string): void => {
  const { [key]: gone, ...rest } = snapshot();
  if (gone) save(rest);
};

export const Folds = { forget, set, snapshot };
