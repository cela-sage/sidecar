import z from "zod";
import { Documents } from "../../db/documents.ts";
import { Notices } from "../../../shared/utils/notices.ts";

const KIND = "notice.read";

const all = (): Record<string, number> =>
  Object.fromEntries(Documents.all(KIND, z.number()).map(({ key, value }) => [key, value]));

const mark = (ids: string[]): void => {
  const at = Date.now();
  for (const id of ids) Documents.put({ kind: KIND, key: id, value: at, at });
};

const raises = (): Set<string> => new Set(Object.keys(all()).flatMap((id) => Notices.postOf(id) ?? []));

export const NoticeRead = { all, mark, raises };
