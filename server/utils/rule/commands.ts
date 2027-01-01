import type { Seat } from "../../../shared/types/conversation/status.ts";
import { Acts, type ToolSeat } from "../../../shared/utils/tool/act.ts";

interface CommandRow {
  need: string;
  command: string;
  seats?: readonly ToolSeat[];
}

const TEAM = ["AL", "IC"] as const;
const LEADS = ["PL", "DL"] as const;

const ROWS: CommandRow[] = [
  {
    need: "Read what is going on, in every project or in yours",
    command: "brief [--since <yyyy-mm-dd>]",
    seats: ["EA", "PL", "OA"],
  },
  {
    need: "See a project's domains and teams, who leads each and what it owns",
    command: "domain list --project <key>",
    seats: ["EA", ...LEADS, ...TEAM],
  },
  {
    need: "Read a rule",
    command: "rule <project> [--domain <domain> | --team <team>]",
    seats: ["EA", "PL", "DL", "AL"],
  },
  {
    need: "Write one, from a file that holds all of it",
    command: "rule <project> [--domain <domain> | --team <team>] --from <file>",
    seats: ["PL", "DL", "AL"],
  },
  { need: "List the settings, or change one", command: "settings [<name> [<value>]]", seats: ["EA"] },
  {
    need: "Have agents finish their step, save and sleep, everyone at work where you name none",
    command: "agent wrap [<@name|key>...] [--resume] [--project <key>]",
    seats: ["EA", "PL"],
  },
  {
    need: "Open or rename a domain",
    command: 'domain new "<name>" --project <key> --scope <file>` / `sidecar domain rename <project>-<domain> "<name>"',
    seats: ["PL"],
  },
  {
    need: "Change a domain's emoji, its icon, its color or the plant its lead is",
    command: 'domain emoji|icon|draw|color|wear <project>-<domain> "<value>"',
    seats: ["PL"],
  },
  {
    need: "Raise a new team, another name for one or a move, which lands on the user's ✅",
    command:
      'team new "<name>" --domain <domain> --scope <file>` / `sidecar team rename <team> "<name>"` / `sidecar team move <team> --domain <domain>',
    seats: LEADS,
  },
  {
    need: "Set the model, the effort and the context a team's seat starts on",
    command: "team seats <team> --seat AL|IC [--model <model>] [--effort <effort>] [--line <500k>]",
    seats: LEADS,
  },
  {
    need: "Move an agent to another team or domain",
    command: "seat <key> --team <team>` / `sidecar seat <key> --domain <project>-<domain>",
    seats: LEADS,
  },
  {
    need: "Give an Individual Contributor a fresh context, on Touch ID",
    command: 'agent respawn <@name|key> --reason "<why>" [--model <model>] [--effort <effort>]',
    seats: ["DL"],
  },
  {
    need: "Change an agent's model or effort, on Touch ID",
    command: "agent tier <@name|key> [--model <model>] [--effort <effort>]",
    seats: ["PL"],
  },
  {
    need: "Fit an Individual Contributor's effort to its task",
    command: "agent tier <@name|key> --effort low|medium|high",
    seats: ["DL", "AL"],
  },
  {
    need: "Take an agent offline, stop, resume or restart it, on Touch ID and with no last turn",
    command: 'agent offline|stop|resume|restart <@name|key> --reason "<why>"',
    seats: ["PL", "DL", "AL"],
  },
  {
    need: "Delete the files that sleeping agents left, on Touch ID",
    command: "agent clean <@name|key>...",
    seats: ["PL"],
  },
  {
    need: "Ask to remove domains, teams or agents for good, on Touch ID",
    command: 'domain|team|agent dismiss <which>... --reason "<why>"',
    seats: ["PL"],
  },
  {
    need: "Ask to remove teams or agents for good, on Touch ID",
    command: 'team|agent dismiss <which>... --reason "<why>"',
    seats: ["DL"],
  },
  {
    need: "Ask to remove Individual Contributors for good, on Touch ID",
    command: 'agent dismiss <@name|key>... --reason "<why>"',
    seats: ["AL"],
  },
  {
    need: "List a project's run configurations, or add one",
    command: 'run <project> [add "<name>" "<command>" [--folder <folder>]]',
    seats: [...LEADS, ...TEAM],
  },
  {
    need: "Name this conversation after what you work on",
    command: 'title "<five plain words at most>"',
    seats: [...LEADS, ...TEAM, "EA", "QA"],
  },
  { need: "See your own role, project, domain and team", command: "seat" },
  { need: "Run a long command and be told once it ends", command: 'wait --run "<command>"' },
  { need: "Run a check that starts conversations of its own", command: "probe -- <command>" },
  { need: "See that a page you made runs", command: "check <path>" },
  {
    need: "Ask the user to add a preference to their profile",
    command: 'profile propose "<Always, Never or Prefer …>" --source "<where they said it>"',
    seats: ["EA", ...LEADS, ...TEAM, "QA"],
  },
  { need: "List your calls that auto mode stopped, or take one back", command: "blocked [drop <n>]" },
];

const lineOf = ({ command, need }: CommandRow): string => `| ${need} | \`sidecar ${command.replaceAll("|", "\\|")}\` |`;

/** What none of an agent's tools does, with only the commands that its role may run. */
const pageFor = (seat: Pick<Seat, "agent" | "role">): string => {
  const own = ROWS.filter(({ seats }) => !seats || seats.includes(Acts.seatOf(seat)));
  return [
    "# Your commands",
    "These you run in Bash, and all else you do in Sidecar goes through your tools. Where Touch ID is named, the user is asked on their Mac with your reason, a no refuses the same ask for 5 minutes, and one they miss waits in a notification. `sidecar agent`, `domain`, `team`, `rule` and `run` with nothing after them say how they work.",
    ["| Need | Command |", "| --- | --- |", ...own.map(lineOf)].join("\n"),
  ].join("\n\n");
};

export const CommandRules = { pageFor };
