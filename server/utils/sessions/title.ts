import { appendFileSync, closeSync, openSync, readSync } from "node:fs";
import { join } from "node:path";
import z from "zod";
import type { KeptMap } from "../../db/documents.ts";
import { Json } from "../../../lib/json.ts";
import { writeAtomic } from "../../../lib/files.ts";
import { jobOf, jobStateOf, refreshJobs } from "./jobs.ts";
import { jobsHome } from "./paths.ts";
import { transcriptIndex, type TranscriptRef } from "./transcripts.ts";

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

const CHUNK_BYTES = 1024 * 1024;
const MARK = Buffer.from('"customTitle"');

interface TitleSearch {
  path: string;
  from: number;
  to: number;
  unless?: string;
}

const titleIn = (line: Buffer, unless?: string): string | undefined => {
  const title = Json.text(Json.recordOf(line.toString("utf8"))?.customTitle);
  return title && title !== unless ? title : undefined;
};

// Back from the end a chunk at a time, so a title written late costs only the bytes after it, and `end` is past the last whole line.
const lastTitle = ({ path, from, to, unless }: TitleSearch): { title?: string; end: number } | undefined => {
  try {
    const fd = openSync(path, "r");
    try {
      let end = to;
      let cut: Buffer | undefined;
      let whole: number | undefined;
      while (end > from) {
        const start = Math.max(from, end - CHUNK_BYTES);
        const chunk = Buffer.allocUnsafe(end - start);
        readSync(fd, chunk, 0, chunk.length, start);
        end = start;
        let text = cut ? Buffer.concat([chunk, cut]) : chunk;
        if (!whole) {
          const last = text.lastIndexOf(0x0a);
          if (last < 0) continue;
          whole = start + last + 1;
          text = text.subarray(0, last + 1);
        }
        const first = start === from ? 0 : text.indexOf(0x0a) + 1;
        cut = text.subarray(0, first);
        if (!first && start > from) continue;
        let at = text.lastIndexOf(MARK);
        while (at >= first) {
          const lineStart = text.lastIndexOf(0x0a, at) + 1;
          const title = titleIn(text.subarray(lineStart, text.indexOf(0x0a, at)), unless);
          if (title) return { title, end: whole };
          at = lineStart ? text.lastIndexOf(MARK, lineStart - 1) : -1;
        }
      }
      return { end: whole ?? from };
    } finally {
      closeSync(fd);
    }
  } catch {
    return undefined;
  }
};

export const Titled = z.object({ scanned: z.number(), title: z.string().optional() });
export type Titled = z.infer<typeof Titled>;

let titled: KeptMap<Titled> = new Map();

// The server keeps them in its database, so after a restart a title is searched for only past where the last search ended.
export const keepTitles = (store: KeptMap<Titled>): void => {
  titled = store;
};

// A first turn can write megabytes after its title, which leaves the record behind the tail window.
export const customTitleOf = ({ path, size }: TranscriptRef): string | undefined => {
  const known = titled.get(path);
  const seen = known && known.scanned <= size ? known : { scanned: 0, title: undefined };
  const found = lastTitle({ path, from: seen.scanned, to: size });
  if (!found) return seen.title;
  const title = found.title ?? seen.title;
  titled.set(path, { scanned: found.end, title });
  return title;
};

export const titleBefore = ({ path, size }: TranscriptRef, other: string): string | undefined =>
  lastTitle({ path, from: 0, to: size, unless: other })?.title;
