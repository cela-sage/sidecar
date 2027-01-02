import { existsSync } from "node:fs";
import { join } from "node:path";
import { listDir, readJsonRecord } from "../../../../lib/file.ts";
import { Json } from "../../../../lib/json.ts";
import { ReadOn } from "../row/read-on.ts";
import type { TranscriptRef } from "../list/transcripts.ts";
import { Uses, type Figures, type Use } from "./use.ts";

interface AgentUse extends Figures {
  id: string;
  at: number;
}

interface AgentMeta {
  agentType?: string;
  description?: string;
}

const AGENT_FILE = /^agent-(.+)\.jsonl$/;

const AGENTS_KEPT = 2048;

interface AgentRows {
  at?: number;
  uses: Map<string, Use>;
}

const rowsIn = ReadOn.keep<AgentRows>({
  begin: () => ({ uses: new Map() }),
  most: AGENTS_KEPT,
  take: (rows, { text }) => {
    const entry = Json.recordOf(text);
    if (!entry) return;
    rows.at ??= Date.parse(String(entry.timestamp));
    const said = Uses.of(entry);
    if (said) Uses.add(rows.uses, said);
  },
});

const useOf = (file: string, id: string): AgentUse | undefined => {
  const { at, uses } = rowsIn(file);
  return at ? { id, at, ...Uses.total(uses) } : undefined;
};

const metaPath = (dir: string, id: string): string => join(dir, `agent-${id}.meta.json`);

// A side question writes a file here too, with no meta beside it, and no one started it as an agent.
const within = (dir: string): AgentUse[] =>
  listDir(dir).flatMap((name) => {
    const id = AGENT_FILE.exec(name)?.[1];
    if (!id || !existsSync(metaPath(dir, id))) return [];
    return useOf(join(dir, name), id) ?? [];
  });

const dirOf = ({ path }: TranscriptRef): string => join(path.replace(/\.jsonl$/, ""), "subagents");

const foldersOf = (ref: TranscriptRef): string[] => {
  const dir = dirOf(ref);
  const flows = join(dir, "workflows");
  return [dir, ...listDir(flows).map((one) => join(flows, one))];
};

const of = (ref: TranscriptRef): AgentUse[] => foldersOf(ref).flatMap(within);

/** The files of every agent that started at a time or after it. */
const filesSince = (ref: TranscriptRef, since: number): string[] =>
  foldersOf(ref).flatMap((dir) =>
    listDir(dir).flatMap((name) => {
      const id = AGENT_FILE.exec(name)?.[1];
      const { at = 0 } = id ? rowsIn(join(dir, name)) : {};
      return id && at >= since ? [join(dir, name), metaPath(dir, id)].filter((path) => existsSync(path)) : [];
    }),
  );

const metaOf = (ref: TranscriptRef, id: string): AgentMeta => {
  const meta = readJsonRecord(metaPath(dirOf(ref), id));
  return { agentType: Json.text(meta?.agentType), description: Json.text(meta?.description) };
};

export const WorkedAgents = { filesSince, metaOf, of };
