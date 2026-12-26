import z from "zod";
import { Documents, type Kept } from "../../db/documents.ts";

const AGREED = { kind: "claude.restart", key: "agreed", schema: z.string() };
const GOING = "claude.restarting";

/** The version the user said everyone may restart on. */
const agreed = (): string | undefined => Documents.get(AGREED);

const agree = (version: string): void => Documents.put({ kind: AGREED.kind, key: AGREED.key, value: version });

/** Notes that an agent is stopped only to start again, so a server that ends in between still owes it the start. */
const left = (key: string, version: string): void => Documents.put({ kind: GOING, key, value: version });

const back = (key: string): boolean => Documents.drop(GOING, key);

const away = (): Kept<string>[] => Documents.all(GOING, z.string());

export const ClaudeBook = { agree, agreed, away, back, left };
