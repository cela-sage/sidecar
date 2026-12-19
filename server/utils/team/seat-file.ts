import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import type { Seat } from "../../../shared/types/conversation/status.ts";
import { Copies, type CopyNote } from "../rule/copy.ts";
import { Roles } from "../conversation/process/role.ts";
import { Seating } from "./seating.ts";
import { transcriptIndex } from "../conversation/list/transcripts.ts";

const KIND = "seat-file" as const;

const bodyOf = (raw: string): string => raw.replace(/^---\n[\s\S]*?\n---\n/, "").trim();

const isNewerThanConversation = (path: string, key: string): boolean => {
  const ref = transcriptIndex().get(key);
  const born = ref && statSync(ref.path, { throwIfNoEntry: false })?.birthtimeMs;
  return !!born && statSync(path).mtimeMs > born;
};

const of = (seat?: Seat): string | undefined => {
  const path = Roles.agentFor(seat)?.file;
  return path ? bodyOf(readFileSync(path, "utf8")) : undefined;
};

const noteOf = (key: string): CopyNote | undefined => {
  const path = Roles.agentFor(Seating.of(key))?.file;
  if (!path) return undefined;
  const hash = createHash("sha256")
    .update(bodyOf(readFileSync(path, "utf8")))
    .digest("hex");
  const known = Copies.held(KIND, key);
  if (known === hash) return undefined;
  if (known || isNewerThanConversation(path, key))
    return { kind: KIND, hash, line: `Your role file changed since your copy. Read ${path} before you answer.` };
  Copies.keep({ kind: KIND, key, hash });
  return undefined;
};

export const SeatFiles = { noteOf, of };
