import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import z from "zod";
import { Json } from "../../../lib/json.ts";
import { Sidecar } from "../../../lib/sidecar/paths.ts";
import { readBack, transcriptOf } from "../conversation/list/transcripts.ts";
import { Copies, type CopyNote, type CopySeen } from "./copy.ts";

const KIND = "house-rule" as const;
// The rule opened on "The sidecar is installed" before 0.269.3, and a transcript from then still holds that copy.
const OPENING = /^(?:The s|S)idecar is installed/;
const MARK = "idecar is installed";
const Injected = z.object({
  attachment: z.object({ hookEvent: z.literal("SessionStart"), content: z.union([z.string(), z.array(z.string())]) }),
});

const path = (): string => join(Sidecar.root(), "rules", "sidecar.md");

const hashOf = (text: string): string => createHash("sha256").update(text.trim()).digest("hex");

const lineOf = (): string => `Sidecar's house rule changed since your copy. Read ${path()} before you answer.`;

const heldInTranscript = (key: string): string | undefined => {
  const transcript = transcriptOf(key)?.path;
  const size = transcript && statSync(transcript, { throwIfNoEntry: false })?.size;
  if (!transcript || !size) return undefined;
  let held: string | undefined;
  readBack({
    path: transcript,
    from: 0,
    to: size,
    mark: Buffer.from(MARK),
    visit: (line) => {
      const said = [Json.parse(Injected, line.toString("utf8"))?.attachment.content ?? []].flat();
      const rule = said.find((one) => OPENING.test(one));
      held = rule && hashOf(rule);
      return !!held;
    },
  });
  return held;
};

const isHeld = (key: string): boolean => !!(Copies.held(KIND, key) ?? heldInTranscript(key));

const current = (): CopySeen & { text: string } => {
  const text = readFileSync(path(), "utf8");
  return { kind: KIND, hash: hashOf(text), text };
};

// A conversation with no copy yet is starting, and the mod hands it the current text.
const noteOf = (key: string): CopyNote | undefined => {
  const { hash } = current();
  const known = Copies.held(KIND, key) ?? heldInTranscript(key);
  if (known && known !== hash) return { kind: KIND, hash, line: lineOf() };
  Copies.keep({ kind: KIND, key, hash });
  return undefined;
};

export const HouseRule = { KIND, current, isHeld, noteOf, path };
