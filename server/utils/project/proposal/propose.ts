import z from "zod";
import { Json } from "../../../../lib/json.ts";
import type { FolderRead, ProposedDomain, ProposedTeam } from "../../../../shared/types/project.ts";
import { Chief, PROJECT_ICONS, type ChartSuggestion } from "../../../../shared/utils/project/index.ts";
import { Agent } from "../../model/agent.ts";
import { SCOPE_STANDARD } from "../../rule/scope-standard.ts";
import { ProposalPrompt } from "./prompt.ts";

const OPUS_MS = 15 * 60_000;

const DOMAINS = `The project is a company, and a domain is one of its departments: a function with its own expertise and its own judge, named with the formal word a company uses for it, such as Product, Engineering, Applied AI, Marketing, Sales, Customer Success, Operations, Finance or Compliance. Decide the domains by which kind of expert has to judge the work, never by which part of the product it is or which folder holds it, so two areas the same lead would judge are one domain. What people see and do in the product, its features, UI and UX, is judged by a product lead and is Product, while infrastructure, tooling and code health are judged by an engineer and are Engineering, so a project with users splits its app between the two, and a library with none has no Product. Every folder belongs to at least one domain. Propose as few domains as the work really needs: most projects have three, one that is a single piece of work has one, and none has more than six.`;

const TEAMS =
  "A team is a squad, one lasting part of a single function's work, such as one macro feature inside Product, so its home is the domain whose expert judges that work. No two teams share a name, whatever their domains, because the name is the team's channel.";

// A person waits on this one, so it draws the chart alone and the rules are written once the chart is up.
const CHART_SYSTEM = `You set up a software project's organisation. You get what was read in each folder and the project's CLAUDE.md and README files. Answer in JSON Lines and nothing else, no code fence.

The first line is {"project":true,"name":"<name>","tag":"<tag>","icon":"<icon>","summary":"<summary>"}. The name is what people call this product, written the way its README or its site writes it, or the way a person would when no file says it, and never the folder's name with its dashes, its version or its typos: paper-trail-web is Paper Trail. The tag is two to five capital letters that stand for the name, because every ticket's number starts with it. The icon is the one of these whose meaning is nearest what the project is about: ${PROJECT_ICONS.join(", ")}. The summary is one sentence of at most twenty words that says what the project is, to someone who has never seen it.

Then one line per domain, {"domain":"<the formal name a company gives that function>","icon":"<one of the same icons>","note":"<what it covers, at most six words>","folders":["<folder name>"]}. ${DOMAINS}

Then one line per team, {"team":"<the team's name, one or two words>","home":"<the name of its domain>","note":"<what it covers, at most six words>"}. ${TEAMS} All work happens in a team, so every domain has at least one and seldom more than three, and a domain whose work is one thing has one team for it.

The chart is whole without what comes last, which is at most three lines of what they might ask you to change on it, the likeliest first, {"suggest":"<the ask as they would text it, a verb and a name, at most four words>","does":[<the changes it makes, in order>]}. A change is one of {"kind":"add","name":"<the domain>","note":"<what it covers, at most six words>"}, {"kind":"add","name":"<the team>","home":"<its domain>","note":"<what it covers, at most six words>"}, {"kind":"move","name":"<the team>","into":"<the domain>"} and {"kind":"merge","name":"<the domain that goes>","into":"<the domain that stays>"}, and a new domain comes with its first team. Each rests on something you read here: work the folders show or plan that nothing on the chart covers yet, or a part of the chart that could as well stand another way. A department that any company could have is no reason by itself, so it is one only where the folders show that work, and when nothing here gives a reason you write none.`;

const DOCUMENTS_SYSTEM = `You set up a software project's organisation and write the standing documents its AI agents load. You get what was read in each folder, the project's CLAUDE.md and README files with the CLAUDE.md lines numbered, and what was read in its workstreams and channels. Answer in JSON Lines and nothing else, no code fence, with newlines escaped as \\n inside strings.

The first line is {"project":true,"summary":"<one sentence of at most twenty words on how this project divides>","scope":"<the project's document>"}.

Then one line per domain, {"domain":"<the formal name a company gives that function>","emoji":"<one emoji that fits it>","note":"<what it covers, at most six words>","folders":["<folder name>"],"scope":"<the domain's document>"}. ${DOMAINS} When the input lists existing domains, write one line for each with its name exactly as given and propose no other.

Then one line per team the input lists, {"team":"<its slug exactly as given>","home":"<the name of the domain it belongs to>","scope":"<the team's document>"}, and never a team it does not list. ${TEAMS} One domain may hold more teams than another.

${SCOPE_STANDARD}

The project's document holds at most 6000 characters and says what every agent on the project needs. A domain's or a team's holds at most 2500 characters and says only what its level adds. A domain's always holds both **Owns:** and **Leaves to others:**, and in a project with one domain its Leaves to others names what sits outside the project. A team's says what the team owns and what it has settled for good, from its workstream. End every line of the project's document that draws on a CLAUDE.md with one ⟦<that file's path>:<the line number>⟧, at the very end of the line and nowhere else, except a heading or a blank line, and the other documents carry no marks.`;

const Project = z.object({
  project: z.literal(true),
  icon: z.string().optional(),
  name: z.string().trim().max(60).optional(),
  scope: z.string().default(""),
  summary: z.string().default(""),
  tag: z.string().trim().max(12).optional(),
});
const Domain = z.object({
  domain: z.string().min(1),
  emoji: z
    .string()
    .regex(/^\p{RGI_Emoji}$/v)
    .optional()
    .catch(undefined),
  icon: z.string().optional(),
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
  /** Nothing is set up yet, so only the chart is asked for. */
  isNew: boolean;
  signal: AbortSignal;
  onProject: (line: ProjectLine) => void;
  onDomain: (line: DomainLine) => void;
  onTeam: (line: TeamLine) => void;
  onSuggestion: (line: ChartSuggestion) => void;
}

const promptOf = ({ reads, files, domains, teams }: ProposeAsk): string =>
  [
    ...ProposalPrompt.read(reads),
    ...ProposalPrompt.section("The project's files", files),
    ...ProposalPrompt.section(
      "Existing domains, kept as they are",
      domains.filter((one) => one.word).map(ProposalPrompt.lineOf),
    ),
    ...ProposalPrompt.section(
      "Teams",
      teams.map(({ slug, title, home }) => `- ${slug}: ${title}${home ? `, in ${home}` : ", which has no domain yet"}`),
    ),
  ].join("\n\n");

const run = async (ask: ProposeAsk): Promise<void> => {
  let domainLines = 0;
  await Agent.opusLines({
    effort: ask.isNew ? "high" : "xhigh",
    prompt: promptOf(ask),
    signal: ask.signal,
    system: ask.isNew ? CHART_SYSTEM : DOCUMENTS_SYSTEM,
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
      if (team.success) return ask.onTeam(team.data);
      const suggestion = Chief.Suggestion.safeParse(json);
      if (suggestion.success) ask.onSuggestion(suggestion.data);
    },
  });
  if (!domainLines) throw new Error("Opus proposed no domains");
};

export const DomainProposal = { run };
