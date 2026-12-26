import z from "zod";
import { Documents } from "../../db/documents.ts";

const KIND = "asked";

/** Since when the user waits for a conversation's words and has not been told of any: they wrote to it, or it writes first. */
export const ChatAsked = {
  at: (key: string): number | undefined => Documents.get({ kind: KIND, key, schema: z.number() }),
  drop: (key: string): void => void Documents.drop(KIND, key),
  put: (key: string, at = Date.now()): void => Documents.put({ kind: KIND, key, value: at, at }),
};
