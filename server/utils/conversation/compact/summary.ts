import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import z from "zod";
import { Json } from "../../../../lib/json.ts";
import { Reminder } from "../../../../shared/utils/conversation/reminder.ts";
import { CompactionRules } from "../../team/compaction-rule.ts";
import { readBack, transcriptOf } from "../list/transcripts.ts";
import { ReadOn } from "../row/read-on.ts";

const Row = z.object({
  isCompactSummary: z.literal(true),
  uuid: z.string(),
  message: z.object({
    content: z.union([z.string(), z.array(z.object({ text: z.string().optional() }))]),
  }),
});
type Row = z.infer<typeof Row>;

const textOf = ({ message: { content } }: Row): string =>
  Reminder.strip(typeof content === "string" ? content : content.map((part) => part.text ?? "").join(""));

// Claude Code opens it on why the conversation goes on and closes it on what follows, which is true only in that conversation.
const bodyOf = (summary: string): string => {
  const text = summary.replace(/^This session is being continued[\s\S]*?\nSummary:\n/, "");
  const end = text.search(/\n+If you need specific details from before compaction/);
  return (end < 0 ? text : text.slice(0, end)).trim();
};

export interface SummaryShown {
  key: string;
  row: string;
}

const shown = async ({ key, row }: SummaryShown): Promise<string | undefined> => {
  const path = transcriptOf(key)?.path;
  if (!path) return undefined;
  const input = createReadStream(path);
  try {
    for await (const line of createInterface({ input, crlfDelay: Infinity })) {
      if (!line.includes('"isCompactSummary":true') || !line.includes(row)) continue;
      const summary = Json.parse(Row, line);
      if (summary?.uuid === row) return CompactionRules.unmarked(textOf(summary));
    }
    return undefined;
  } finally {
    input.destroy();
  }
};

export interface SummaryPlace {
  path: string;
  from: number;
}

const firstAfter = (place: SummaryPlace): string | undefined => {
  for (const { text } of ReadOn.rows(place)) {
    const summary = text.includes('"isCompactSummary":true') ? Json.parse(Row, text) : undefined;
    if (summary) return textOf(summary);
  }
  return undefined;
};

const latest = (key: string): string | undefined => {
  const ref = transcriptOf(key);
  let found: Row | undefined;
  if (ref)
    readBack({
      path: ref.path,
      from: 0,
      to: ref.size,
      mark: Buffer.from('"isCompactSummary":true'),
      visit: (line) => !!(found = Json.parse(Row, line.toString("utf8"))),
    });
  return found && bodyOf(CompactionRules.unmarked(textOf(found)));
};

export const CompactSummary = { firstAfter, latest, shown };
