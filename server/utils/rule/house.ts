import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import z from "zod";
import { Json } from "../../../lib/json.ts";
import { Sidecar } from "../../../lib/sidecar/paths.ts";
import { Documents } from "../../db/documents.ts";
import { deliver } from "../conversation/reach/inbox.ts";
import { keyOf } from "../conversation/list/paths.ts";
import { liveEntries } from "../conversation/list/registry.ts";
import { readBack, transcriptIndex } from "../conversation/list/transcripts.ts";

const KIND = "house-rule";
// The rule opened on "The sidecar is installed" before 0.269.3, and a transcript from then still holds that copy.
const OPENING = /^(?:The s|S)idecar is installed/;
const MARK = "idecar is installed";
const Held = z.object({ hash: z.string() });
const Injected = z.object({ attachment: z.object({ hookEvent: z.literal("SessionStart"), content: z.string() }) });

const path = (): string => join(Sidecar.root(), "rules", "sidecar.md");

const hashOf = (text: string): string => createHash("sha256").update(text.trim()).digest("hex");

const framed = (body: string): string =>
  `Sidecar passes you its house rule again, because it changed since this conversation took its copy. Work by this from here:\n\n${body}`;

const stored = (key: string): string | undefined => Documents.get({ kind: KIND, key, schema: Held })?.hash;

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
const passOn = (key: string): string | undefined => {
  const body = readFileSync(path(), "utf8").trim();
  const hash = hashOf(body);
  const known = stored(key) ?? heldInTranscript(key);
  Documents.put({ kind: KIND, key, value: { hash } });
  return known && known !== hash ? framed(body) : undefined;
};

// passOn marks the copy before the inbox answers, so a resume meanwhile cannot pass it twice, and a refusal takes the mark back.
const passToLive = async (): Promise<void> => {
  await Promise.all(
    liveEntries().map(async ({ id }) => {
      const key = keyOf(id);
      const before = stored(key);
      const text = passOn(key);
      if (!text) return;
      const sent = await deliver({ key, text, canWake: false });
      if (sent.delivered) return console.info(`[house-rule] passed the changed house rule to ${key}`);
      if (before) Documents.put({ kind: KIND, key, value: { hash: before } });
      else Documents.drop(KIND, key);
      console.error(`[house-rule] ${key} did not take the changed house rule: ${sent.reason}`);
    }),
  );
};

export const HouseRule = { passOn, passToLive, path };
