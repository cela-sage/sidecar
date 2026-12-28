import z from "zod";
import { Json } from "../../../../lib/json.ts";
import type { ChartWay, FolderRead, ProposedDomain, ProposedTeam } from "../../../../shared/types/project.ts";
import {
  Chief,
  PROJECT_ICONS,
  Splits,
  type ChartSuggestion,
  type SplitName,
} from "../../../../shared/utils/project/index.ts";
import { Agent } from "../../model/agent.ts";
import { SCOPE_STANDARD } from "../../rule/scope-standard.ts";
import { DomainStandard } from "./domain-standard.ts";
import { ProposalPrompt } from "./prompt.ts";

const OPUS_MS = 15 * 60_000;
const WHY_MOST = 160;

const { DOMAINS, SPLIT, TEAMS } = DomainStandard;

const CHART_SYSTEM = `You set up a project's organisation. You get what was read in each folder and the project's CLAUDE.md and README files. Answer in JSON Lines and nothing else, no code fence.

${SPLIT}

The first line is {"project":true,"split":"<the way you chose: ${Splits.NAMES.join(", ")}>","name":"<name>","tag":"<tag>","icon":"<icon>","summary":"<summary>"}. The name is what people call this product, written the way its README or its site writes it, or the way a person would when no file says it, and never the folder's name with its dashes, its version or its typos: paper-trail-web is Paper Trail. The tag is two to five capital letters that stand for the name, because every ticket's number starts with it. The icon is the one of these whose meaning is nearest what the project is about: ${PROJECT_ICONS.join(", ")}. The summary is one sentence of at most twenty words that says what the project is, to someone who has never seen it.

Then one line per domain, {"domain":"<its name>","icon":"<one of the same icons>","note":"<what it covers, at most six words>","folders":["<folder name>"]}. ${DOMAINS}

Then one line per team, {"team":"<the team's name, one or two words>","home":"<the name of its domain>","note":"<what it covers, at most six words>"}. ${TEAMS} All work happens in a team, so every domain has at least one and seldom more than three, and a domain whose work is one thing has one team for it.

Then one line that tells them why, {"why":"I split it by <what divides it, in their words>, because <what in this project decided it>."}, one sentence of at most fourteen words, plain enough for someone who never heard of a domain or a split. With a single domain it opens on "I kept it in one piece, because" instead.

Then, unless there is a single domain, the chart that the next best way draws, whole and in one line, because they can switch to it: {"other":"<that way, another one than you chose>","why":"<the same sentence for this way, with what speaks for it here>","domains":[{"domain":"<its name>","icon":"<icon>","note":"<note>","folders":["<folder name>"],"teams":[{"team":"<its name>","note":"<note>"}]}]}. It covers the same work as the first chart, and all that is said of domains and teams holds in it too.

Last come at most three lines of what they might ask you to change on the first chart, the likeliest first, {"suggest":"<the ask as they would text it, a verb and a name, at most four words>","does":[<the changes it makes, in order>]}. A change is one of {"kind":"add","name":"<the domain>","note":"<what it covers, at most six words>"}, {"kind":"add","name":"<the team>","home":"<its domain>","note":"<what it covers, at most six words>"}, {"kind":"move","name":"<the team>","into":"<the domain>"} and {"kind":"merge","name":"<the domain that goes>","into":"<the domain that stays>"}, and a new domain comes with its first team. Each rests on something you read here: work the folders show or plan that nothing on the chart covers yet, or a part of the chart that could as well stand another way. A merge joins only two domains that lean on the same knowledge, never two that the reason you gave holds apart. Work that any company has is no reason by itself, so it is one only where the folders show it, and when nothing here gives a reason you write none.`;

const DOCUMENTS_SYSTEM = `You set up a project's organisation and write the standing documents its AI agents load. You get what was read in each folder, the project's CLAUDE.md and README files with the CLAUDE.md lines numbered, and what was read in its workstreams and channels. Answer in JSON Lines and nothing else, no code fence, with newlines escaped as \\n inside strings.

${SPLIT}

The first line is {"project":true,"summary":"<one sentence of at most twenty words on how this project divides>","scope":"<the project's document>"}.

Then one line per domain, {"domain":"<its name>","emoji":"<one emoji that fits it>","note":"<what it covers, at most six words>","folders":["<folder name>"],"scope":"<the domain's document>"}. ${DOMAINS} When the input lists existing domains, write one line for each with its name exactly as given and propose no other.

Then one line per team the input lists, {"team":"<its slug exactly as given>","home":"<the name of the domain it belongs to>","scope":"<the team's document>"}, and never a team it does not list. ${TEAMS} One domain may hold more teams than another.

${SCOPE_STANDARD}

The project's document holds at most 6000 characters and says what every agent on the project needs. A domain's or a team's holds at most 2500 characters and says only what its level adds. A domain's always holds both **Owns:** and **Leaves to others:**, and in a project with one domain its Leaves to others names what sits outside the project. A team's says what the team owns and what it has settled for good, from its workstream. End every line of the project's document that draws on a CLAUDE.md with one ⟦<that file's path>:<the line number>⟧, at the very end of the line and nowhere else, except a heading or a blank line, and the other documents carry no marks.`;

const Project = z.object({
  project: z.literal(true),
  icon: z.string().optional(),
  name: z.string().trim().max(60).optional(),
  scope: z.string().default(""),
  split: z.enum(Splits.NAMES).optional().catch(undefined),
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

const Why = z.string().trim().min(1).max(WHY_MOST);
const Way = z.object({ why: Why });
const Other = z.object({
  other: z.enum(Splits.NAMES),
  why: Why,
  domains: z.array(Domain.extend({ teams: z.array(Team).default([]) })).min(1),
});

export type ProjectLine = z.infer<typeof Project>;
export type DomainLine = z.infer<typeof Domain>;
export type TeamLine = z.infer<typeof Team>;
export type OtherLine = z.infer<typeof Other>;

export interface ProposeAsk {
  reads: FolderRead[];
  files: string[];
  domains: ProposedDomain[];
  teams: ProposedTeam[];
  isNew: boolean;
  signal: AbortSignal;
  onProject: (line: ProjectLine) => void;
  onDomain: (line: DomainLine) => void;
  onTeam: (line: TeamLine) => void;
  onWay: (way: ChartWay) => void;
  onOther: (line: OtherLine) => void;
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
  let split: SplitName | undefined;
  await Agent.opusLines({
    effort: ask.isNew ? "high" : "xhigh",
    prompt: promptOf(ask),
    signal: ask.signal,
    system: ask.isNew ? CHART_SYSTEM : DOCUMENTS_SYSTEM,
    timeoutMs: OPUS_MS,
    onLine: (line) => {
      const json = Json.of(line);
      const project = Project.safeParse(json);
      if (project.success) {
        split = project.data.split;
        return ask.onProject(project.data);
      }
      const domain = Domain.safeParse(json);
      if (domain.success) {
        domainLines += 1;
        return ask.onDomain(domain.data);
      }
      const team = Team.safeParse(json);
      if (team.success) return ask.onTeam(team.data);
      const other = Other.safeParse(json);
      if (other.success) return ask.onOther(other.data);
      const way = Way.safeParse(json);
      if (way.success) return split && ask.onWay({ split, why: way.data.why });
      const suggestion = Chief.Suggestion.safeParse(json);
      if (suggestion.success) ask.onSuggestion(suggestion.data);
    },
  });
  if (!domainLines) throw new Error("Opus proposed no domains");
};

export const DomainProposal = { run };
