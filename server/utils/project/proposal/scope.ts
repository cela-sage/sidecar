import z from "zod";
import { Json } from "../../../../lib/json.ts";
import type { ChartNames, FolderRead, OnboardDocument, ScopeLine } from "../../../../shared/types/project.ts";
import { Agent } from "../../model/agent.ts";
import { SCOPE_STANDARD } from "../../rule/scope-standard.ts";
import { ProposalPrompt } from "./prompt.ts";
import { FolderReader } from "./read.ts";

type Level = OnboardDocument["level"];

export interface ScopeChange {
  text: string;
  told: string;
}

export interface ScopeWriting {
  current: ChartNames;
  folders: string[];
  gone: string[];
  level: Level;
  name: string;
  project: string;
  change?: ScopeChange;
  home?: string;
  reads?: FolderRead[];
  was?: string;
}

const TIMEOUT_MS = 5 * 60_000;

const SYSTEM = `You are Chief of Staff, and you write one standing document that the AI agents of a project load: the rule of the whole project, of one domain, or of one team. A domain is a department of the project with its own expertise and its own lead, and a team is a squad inside a domain. You get what was read in the project's folders, its CLAUDE.md and README files, how its domains and teams stand now, and the one to write. Answer in JSON Lines and nothing else, no code fence, with newlines escaped as \\n inside strings.

The first line is {"note":"<what it covers, at most six words>"}. Then one line per block of the document in order, {"text":"<the block>"}, where a block is a heading, a paragraph or a whole list.

${SCOPE_STANDARD}

A project's document holds at most 6000 characters, a domain's or a team's at most 2500, and each says only what its own level adds. A domain's always holds both **Owns:** and **Leaves to others:**, drawn so that it overlaps no other domain on the chart. A team's says what the team owns inside its domain and leaves to the domain's other teams. A domain or team that was just added may be one the sources say little about, so its name and its place on the chart decide what it owns. What the user took off the chart is no part of the project, so nothing you write names it.

When the input holds a document and what the user asks you to change in it, write the whole document again with that change made and every other line word for word as it stands.

When the input holds a document from before a team changed domains, write it again for the domains and teams as they stand now. A domain owns the work of the teams listed under it and of no other, and what the old document settled that the move leaves true stays in it.`;

const Note = z.object({ note: z.string() });
const Block = z.object({ text: z.string().min(1) });

const ASKS: Record<Level, (asked: ScopeWriting) => string> = {
  project: ({ name }) => `The rule of the project ${name}`,
  domain: ({ name }) => `The rule of the domain ${name}`,
  team: ({ name, home }) => `The rule of the team ${name}${home ? `, in the domain ${home}` : ""}`,
};

const promptOf = (asked: ScopeWriting): string => {
  const { change, current, folders, gone, level, project, reads = [], was } = asked;
  return [
    ...ProposalPrompt.read(reads),
    ...ProposalPrompt.section("The project's files", FolderReader.filesOf(folders)),
    ...ProposalPrompt.section(`The domains and teams${project ? ` of ${project}` : ""}`, ProposalPrompt.chart(current)),
    ...ProposalPrompt.gone(gone),
    ...(change ? ProposalPrompt.section("The document as it stands", [change.text]) : []),
    ...(change ? ProposalPrompt.section("What the user asks you to change in it", [change.told]) : []),
    ...ProposalPrompt.section("The document from before a team changed domains", was ? [was] : []),
    ...ProposalPrompt.section("Write", [ASKS[level](asked)]),
  ].join("\n\n");
};

export interface WriteOptions {
  asked: ScopeWriting;
  signal: AbortSignal;
  onLine: (line: ScopeLine) => void;
}

const write = async ({ asked, signal, onLine }: WriteOptions): Promise<void> => {
  let blocks = 0;
  await Agent.opusLines({
    effort: "medium",
    prompt: promptOf(asked),
    signal,
    system: SYSTEM,
    timeoutMs: TIMEOUT_MS,
    onLine: (line) => {
      const json = Json.of(line);
      const note = Note.safeParse(json);
      if (note.success) return onLine({ kind: "note", note: note.data.note });
      const block = Block.safeParse(json);
      if (!block.success) return;
      blocks += 1;
      onLine({ kind: "block", text: block.data.text });
    },
  });
  if (!blocks) throw new Error("Opus wrote nothing");
  onLine({ kind: "done" });
};

export const ScopeWriter = { write };
