import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import z from "zod";
import { Json } from "../../../lib/json.ts";
import { Sidecar } from "../../../lib/sidecar/paths.ts";
import { readBack, transcriptIndex } from "../conversation/list/transcripts.ts";
import { Copies, type CopyNote } from "./copy.ts";

const KIND = "house-rule" as const;
// The rule opened on "The sidecar is installed" before 0.269.3, and a transcript from then still holds that copy.
const OPENING = /^(?:The s|S)idecar is installed/;
const MARK = "idecar is installed";
const Injected = z.object({ attachment: z.object({ hookEvent: z.literal("SessionStart"), content: z.string() }) });

const path = (): string => join(Sidecar.root(), "rules", "sidecar.md");

const hashOf = (text: string): string => createHash("sha256").update(text.trim()).digest("hex");

const lineOf = (): string => `Sidecar's house rule changed since your copy. Read ${path()} before you answer.`;

const heldInTranscript = (key: string): string | undefined => {
  const transcript = transcriptIndex().get(key)?.path;
  const size = transcript && statSync(transcript, { throwIfNoEntry: false })?.size;
  if (!transcript || !size) return undefined;
  let held: string | undefined;
  readBack({
    path: transcript,
    from: 0,
    to: size,
    mark: Buffer.from(MARK),
    visit: (line) => {
      const content = Json.parse(Injected, line.toString("utf8"))?.attachment.content;
      held = content && OPENING.test(content) ? hashOf(content) : undefined;
      return !!held;
    },
  });
  return held;
};

// A conversation with no copy yet is starting, and the SessionStart hook hands it the current text.
const noteOf = (key: string): CopyNote | undefined => {
  const hash = hashOf(readFileSync(path(), "utf8"));
  const known = Copies.held(KIND, key) ?? heldInTranscript(key);
  if (known && known !== hash) return { kind: KIND, hash, line: lineOf() };
  Copies.keep({ kind: KIND, key, hash });
  return undefined;
};

export const HouseRule = { noteOf, path };
