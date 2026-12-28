import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import type { Seat } from "../../../shared/types/conversation/status.ts";
import { Moves } from "../conversation/list/move.ts";
import { Copies, type CopyNote } from "../rule/copy.ts";
import { Roles } from "../conversation/process/role.ts";
import { Seating } from "./seating.ts";
import { transcriptOf } from "../conversation/list/transcripts.ts";

const KIND = "seat-file" as const;
const READ = "seat-file-read" as const;

interface SeatFile {
  hash: string;
  path: string;
  text: string;
}

interface SeatFileStart {
  key: string;
  source: string;
}

const bodyOf = (raw: string): string => raw.replace(/^---\n[\s\S]*?\n---\n/, "").trim();

const isNewerThanConversation = (path: string, key: string): boolean => {
  const ref = transcriptOf(key);
  const born = ref && statSync(ref.path, { throwIfNoEntry: false })?.birthtimeMs;
  return !!born && statSync(path).mtimeMs > born;
};

const of = (seat?: Seat): string | undefined => {
  const path = Roles.agentFor(seat)?.file;
  return path ? bodyOf(readFileSync(path, "utf8")) : undefined;
};

const currentOf = (key: string): SeatFile | undefined => {
  const path = Roles.agentFor(Seating.of(key))?.file;
  if (!path) return undefined;
  const text = bodyOf(readFileSync(path, "utf8"));
  return { hash: createHash("sha256").update(text).digest("hex"), path, text };
};

const readAtStart = (key: string): string | undefined =>
  Moves.before(key)
    .map((one) => Copies.held(READ, one))
    .find((hash) => !!hash);

const noteOf = (key: string): CopyNote | undefined => {
  const now = currentOf(key);
  if (!now) return undefined;
  const { hash, path, text } = now;
  const known = Copies.held(KIND, key) ?? readAtStart(key);
  if (known === hash) return undefined;
  if (known || isNewerThanConversation(path, key))
    return { kind: KIND, hash, text: Copies.renewed("Your role file", text) };
  for (const kind of [KIND, READ]) Copies.keep({ kind, key, hash });
  return undefined;
};

/** Claude Code reads a role file as its process starts, so a compaction goes back to that one and drops a newer one told since. */
const begin = ({ key, source }: SeatFileStart): void => {
  if (source === "compact") Copies.keep({ kind: KIND, key, hash: readAtStart(key) ?? "unknown" });
  if (source !== "startup" && source !== "resume") return;
  const now = currentOf(key);
  if (now) Copies.keep({ kind: READ, key, hash: now.hash });
};

export const SeatFiles = { begin, noteOf, of };
