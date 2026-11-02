import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import z from "zod";
import { readTextSafe } from "../../../lib/files.ts";
import { Sidecar } from "../../../lib/sidecar/paths.ts";
import type { NoticeDoneItem } from "../../../shared/types/notices.ts";

const Entry = z.object({ at: z.number(), who: z.string(), where: z.string(), what: z.string() });
const Stored = z.record(z.string(), Entry);
export type DoneEntry = z.infer<typeof Entry>;

const RAISE = "raise:";

const file = (): string => join(Sidecar.home(), "notices-done.json");

const all = (): Record<string, DoneEntry> => {
  try {
    return Stored.parse(JSON.parse(readTextSafe(file()) ?? "{}"));
  } catch {
    return {};
  }
};

const mark = (items: NoticeDoneItem[]): void => {
  const at = Date.now();
  const added = items.map(({ id, who, where, what }): [string, DoneEntry] => [id, { at, who, where, what }]);
  mkdirSync(dirname(file()), { recursive: true });
  writeFileSync(file(), `${JSON.stringify({ ...all(), ...Object.fromEntries(added) }, undefined, 2)}\n`);
};

const raises = (): Set<string> =>
  new Set(
    Object.keys(all())
      .filter((id) => id.startsWith(RAISE))
      .map((id) => id.slice(RAISE.length)),
  );

export const NoticeDone = { all, mark, raises };
