import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import z from "zod";
import { transcriptIndex } from "./transcripts.ts";

const CLEARED = "<local-command-stdout>Goal cleared:";

const Row = z.object({
  type: z.string(),
  content: z.string().optional(),
  attachment: z.object({ type: z.string(), met: z.boolean().optional(), condition: z.string().optional() }).optional(),
});

const rowOf = (line: string): z.infer<typeof Row> | undefined => {
  try {
    return Row.safeParse(JSON.parse(line)).data;
  } catch {
    return undefined;
  }
};

// Claude Code keeps the goal in the session and writes it nowhere but the transcript, so a goal set long ago is read from the top.
const of = async (key: string): Promise<string | undefined> => {
  const ref = transcriptIndex().get(key);
  if (!ref) return undefined;
  let condition: string | undefined;
  for await (const line of createInterface({ input: createReadStream(ref.path) })) {
    if (!line.includes("goal_status") && !line.includes(CLEARED)) continue;
    const row = rowOf(line);
    if (row?.attachment?.type === "goal_status") condition = row.attachment.met ? undefined : row.attachment.condition;
    else if (row?.type === "system" && row.content?.startsWith(CLEARED)) condition = undefined;
  }
  return condition;
};

export const Goal = { of };
