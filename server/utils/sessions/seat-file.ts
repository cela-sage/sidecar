import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import z from "zod";
import { Documents } from "../../db/documents.ts";
import { Roles } from "./roles.ts";
import { Seats } from "./seats.ts";
import { transcriptIndex } from "./transcripts.ts";

const KIND = "seat-file";
const Held = z.object({ hash: z.string() });

const bodyOf = (raw: string): string => raw.replace(/^---\n[\s\S]*?\n---\n/, "").trim();

const isNewerThanConversation = (path: string, key: string): boolean => {
  const ref = transcriptIndex().get(key);
  const born = ref && statSync(ref.path, { throwIfNoEntry: false })?.birthtimeMs;
  return !!born && statSync(path).mtimeMs > born;
};

const framed = (body: string): string =>
  `The sidecar passes you your seat file again, because it changed since this conversation started and a restart keeps the old text. Work by this from here:\n\n${body}`;

const passOn = (key: string): string | undefined => {
  const name = Seats.nameOf(key);
  const path = name && Roles.agentFor(name)?.file;
  if (!path) return undefined;
  const body = bodyOf(readFileSync(path, "utf8"));
  const hash = createHash("sha256").update(body).digest("hex");
  const known = Documents.get({ kind: KIND, key, schema: Held })?.hash;
  Documents.put({ kind: KIND, key, value: { hash } });
  if (known === hash) return undefined;
  return known || isNewerThanConversation(path, key) ? framed(body) : undefined;
};

export const SeatFiles = { passOn };
