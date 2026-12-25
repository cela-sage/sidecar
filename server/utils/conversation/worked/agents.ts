import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { listDir, readJsonRecord, readTextSafe } from "../../../../lib/file.ts";
import { Json } from "../../../../lib/json.ts";
import { splitLines } from "../../../../lib/text.ts";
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

const held = new Map<string, { size: number; mtimeMs: number; use?: AgentUse }>();

const useOf = (file: string, id: string): AgentUse | undefined => {
  const uses = new Map<string, Use>();
  let at: number | undefined;
  for (const line of splitLines(readTextSafe(file) ?? "")) {
    const entry = Json.recordOf(line);
    if (!entry) continue;
    at ??= Date.parse(String(entry.timestamp));
    const said = Uses.of(entry);
    if (said) Uses.add(uses, said);
  }
  return at ? { id, at, ...Uses.total(uses) } : undefined;
};

const heldUseOf = (file: string, id: string): AgentUse | undefined => {
  const { size, mtimeMs } = statSync(file);
  const known = held.get(file);
  if (known?.size === size && known.mtimeMs === mtimeMs) return known.use;
  const use = useOf(file, id);
  held.set(file, { size, mtimeMs, use });
  return use;
};

const metaPath = (dir: string, id: string): string => join(dir, `agent-${id}.meta.json`);

// A side question writes a file here too, with no meta beside it, and no one started it as an agent.
const within = (dir: string): AgentUse[] =>
  listDir(dir).flatMap((name) => {
    const id = AGENT_FILE.exec(name)?.[1];
    if (!id || !existsSync(metaPath(dir, id))) return [];
    try {
      return heldUseOf(join(dir, name), id) ?? [];
    } catch {
      return [];
    }
  });

const dirOf = ({ path }: TranscriptRef): string => join(path.replace(/\.jsonl$/, ""), "subagents");

const of = (ref: TranscriptRef): AgentUse[] => {
  const dir = dirOf(ref);
  const flows = join(dir, "workflows");
  return [...within(dir), ...listDir(flows).flatMap((one) => within(join(flows, one)))];
};

const metaOf = (ref: TranscriptRef, id: string): AgentMeta => {
  const meta = readJsonRecord(metaPath(dirOf(ref), id));
  return { agentType: Json.text(meta?.agentType), description: Json.text(meta?.description) };
};

/** The agents a conversation started, each with what it used, read from the transcripts beside its own. */
export const WorkedAgents = { metaOf, of };
