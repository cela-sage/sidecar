import z from "zod";
import { Documents } from "../../db/documents.ts";

const KIND = "notice.hidden";

const all = (): Record<string, number> =>
  Object.fromEntries(Documents.all(KIND, z.number()).map(({ key, value }) => [key, value]));

const mark = (ids: string[]): void => {
  const at = Date.now();
  for (const id of ids) Documents.put({ kind: KIND, key: id, value: at, at });
};

const clear = (ids: string[]): void => {
  for (const id of ids) Documents.drop(KIND, id);
};

export const NoticeHidden = { all, clear, mark };
