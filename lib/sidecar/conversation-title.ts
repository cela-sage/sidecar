import { join } from "node:path";
import z from "zod";
import { readTextSafe } from "../files.ts";
import { configRoot } from "./paths.ts";

const Row = z.object({ name: z.string().optional(), jobId: z.string().optional() });
const Job = z.object({ name: z.string().optional() });
const Retitled = z.object({ customTitle: z.string() });

const jsonOf = (text = ""): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

const retitledIn = (transcript: string): string | undefined => {
  let title: string | undefined;
  for (const line of (readTextSafe(transcript) ?? "").split("\n"))
    if (line.includes('"customTitle"')) title = Retitled.safeParse(jsonOf(line)).data?.customTitle || title;
  return title;
};

// The same order the sessions list reads a name in, and a hook's parent is the Claude Code process that lists itself.
const ofHook = (transcript: string): string | undefined => {
  const row = Row.safeParse(jsonOf(readTextSafe(join(configRoot(), "sessions", `${process.ppid}.json`)))).data;
  const state = row?.jobId ? readTextSafe(join(configRoot(), "jobs", row.jobId, "state.json")) : undefined;
  return retitledIn(transcript) || Job.safeParse(jsonOf(state)).data?.name || row?.name;
};

export const ConversationTitle = { ofHook };
