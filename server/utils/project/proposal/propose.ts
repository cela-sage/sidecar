import z from "zod";
import { Json } from "../../../../lib/json.ts";
import type { FolderRead, ProposalAsk, ProposedDomain, ProposedTeam } from "../../../../shared/types/project.ts";
import { Agent } from "../../model/agent.ts";
import { SCOPE_STANDARD } from "../../rule/scope-standard.ts";

const OPUS_MS = 15 * 60_000;

const SYSTEM = `You set up a software project's organisation and write the standing documents its AI agents load. You get what was read in each folder, the project's CLAUDE.md and README files with the CLAUDE.md lines numbered, and for an existing project what was read in its workstreams and channels. Answer in JSON Lines and nothing else, no code fence, with newlines escaped as \\n inside strings.

The first line is {"project":true,"summary":"<one sentence of at most twenty words on how this project divides>","scope":"<the project's document>"}.

Then one line per domain, {"domain":"<the formal name a company gives that function>","emoji":"<one emoji that fits it>","note":"<what it covers, at most six words>","folders":["<folder name>"],"scope":"<the domain's document>"}. The project is a company, and a domain is one of its departments: a function with its own expertise and its own judge, named with the formal word a company uses for it, such as Product, Engineering, Applied AI, Marketing, Sales, Customer Success, Operations, Finance or Compliance. Decide the domains by which kind of expert has to judge the work, never by which part of the product it is or which folder holds it, so two areas the same lead would judge are one domain. What people see and do in the product, its features, UI and UX, is judged by a product lead and is Product, while infrastructure, tooling and code health are judged by an engineer and are Engineering, so a project with users splits its app between the two, and a library with none has no Product. Every folder belongs to at least one domain. Propose as few domains as the work really needs: most projects have three, one that is a single piece of work has one, and none has more than six. When the input lists existing domains, write one line for each with its name exactly as given and propose no other.

Then, when the input lists teams, one line per team, {"team":"<its slug exactly as given>","home":"<the name of the domain it belongs to>","scope":"<the team's document>"}. A team is a squad, one lasting part of a single function's work, such as one macro feature inside Product, so its home is the domain whose expert judges that work, and one domain may hold more teams than another. When the input lists teams, never propose a new one. When it lists none, the project is new: propose the teams the work needs now, one line each, {"team":"<the team's name, one or two words>","home":"<the name of its domain>","note":"<what it covers, at most six words>","scope":"<the team's document>"}, as few as the work needs, and a domain with no lasting squads has none.

When the input holds what the user asks you to change, start from the proposal as the user left it, change only what they ask, and keep every other domain and team as it stands.

${SCOPE_STANDARD}

The project's document holds at most 6000 characters and says what every agent on the project needs. A domain's or a team's holds at most 2500 characters and says only what its level adds. A domain's always holds both **Owns:** and **Leaves to others:**, and in a project with one domain its Leaves to others names what sits outside the project. A team's says what the team owns and what it has settled for good, from its workstream. End every line of the project's document that draws on a CLAUDE.md with one ⟦<that file's path>:<the line number>⟧, at the very end of the line and nowhere else, except a heading or a blank line, and the other documents carry no marks.`;

const Project = z.object({ project: z.literal(true), summary: z.string().default(""), scope: z.string().default("") });
const Domain = z.object({
  domain: z.string().min(1),
  emoji: z
    .string()
    .regex(/^\p{RGI_Emoji}$/v)
    .optional()
    .catch(undefined),
  note: z.string().default(""),
  folders: z.array(z.string()).default([]),
  scope: z.string().default(""),
});
const Team = z.object({
  team: z.string().min(1),
  home: z.string().optional(),
  note: z.string().default(""),
  scope: z.string().default(""),
});

export type ProjectLine = z.infer<typeof Project>;
export type DomainLine = z.infer<typeof Domain>;
export type TeamLine = z.infer<typeof Team>;

export interface ProposeAsk {
  reads: FolderRead[];
  files: string[];
  domains: ProposedDomain[];
  teams: ProposedTeam[];
  ask?: ProposalAsk;
  onProject: (line: ProjectLine) => void;
  onDomain: (line: DomainLine) => void;
  onTeam: (line: TeamLine) => void;
}

const sectionOf = (heading: string, lines: string[]): string[] =>
  lines.length ? [`# ${heading}\n\n${lines.join("\n")}`] : [];

const leftOf = ({ current }: ProposalAsk): string[] =>
  current.map(({ name, note, teams }) =>
    [
      `- ${name}${note ? `: ${note}` : ""}`,
      ...teams.map((one) => `  - ${one.name}${one.note ? `: ${one.note}` : ""}`),
    ].join("\n"),
  );

const promptOf = ({ reads, files, domains, teams, ask }: ProposeAsk): string =>
  [
    ...sectionOf(
      "What was read",
      reads
        .filter((one) => one.digest)
        .map(({ name, digest, notes }) => `## ${name}\n${digest}${notes ? `\n${notes}` : ""}\n`),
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
    ...(ask ? sectionOf("The proposal as the user left it, domains and their teams", leftOf(ask)) : []),
    ...(ask ? sectionOf("What the user asks you to change", [ask.told]) : []),
  ].join("\n\n");

const run = async (ask: ProposeAsk): Promise<void> => {
  let domainLines = 0;
  await Agent.opusLines({
    effort: "xhigh",
    prompt: promptOf(ask),
    system: SYSTEM,
    timeoutMs: OPUS_MS,
    onLine: (line) => {
      const json = Json.of(line);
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
