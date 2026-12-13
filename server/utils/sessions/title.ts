import { appendFileSync } from "node:fs";
import { join } from "node:path";
import { splitLines } from "../../../lib/text.ts";
import { Json } from "../../../lib/json.ts";
import { writeAtomic } from "../../../lib/files.ts";
import { jobOf, jobStateOf, refreshJobs } from "./jobs.ts";
import { jobsHome } from "./paths.ts";
import { readRange, transcriptIndex, type TranscriptRef } from "./transcripts.ts";

export interface Retitle {
  key: string;
  title: string;
}

// The job list reads its own name rather than the transcript's, and a name marked as yours is never renamed for you.
export const retitle = async ({ key, title }: Retitle): Promise<boolean> => {
  const transcript = transcriptIndex().get(key);
  const job = jobOf(key);
  const state = jobStateOf(job);
  if (!transcript && !state) return false;
  if (transcript) {
    const record = { type: "custom-title", customTitle: title, sessionId: transcript.id };
    appendFileSync(transcript.path, `${JSON.stringify(record)}\n`);
  }
  if (state) {
    const path = join(jobsHome(), job, "state.json");
    writeAtomic({ path, text: JSON.stringify({ ...state, name: title, nameSource: "user" }, undefined, 2) });
    await refreshJobs();
  }
  return true;
};

const titled = new Map<string, { scanned: number; title?: string }>();

// A first turn can write megabytes after its title, which leaves the record behind the tail window.
export const customTitleOf = ({ path, size }: TranscriptRef): string | undefined => {
  const known = titled.get(path);
  const seen = known && known.scanned <= size ? known : { scanned: 0, title: undefined };
  const read = readRange({ path, from: seen.scanned, to: size });
  if (!read) return seen.title;
  let { title } = seen;
  for (const line of splitLines(read.text)) {
    if (line.includes('"customTitle"')) title = Json.text(Json.recordOf(line)?.customTitle) || title;
  }
  titled.set(path, { scanned: read.end, title });
  return title;
};

export const titleBefore = ({ path, size }: TranscriptRef, other: string): string | undefined => {
  let title: string | undefined;
  for (const line of splitLines(readRange({ path, from: 0, to: size })?.text ?? "")) {
    const named = line.includes('"customTitle"') ? Json.text(Json.recordOf(line)?.customTitle) : undefined;
    if (named && named !== other) title = named;
  }
  return title;
};
