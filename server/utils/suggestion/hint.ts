import z from "zod";
import { Documents } from "../../db/documents.ts";

const KIND = "suggestion";
const KEY = "used";
const LINE = "\x1b[2mType ? and say what you want, as in ? what is using port 3000\x1b[0m\r\n";

const isUsed = (): boolean => !!Documents.get({ kind: KIND, key: KEY, schema: z.literal(true) });

const used = (): void => {
  if (!isUsed()) Documents.put({ kind: KIND, key: KEY, value: true });
};

const line = (): string => (isUsed() ? "" : LINE);

export const SuggestionHint = { line, used };
