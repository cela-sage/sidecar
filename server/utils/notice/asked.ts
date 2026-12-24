import z from "zod";
import { Documents } from "../../db/documents.ts";

const KIND = "asked";

/** When the user last wrote to a conversation from Sidecar and has not been told of an answer. */
export const ChatAsked = {
  at: (key: string): number | undefined => Documents.get({ kind: KIND, key, schema: z.number() }),
  drop: (key: string): void => void Documents.drop(KIND, key),
  put: (key: string, at = Date.now()): void => Documents.put({ kind: KIND, key, value: at, at }),
};
