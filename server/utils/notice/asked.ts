import z from "zod";
import { Documents } from "../../db/documents.ts";
import { Seen } from "../conversation/list/seen.ts";

const KIND = "asked";

const at = (key: string): number | undefined => Documents.get({ kind: KIND, key, schema: z.number() });

const put = (key: string, from = Date.now()): void => Documents.put({ kind: KIND, key, value: from, at: from });

const drop = (key: string): void => void Documents.drop(KIND, key);

/** The agent writes to the user from here on, who did not ask it anything. */
const first = (key: string, from = Date.now()): void => {
  if (at(key)) return;
  put(key, from);
  Seen.first(key, from);
};

/** Since when the user waits for a conversation's words and has not been told of any: they wrote to it, or it writes first. */
export const ChatAsked = { at, drop, first, put };
