import { Refusal } from "../lib/refusal.ts";
import { ServerCall } from "./client.ts";

const USAGE = `usage: sidecar <command>

  comments <slug> [--reply <n> "text"] [--resolve <n> ["what changed"]] [--json]
              read the comment threads on an artifact, and answer or close one
  check <slug|path>
              run a page of the artifact folder in headless Chrome and print each script error, console
              error and failed request, exit 1 when there is one. It says that a page runs, not how it looks
  task new "<title>" | task <slug> [state|assign|escalate|hire|judge|decide|done|post|channel ...]
              a task's lane: a new unassigned task, where it stands, its state and project, an escalation
              or a hire that notifies you, a verdict or a decision, every one kept in its history, and
              its channel, read and posted to by its crew. sidecar task alone lists the verbs
  domain new "<name>" --project <key> --scope <file|-> [--note "<line>"] | domain rename <project-domain> "<name>"
  domain emoji <project-domain> "<emoji>" | domain icon <project-domain> <ink-icon>
  domain draw <project-domain> "<what the icon shows>" | domain list --project <key>
              open, rename or give an emoji, an Ink icon or one drawn for it to a domain of a project, whose channel is
              #<project>-<domain>, which is yours alone, or list its domains and teams
  team new "<name>" --domain <d> --scope <file|-> | team rename <slug> "<name>" | team move <slug> --domain <d>
              change a team: a Domain Lead's verbs, each a yes or no raised in the domain's channel that lands on your ✅,
              and a new team's scope, what it owns and what it leaves to others, shown in it and written as its rule
  team dismiss <slug>... | domain dismiss <project-domain>... | agent dismiss <@name|key>...,
  each --reason "<why>" [--project <key>]
              ask you to remove teams with their Accountable Leads and Individual Contributors, domains with their teams
              and leads, or agents, and archive the teams and domains: a Project Lead, a Domain Lead or an Accountable
              Lead within its reach opens one Touch ID and waits for it, one you miss stays as a notification, and from
              your own terminal it lands at once
  agent offline|stop|resume|restart <@name|key> [--reason "<why>"] [--project <key>]
  agent respawn <@name|key> --reason "<why>" [--model <m>] [--effort <e>] [--project <key>]
  agent tier <@name|key> [--model <m>] [--effort <e>] [--reason "<why>"] [--project <key>]
              a seated agent asks to press that button of the page on a conversation, and it runs on your Touch ID,
              which names the agent, the act, the conversation and its reason; a no holds that act on it for 5 minutes;
              respawn is a Domain Lead's on an Individual Contributor of its own domain that is not working on a turn,
              on --model and --effort when given, and from your own terminal it runs at once; tier is a Project Lead's,
              and changes the model, the effort or both of an online conversation in place, with its context kept
  agent clean <@name|key>... [--reason "<why>"] [--project <key>]
              a Project Lead asks to delete what sleeping agents left in their scratch folders and worktrees, on one
              Touch ID, and at once from your own terminal; the agents, their chats and unsaved work stay
  agent wrap [<@name|key>...] [--resume] [--project <key>]
              ask agents at work, or everyone, to finish the step they are on and save it, then put them to sleep;
              --resume wakes them when the plan's limit starts again; Chief of Staff's, and a Project Lead's in its own
              project, when you want it
  relay [<key|name> "<text>" | --project <key> "<text>" | --domain <project-domain> "<text>" | --new "<text>" --team s|--domain <project-domain>|--ticket s [--agent a] [--cwd d]]
              list the live agents, message one, land an ask on a project's lead or a domain's Domain Lead,
              or start one in the background seated in a team, on a domain or on a ticket, and never outside both
  helper [start "<title>" "<brief>" | done ["<result>"] | home <post>]
              a Project Lead's little ones: list them, or give one long job to a new one, which works on it in a
              thread of its Project Lead's room; a little one says done, and goes home once you have seen the result
  wait [<event> <what> [--about "<what to do then>"] | --run "<command>" | stop <id>]
              have Sidecar wait for a PR, a ticket, an agent or a date, or run a long command, and tell this
              conversation when it is over, which wakes it if it sleeps; alone it lists what waits
  seat [<key>] [--team s|--domain <project-domain>|--ticket s] [--agent a]
              print where an agent sits, or move it, with the same refusals as relay --new
  probe -- <command> [args...]
              run a check in a throwaway folder outside every project, then remove every conversation
              it started there and the folder, whatever the exit
  brief [--since <yyyy-mm-dd>] [--json]
              one card per project: its purpose, lead, accountables, workstreams, what waits on you, your
              decisions and a digest of each channel since its Project Lead last read it
  title "<name>"
              name this conversation; where it sits is its seat, never its name
  settings [<name> [<value>]]
              the user's settings, and what each takes; Chief of Staff changes one when they ask
  run <project> [add "<name>" "<command>" [--folder <dir>] [--in <slug>] | remove "<name>"]
              a project's run configurations: its repos' package.json scripts and Makefile targets,
              plus its own, which add and remove change and every open Sidecar picks up; an agent's
              add asks you yes or no in its channel and lands on your ✅
  rule <project> [--domain d | --team t] [--from <file|-> | --from-folders]
              read or write a project's, domain's or team's rule in Sidecar's store, which agents load
              on their path, or write a project's that has none from its folders' CLAUDE.md files
  remember ["<line>" --as fact|lesson|commitment --source "<where>"] | forget <n> --reason "<why>"
              an agent's own memory, which loads into every session of it: print it numbered, add a dated,
              sourced line, refused past 6,000 characters, or take a line out, which its history keeps with the reason
  profile [propose "<line>" --source "<where>" [--in <slug>]]
              the user's profile, which loads into every agent: print it numbered, or ask the user yes or no
              to add an Always, Never or Prefer line, which lands on their ✅ and is refused past 4,000 characters
  soul [<key>] --from <file|->
              write this conversation's personality, or the one at <key>, at most 2,000 characters, which
              keeps the old text in the person's history and tells the user both
  project new
              open New project in the user's window, which Chief of Staff does when they ask
  project onboard <key> [--told "<the user's words>"]
              onboard a project again: everything it has is kept, Opus offers domains where it has none and a
              home for each team with none, and writes a scope for every level with none. An agent needs --told
  project rename|tag|icon|draw|image|color|lead|voice|folder|remove <key> ...
              change a project or its lead, or ask to remove it; a Project Lead changes only its own
  blocked [drop [<n>...]]
              an agent's calls that auto mode stopped and that the user has yet to answer: list them, or take one
              back that it no longer needs, which clears its notification
  search "<words>" [in:#channel] [from:@name] [--json] | search --rebuild
              find agents, channels, decisions and threads by their words and what they mean, and rebuild the
              index
  uninstall
              remove Sidecar from this Mac, or everything but the app: it lists what goes and what stays, then
              asks for the user's Touch ID; only the user runs it, in their own terminal
  hook <event>
              answer a hook of Claude Code, which runs this from the plugin's hooks/hooks.json

It asks Sidecar at ${ServerCall.address}, which SIDECAR_URL overrides.`;

