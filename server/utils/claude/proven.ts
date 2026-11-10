import z from "zod";
import { Documents } from "../../db/documents.ts";

const KIND = "claude.proven";

const has = (version: string): boolean => !!Documents.get(KIND, version, z.number());

const mark = (version: string): void => Documents.put(KIND, version, Date.now());

export const ClaudeProven = { has, mark };
