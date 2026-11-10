import z from "zod";
import type { FolderRead, ProposedDomain, ProposedTeam } from "../../../shared/types/project-proposal.ts";
import { Agent } from "../models/agent.ts";

const OPUS_MS = 15 * 60_000;

const SYSTEM = `You set up a software project's organisation and write the standing documents its AI agents load. You get what was read in each folder, the project's CLAUDE.md and README files with the CLAUDE.md lines numbered, and for an existing project what was read in its workstreams and channels. Answer in JSON Lines and nothing else, no code fence, with newlines escaped as \\n inside strings.

The first line is {"project":true,"summary":"<one sentence of at most twenty words on how this project divides>","scope":"<the project's document>"}.

Then one line per domain, {"domain":"<one or two plain words>","emoji":"<one emoji that fits it>","note":"<what it covers, at most six words>","folders":["<folder name>"],"scope":"<the domain's document>"}. A domain is an area of responsibility, not a folder, so folders that serve the same purpose share one, and every folder belongs to at least one domain. Propose as few domains as the work really needs: most projects have three, one that is a single piece of work has one, and none has more than six. When the input lists existing domains, write one line for each with its name exactly as given and propose no other.

Then, when the input lists teams, one line per team, {"team":"<its slug exactly as given>","home":"<the name of the domain it belongs to>","scope":"<the team's document>"}. Never propose a new team.

A document is Markdown and opens on "# <name>". It then holds, in this order: **Owns:** what this level is accountable for, **Leaves to others:** what it does not do and who does, **Who sits in it:** the seats and what each does, and "## Rules" with the standing rules an agent at this level needs. The project's document holds at most 6000 characters and carries what every agent on the project needs. A domain's or a team's holds at most 2500 characters and says only what its level adds. A team's says what the team really built, from its workstream. Write from what the sources say and never invent a rule or a fact, so a part stays short rather than guessed. End every line of the project's document that comes from a CLAUDE.md with ⟦<that file's path>:<the line number>⟧, except a heading or a blank line, and the other documents carry no marks.`;

const Project = z.object({ project: z.literal(true), summary: z.string().default(""), scope: z.string().default("") });
const Domain = z.object({
  domain: z.string().min(1),
  emoji: z.string().regex(/^\p{RGI_Emoji}$/v).optional().catch(undefined),
  note: z.string().default(""),
  folders: z.array(z.string()).default([]),
  scope: z.string().default(""),
});
const Team = z.object({ team: z.string().min(1), home: z.string().optional(), scope: z.string().default("") });

export type ProjectLine = z.infer<typeof Project>;
export type DomainLine = z.infer<typeof Domain>;
export type TeamLine = z.infer<typeof Team>;

export interface ProposeAsk {
  reads: FolderRead[];
  files: string[];
  domains: ProposedDomain[];
  teams: ProposedTeam[];
  onProject: (line: ProjectLine) => void;
  onDomain: (line: DomainLine) => void;
  onTeam: (line: TeamLine) => void;
}

const sectionOf = (heading: string, lines: string[]): string[] => (lines.length ? [`# ${heading}\n\n${lines.join("\n")}`] : []);

const promptOf = ({ reads, files, domains, teams }: ProposeAsk): string =>
  [
    ...sectionOf(
      "What was read",
      reads.filter((one) => one.digest).map(({ name, digest, notes }) => `## ${name}\n${digest}${notes ? `\n${notes}` : ""}\n`),
    ),
    ...sectionOf("The project's files", files),
    ...sectionOf(
      "Existing domains, kept as they are",
      domains.filter((one) => one.word).map(({ name, note }) => `- ${name}${note ? `: ${note}` : ""}`),
    ),
    ...sectionOf(
      "Teams",
      teams.map(({ slug, title, home }) => `- ${slug}: ${title}${home ? `, in ${home}` : ", which has no domain yet"}`),
    ),
  ].join("\n\n");

const jsonOf = (line: string): unknown => {
  try {
    return JSON.parse(line);
  } catch {
    return undefined;
  }
};

const run = async (ask: ProposeAsk): Promise<void> => {
  let domainLines = 0;
  await Agent.opusLines({
    effort: "xhigh",
    prompt: promptOf(ask),
    system: SYSTEM,
    timeoutMs: OPUS_MS,
    onLine: (line) => {
      const json = jsonOf(line);
      const project = Project.safeParse(json);
      if (project.success) return ask.onProject(project.data);
      const domain = Domain.safeParse(json);
      if (domain.success) {
        domainLines += 1;
        return ask.onDomain(domain.data);
      }
      const team = Team.safeParse(json);
      if (team.success) ask.onTeam(team.data);
    },
  });
  if (!domainLines) throw new Error("Opus proposed no domains");
};

export const DomainProposal = { run };
