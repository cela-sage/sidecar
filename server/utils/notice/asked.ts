import z from "zod";
import { Documents } from "../../db/documents.ts";
import { Seen } from "../conversation/list/seen.ts";

const KIND = "asked";

const at = (key: string): number | undefined => Documents.get({ kind: KIND, key, schema: z.number() });

const put = (key: string, from = Date.now()): void => Documents.put({ kind: KIND, key, value: from, at: from });

const drop = (key: string): void => void Documents.drop(KIND, key);

const first = (key: string, from = Date.now()): void => {
  if (at(key)) return;
  put(key, from);
  Seen.first(key, from);
};

export const ChatAsked = { at, drop, first, put };
