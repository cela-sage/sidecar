import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import z from "zod";
import { Json } from "../../../lib/json.ts";
import { Sidecar } from "../../../lib/sidecar/paths.ts";
import { Documents } from "../../db/documents.ts";
import { readBack, transcriptIndex } from "./transcripts.ts";

const KIND = "house-rule";
const OPENING = "The sidecar is installed";
const Held = z.object({ hash: z.string() });
const Injected = z.object({ attachment: z.object({ hookEvent: z.literal("SessionStart"), content: z.string() }) });

const hashOf = (text: string): string => createHash("sha256").update(text.trim()).digest("hex");

const framed = (body: string): string =>
  `The sidecar passes you its house rule again, because it changed since this conversation started and a resume keeps the old text. Work by this from here:\n\n${body}`;

const heldInTranscript = (key: string): string | undefined => {
  const path = transcriptIndex().get(key)?.path;
  const size = path && statSync(path, { throwIfNoEntry: false })?.size;
  if (!path || !size) return undefined;
  let held: string | undefined;
  readBack({
    path,
    from: 0,
    to: size,
    mark: Buffer.from(OPENING),
    visit: (line) => {
      const content = Json.parse(Injected, line.toString("utf8"))?.attachment.content;
      held = content?.startsWith(OPENING) ? hashOf(content) : undefined;
      return !!held;
    },
  });
  return held;
};

// A conversation with no copy yet is starting, and the SessionStart hook hands it the current text.
const passOn = (key: string): string | undefined => {
  const body = readFileSync(join(Sidecar.root(), "rules", "sidecar.md"), "utf8").trim();
  const hash = hashOf(body);
  const known = Documents.get({ kind: KIND, key, schema: Held })?.hash ?? heldInTranscript(key);
  Documents.put({ kind: KIND, key, value: { hash } });
  return known && known !== hash ? framed(body) : undefined;
};

export const HouseRule = { passOn };