const args = process.argv.slice(3);

const COMMANDS = {
  comments: async () => (await import("./verbs/comments.ts")).CommentsCommand.run(args),
  check: async () => (await import("./verbs/check.ts")).CheckCommand.run(args),
  task: async () => (await import("./verbs/task/index.ts")).TaskCommand.run(args),
  domain: async () => (await import("./verbs/domain.ts")).DomainCommand.run(args),
  team: async () => (await import("./verbs/team.ts")).TeamCommand.run(args),
  agent: async () => (await import("./verbs/agent.ts")).AgentCommand.run(args),
  probe: async () => (await import("./verbs/probe.ts")).ProbeCommand.run(args),
  relay: async () => (await import("./verbs/relay.ts")).RelayCommand.run(args),
  helper: async () => (await import("./verbs/conversation/helper.ts")).HelperCommand.run(args),
  brief: async () => (await import("./verbs/brief.ts")).BriefCommand.run(args),
  seat: async () => (await import("./verbs/conversation/seat.ts")).SeatCommand.run(args),
  title: async () => (await import("./verbs/conversation/title.ts")).TitleCommand.run(args),
  hook: async () => (await import("./verbs/conversation/hook.ts")).HookCommand.run(args),
  settings: async () => (await import("./verbs/settings.ts")).SettingsCommand.run(args),
  run: async () => (await import("./verbs/run.ts")).RunCommand.run(args),
  rule: async () => (await import("./verbs/rule.ts")).RuleCommand.run(args),
  remember: async () => (await import("./verbs/conversation/memory.ts")).MemoryCommand.remember(args),
  forget: async () => (await import("./verbs/conversation/memory.ts")).MemoryCommand.forget(args),
  blocked: async () => (await import("./verbs/conversation/blocked.ts")).BlockedCommand.run(args),
  wait: async () => (await import("./verbs/conversation/wait.ts")).WaitCommand.run(args),
  soul: async () => (await import("./verbs/conversation/soul.ts")).SoulCommand.run(args),
  profile: async () => (await import("./verbs/conversation/profile.ts")).ProfileCommand.run(args),
  project: async () => (await import("./verbs/project.ts")).ProjectCommand.run(args),
  search: async () => (await import("./verbs/search.ts")).SearchCommand.run(args),
  uninstall: async () => (await import("./verbs/uninstall.ts")).UninstallCommand.run(args),
  help: async () => (console.log(USAGE), 0),
} satisfies Record<string, () => Promise<number>>;

const isCommand = (word: string): word is keyof typeof COMMANDS => Object.hasOwn(COMMANDS, word);

const asked = process.argv[2] ?? "help";
if (!isCommand(asked)) {
  console.error(`sidecar: no command '${asked}'\n\n${USAGE}`);
  process.exit(2);
}
const isBadFlag = (error: unknown): error is Error =>
  error instanceof Error && "code" in error && String(error.code).startsWith("ERR_PARSE_ARGS");

process.exit(
  await COMMANDS[asked]().catch((error: unknown) => {
    if (error instanceof Refusal) return (console.error(error.message), error.code);
    if (!isBadFlag(error)) throw error;
    console.error(`sidecar ${asked}: ${error.message.split(". ")[0]}\n\n${USAGE}`);
    return 2;
  }),
);
