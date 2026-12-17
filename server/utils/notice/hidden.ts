import z from "zod";
import { Documents } from "../../db/documents.ts";
import type { Renamed } from "../../../shared/types/workstream/state.ts";
import { Notices } from "../../../shared/utils/notice.ts";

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

const carry = (renamed: Renamed): void => {
  for (const key of Object.keys(all())) {
    const to = Notices.carriedId(key, renamed);
    if (to) Documents.rekey({ kind: KIND, from: key, to });
  }
};

export const NoticeHidden = { all, carry, clear, mark };
