import { open } from "node:fs/promises";
import z from "zod";
import { Json } from "../../../../lib/json.ts";
import { splitLines } from "../../../../lib/text.ts";
import { Moves } from "../list/move.ts";
import { transcriptIndex, type TranscriptRef } from "../list/transcripts.ts";

const Use = z.object({
  message: z.object({
    content: z.array(
      z.object({
        type: z.string(),
        id: z.string().optional(),
        input: z.object({ command: z.string(), description: z.string().optional() }).optional(),
      }),
    ),
  }),
});

const Started = z.object({
  message: z.object({ content: z.array(z.object({ tool_use_id: z.string().optional() })) }),
  toolUseResult: z.object({ backgroundTaskId: z.string() }),
});

const CHUNK_BYTES = 256 * 1024;
const NOTIFIED = /<task-id>([^<]+)<\/task-id>/;

interface Launch {
  command: string;
  description?: string;
  startedAt: number;
}

export interface EndedShell extends Launch {
  id: string;
  doneAt?: number;
}

interface Scan {
  scanned: number;
  launches: Map<string, Launch>;
  shells: Map<string, Launch>;
  doneAt: Map<string, number>;
}

const scans = new Map<string, Scan>();
const reading = new Map<string, Promise<void>>();

const stampOf = (line: string): number => Date.parse(Json.text(Json.recordOf(line)?.timestamp) ?? "");

// Claude Code drops a finished shell from the job's fan, so the transcript is the one record still naming it.
const take = (seen: Scan, text: string): void => {
  for (const line of splitLines(text)) {
    if (line.includes('"run_in_background":true')) {
      const startedAt = stampOf(line);
      for (const block of Json.parse(Use, line)?.message.content ?? []) {
        if (block.type === "tool_use" && block.id && block.input)
          seen.launches.set(block.id, { ...block.input, startedAt });
      }
    }
    if (line.includes('"backgroundTaskId"')) {
      const started = Json.parse(Started, line);
      const launch = seen.launches.get(started?.message.content[0]?.tool_use_id ?? "");
      if (started && launch) seen.shells.set(started.toolUseResult.backgroundTaskId, launch);
    }
    const id = line.includes("<task-notification>") ? NOTIFIED.exec(line)?.[1] : undefined;
    const doneAt = stampOf(line);
    if (id && !seen.doneAt.has(id) && !Number.isNaN(doneAt)) seen.doneAt.set(id, doneAt);
  }
};

// Through the last whole line of each chunk, and a line longer than the chunk doubles it until the line fits.
const catchUp = async (seen: Scan, { path, size }: TranscriptRef): Promise<void> => {
  const file = await open(path, "r");
  try {
    let length = CHUNK_BYTES;
    while (seen.scanned < size) {
      const buffer = Buffer.alloc(Math.min(length, size - seen.scanned));
      const { bytesRead } = await file.read(buffer, 0, buffer.length, seen.scanned);
      const whole = buffer.subarray(0, bytesRead).lastIndexOf(0x0a) + 1;
      if (!whole) {
        if (bytesRead < buffer.length || seen.scanned + buffer.length >= size) return;
        length *= 2;
        continue;
      }
      take(seen, buffer.subarray(0, whole).toString("utf8"));
      seen.scanned += whole;
      length = CHUNK_BYTES;
    }
  } finally {
    await file.close();
  }
};

const sync = (ref: TranscriptRef): Scan => {
  const known = scans.get(ref.path);
  const seen: Scan =
    known && known.scanned <= ref.size
      ? known
      : { scanned: 0, launches: new Map(), shells: new Map(), doneAt: new Map() };
  scans.set(ref.path, seen);
  if (seen.scanned < ref.size && !reading.has(ref.path)) {
    reading.set(
      ref.path,
      catchUp(seen, ref)
        .catch((error) => console.error(`[tasks] could not read ${ref.path}`, error))
        .finally(() => reading.delete(ref.path)),
    );
  }
  return seen;
};

const refsOf = (key: string, index: ReadonlyMap<string, TranscriptRef>): TranscriptRef[] =>
  Moves.before(key).flatMap((one) => index.get(one) ?? []);

// A first read of every transcript takes seconds, so a poll answers with what is scanned so far and the next one has the rest.
const of = (key: string, index = transcriptIndex()): EndedShell[] =>
  refsOf(key, index).flatMap((ref) => {
    const { shells, doneAt } = sync(ref);
    return [...shells].map(([id, launch]) => ({ ...launch, id, doneAt: doneAt.get(id) }));
  });

const settled = async (key: string): Promise<void> => {
  const refs = refsOf(key, transcriptIndex());
  for (const ref of refs) sync(ref);
  await Promise.all(refs.map((ref) => reading.get(ref.path)));
};

export const EndedShells = { of, settled };
