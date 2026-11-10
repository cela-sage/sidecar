import { createReadStream, statSync } from "node:fs";
import { Host } from "../../../lib/host/index.ts";
import type { ModelList, SessionModel } from "../../../shared/types/models.ts";
import { ModelIds, type ModelKind } from "../../../shared/utils/model-ids.ts";

const ENTRY = new RegExp(`(?<=[{,])id:"(claude-(?:${ModelIds.families.join("|")})-\\d+(?:-\\d+)?)"`, "g");
const OVERLAP = 128;
const FLOOR = { major: 4, minor: 5 };
const CHUNK = 4 * 1024 * 1024;

const ABOUT: Record<ModelKind, string> = {
  fable: "The most capable, slower",
  opus: "Hard, long tasks",
  sonnet: "Fast, for everyday work",
  haiku: "Fastest, for quick edits",
};

let held: { path: string; mtimeMs: number; list: Promise<ModelList> } | undefined;

const idsIn = async (path: string): Promise<Set<string>> => {
  const ids = new Set<string>();
  let tail = "";
  for await (const chunk of createReadStream(path, { encoding: "latin1", highWaterMark: CHUNK })) {
    const text = tail + chunk;
    for (const [, id] of text.matchAll(ENTRY)) if (id) ids.add(id);
    tail = text.slice(-OVERLAP);
  }
  return ids;
};

const modelOf = (id: string, about?: string): SessionModel => ({
  id,
  name: ModelIds.nameOf(id),
  ...(about ? { about } : {}),
});

const listOf = (ids: Set<string>): ModelList => {
  const newestFirst = (family: ModelKind): string[] =>
    [...ids]
      .flatMap((id) => {
        const one = ModelIds.parse(id);
        const isOffered = one && (one.major > FLOOR.major || (one.major === FLOOR.major && one.minor >= FLOOR.minor));
        return one?.family === family && isOffered ? [{ id, ...one }] : [];
      })
      .sort((a, b) => b.major - a.major || b.minor - a.minor)
      .map(({ id }) => id);
  const families = ModelIds.families
    .map((family) => ({ family, ids: newestFirst(family) }))
    .filter((one) => one.ids.length);
  return {
    current: families.flatMap(({ family, ids: [newest] }) => (newest ? [modelOf(newest, ABOUT[family])] : [])),
    older: families
      .map(({ family, ids: [, ...rest] }) => ({
        family: ModelIds.labelOf(family),
        models: rest.map((id) => modelOf(id)),
      }))
      .filter((one) => one.models.length),
  };
};

const read = async (path: string): Promise<ModelList> => {
  const ids = await idsIn(path);
  if (!ids.size) throw new Error(`no claude model ids in ${path}`);
  return listOf(ids);
};

export const listed = async (): Promise<ModelList> => {
  const path = Host.installed();
  if (!path) throw new Error("claude is not installed");
  const { mtimeMs } = statSync(path);
  if (held?.path === path && held.mtimeMs === mtimeMs) return held.list;
  const list = read(path);
  held = { path, mtimeMs, list };
  return list.catch((error: unknown) => {
    if (held?.list === list) held = undefined;
    throw error;
  });
};
