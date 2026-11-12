import z from "zod";
import { Documents } from "../../db/documents.ts";

const KIND = "claude.proven";

const has = (version: string): boolean => !!Documents.get({ kind: KIND, key: version, schema: z.number() });

const mark = (version: string): void => Documents.put({ kind: KIND, key: version, value: Date.now() });

export const ClaudeProven = { has, mark };
