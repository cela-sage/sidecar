import z from "zod";
import { Documents } from "../../db/documents.ts";
import type { NoticeDoneItem } from "../../../shared/types/notices.ts";
import { Notices } from "../../../shared/utils/notices.ts";

const Entry = z.object({ at: z.number(), who: z.string(), where: z.string(), what: z.string() });
export type DoneEntry = z.infer<typeof Entry>;

const KIND = "notice.done";

const all = (): Record<string, DoneEntry> =>
  Object.fromEntries(Documents.all(KIND, Entry).map(({ key, value }) => [key, value]));

const mark = (items: NoticeDoneItem[]): void => {
  const at = Date.now();
  for (const { id, who, where, what } of items)
    Documents.put({ kind: KIND, key: id, value: { at, who, where, what }, at });
};

const raises = (): Set<string> => new Set(Object.keys(all()).flatMap((id) => Notices.postOf(id) ?? []));

export const NoticeDone = { all, mark, raises };
