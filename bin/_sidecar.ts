import { Commands } from "../lib/sidecar/commands.ts";
import * as Events from "../lib/sidecar/events.ts";
import { CheckCommand } from "./check.ts";
import { DesktopApp } from "./desktop-app.ts";
import { OpenCommand } from "./open.ts";
import { PublishCommand } from "./publish.ts";
import { RunCommand } from "./run.ts";
import { Server } from "./server.ts";
import { SetupCommand } from "./setup.ts";
import { TaskCommand } from "./task.ts";
import { TerminalCommand } from "./terminal.ts";

type Command =
  | "open"
  | "comments"
  | "task"
  | "check"
  | "run"
  | "terminal"
  | "publish"
  | "status"
  | "start"
  | "stop"
  | "restart"
  | "update"
  | "setup"
  | "uninstall"
  | "import"
  | "help";

const ADDRESS = Server.address;

const USAGE = `usage: sidecar [command]     /sidecar [command] in a Claude Code session runs the same

  open [key]  the default: start it when down, point it at the conversation, and bring an open
              sidecar to the front, else open it as the surface you chose in setup.
              The conversation is the key given, else the Claude Code session this runs in, and
              --artifact <slug|url> opens that page there, in Artifacts, an address as a new Web artifact
  comments <slug> [--reply <n> "text"] [--resolve <n> ["what changed"]] [--json]
              read the comment threads on an artifact, and answer or close one
  check <slug|path>
              run a page of the artifact folder in headless Chrome and print each script error, console
              error and failed request, exit 1 when there is one. It says that a page runs, not how it looks
  task new "<title>" | task <slug> [state|assign|escalate|hire|judge|decide|done|post|channel ...]
              a task's lane: a new unassigned task, where it stands, its state and project, an escalation
              or a hire that notifies you, a verdict or a decision, every one kept in its history, and
              its channel, read and posted to by its crew. sidecar task alone lists the verbs
  run <project> [add "<name>" "<command>" [--folder <dir>] | remove "<name>"]
              a project's run configurations: its repos' package.json scripts and Makefile targets,
              plus its own, which add and remove change and every open sidecar picks up
  terminal   follow the sidecar in this terminal: it opens on agent view, Attach on a conversation opens
              it here with claude attach, the next Attach detaches it with Ctrl+Z first, so it keeps running,
              and quitting agent view stops following
  setup [desktop|web]
              choose how the sidecar runs and set it up. desktop builds and installs the Electron
              app, so Web artifacts render as real pages signed in with Chrome's cookies; web runs
              it as a tab in Chrome through the proxy. Prompts when run without an argument
  publish <topic> <json>
              append an event to the log every open sidecar streams, for this conversation.
              Topics: ${Events.TOPICS.join(", ")}
  status      whether it is up and where
  start       build it, then start it in the background and wait until it answers
  stop        stop it, wherever it was started from, a terminal's pnpm dev included
  restart     build it beside the running one, then swap them, which is how a change to the sidecar goes live
  update      pull the latest sidecar on the current branch and rebuild your surface, leaving a running app open
  import      re-read Chrome's cookies into the desktop app (close the app first)
  uninstall   remove the desktop app and all its data, back to a clean slate

It serves ${ADDRESS} (SIDECAR_URL overrides it) and logs to ${Server.log}.`;

const COMMANDS = {
  open: () => OpenCommand.run(process.argv.slice(3)),
  comments: async () => Commands.comments(process.argv.slice(3)),
  check: () => CheckCommand.run(process.argv.slice(3)),
  task: () => TaskCommand.run(process.argv.slice(3), Server.loopback),
  run: async () => RunCommand.run(process.argv.slice(3)),
  terminal: () => TerminalCommand.run(Server.loopback),
  publish: async () => PublishCommand.run(process.argv.slice(3)),
  status: Server.status,
  start: Server.start,
  stop: Server.stop,
  restart: Server.restart,
  update: SetupCommand.update,
  setup: SetupCommand.setup,
  uninstall: DesktopApp.uninstall,
  import: async () => DesktopApp.importCookies(),
  help: async () => (console.log(USAGE), 0),
} satisfies Record<Command, () => Promise<number>>;

const asked = process.argv[2] ?? "open";
const run = Object.hasOwn(COMMANDS, asked) ? COMMANDS[asked as Command] : undefined;
if (!run) {
  console.error(`sidecar: no command '${asked}'\n\n${USAGE}`);
  process.exit(2);
}
process.exit(await run());
