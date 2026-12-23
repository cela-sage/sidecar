import z from "zod";
import { Json } from "../../../../lib/json.ts";
import { RuleStore } from "../../../../lib/rule/store.ts";
import { errorText } from "../../../../lib/text.ts";
import type { ScopeLine } from "../../../../shared/types/project.ts";
import { Agent } from "../../model/agent.ts";
import { SCOPE_STANDARD } from "../../rule/scope-standard.ts";
import { ProjectEdit } from "../edit.ts";
import { ProposalPrompt } from "./prompt.ts";
import { ProjectProposals } from "./index.ts";
import { FolderReader } from "./read.ts";

const Level = z.enum(["project", "domain", "team"]);

const Asked = z.object({
  level: Level,
  name: z.string().trim().min(1),
  home: z.string().optional(),
  project: z.string().default(""),
  folders: z.array(ProjectEdit.Path).max(64),
  proposal: z.string().optional(),
  current: ProjectProposals.Current,
  change: z.object({ told: z.string().trim().min(1).max(4000), text: z.string().max(RuleStore.MAX_CHARS) }).optional(),
});

type Asked = z.infer<typeof Asked>;
type Level = z.infer<typeof Level>;

const TIMEOUT_MS = 5 * 60_000;

const SYSTEM = `You are Chief of Staff, and you write one standing document that the AI agents of a project load: the rule of the whole project, of one domain, or of one team. A domain is a department of the project with its own expertise and its own lead, and a team is a squad inside a domain. You get what was read in the project's folders, its CLAUDE.md and README files, how its domains and teams stand now, and the one to write. Answer in JSON Lines and nothing else, no code fence, with newlines escaped as \\n inside strings.

The first line is {"note":"<what it covers, at most six words>"}. Then one line per block of the document in order, {"text":"<the block>"}, where a block is a heading, a paragraph or a whole list.

${SCOPE_STANDARD}

A project's document holds at most 6000 characters, a domain's or a team's at most 2500, and each says only what its own level adds. A domain's always holds both **Owns:** and **Leaves to others:**, each one line that goes on after its label, drawn so that it overlaps no other domain on the chart. A team's says what the team owns inside its domain and leaves to the domain's other teams. A domain or team that was just added may be one the sources say little about, so its name and its place on the chart decide what it owns.

When the input holds a document and what the user asks you to change in it, write the whole document again with that change made and every other line word for word as it stands.`;

const Note = z.object({ note: z.string() });
const Block = z.object({ text: z.string().min(1) });

const ASKS: Record<Level, (asked: Asked) => string> = {
  project: ({ name }) => `The rule of the project ${name}`,
  domain: ({ name }) => `The rule of the domain ${name}`,
  team: ({ name, home }) => `The rule of the team ${name}${home ? `, in the domain ${home}` : ""}`,
};

const promptOf = (asked: Asked): string => {
  const { change, current, folders, project, proposal, level } = asked;
  const reads = proposal ? ProjectProposals.readsOf(proposal) : [];
  return [
    ...ProposalPrompt.read(reads),
    ...ProposalPrompt.section("The project's files", FolderReader.filesOf(folders)),
    ...ProposalPrompt.section(`The domains and teams${project ? ` of ${project}` : ""}`, ProposalPrompt.chart(current)),
    ...(change ? ProposalPrompt.section("The document as it stands", [change.text]) : []),
    ...(change ? ProposalPrompt.section("What the user asks you to change in it", [change.told]) : []),
    ...ProposalPrompt.section("Write", [ASKS[level](asked)]),
  ].join("\n\n");
};

export interface WriteOptions {
  asked: Asked;
  signal: AbortSignal;
  onLine: (line: ScopeLine) => void;
}

const written = async ({ asked, signal, onLine }: WriteOptions): Promise<void> => {
  const blocks: string[] = [];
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
      blocks.push(block.data.text);
      onLine({ kind: "block", text: block.data.text });
    },
  });
  const text = blocks.join("\n\n");
  if (!text) throw new Error("Opus wrote nothing");
  if (asked.level === "domain") RuleStore.demandScope({ name: asked.name, text });
  onLine({ kind: "done" });
};

const write = (options: WriteOptions): Promise<void> =>
  written(options).catch((error: unknown) => {
    if (options.signal.aborted) return;
    console.error(`[scope] ${options.asked.name}`, error);
    options.onLine({ kind: "failed", failure: errorText(error) });
  });

export const ScopeWriter = { Asked, write };
