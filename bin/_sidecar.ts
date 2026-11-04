import * as Events from "../lib/sidecar/events.ts";
import { Server } from "./server.ts";

type Command =
  | "open"
  | "comments"
  | "task"
  | "relay"
  | "stamp"
  | "title"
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
  | "install"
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
  relay [<key|name> "<text>" | --new "<text>" [--name t] [--cwd d] [--agent a]]
              list the live conversations, message one, or start one in the background
  stamp <slug> [--title t] [--project p] [--state s] [--lead key]
              write the stamp a workstream's lane reads, at the top of its .md
  title --project <project> [--role EA|DL|SL|IC] [--task <slug>] "<subject>"
              name this conversation in the shape the tree reads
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
  uninstall   remove what the install put down, and ask before deleting the folder that holds your projects and documents

It serves ${ADDRESS} (SIDECAR_URL overrides it) and logs to ${Server.log}.`;

const COMMANDS = {
  open: async () => (await import("./open.ts")).OpenCommand.run(process.argv.slice(3)),
  comments: async () => (await import("../lib/sidecar/commands.ts")).Commands.comments(process.argv.slice(3)),
  check: async () => (await import("./check.ts")).CheckCommand.run(process.argv.slice(3)),
  task: async () => (await import("./task.ts")).TaskCommand.run(process.argv.slice(3), Server.loopback),
  relay: async () => (await import("./relay.ts")).RelayCommand.run(process.argv.slice(3)),
  stamp: async () => (await import("./stamp.ts")).StampCommand.run(process.argv.slice(3)),
  title: async () => (await import("./title.ts")).TitleCommand.run(process.argv.slice(3), Server.loopback),
  run: async () => (await import("./run.ts")).RunCommand.run(process.argv.slice(3)),
  terminal: async () => (await import("./terminal.ts")).TerminalCommand.run(Server.loopback),
  publish: async () => (await import("./publish.ts")).PublishCommand.run(process.argv.slice(3)),
  status: Server.status,
  start: Server.start,
  stop: Server.stop,
  restart: Server.restart,
  update: async () => (await import("./setup.ts")).SetupCommand.update(),
  setup: async () => (await import("./setup.ts")).SetupCommand.setup(),
  install: async () => (await import("./install.ts")).InstallCommand.run(),
  uninstall: async () => (await import("./uninstall.ts")).UninstallCommand.run(),
  import: async () => (await import("./desktop-app.ts")).DesktopApp.importCookies(),
  help: async () => (console.log(USAGE), 0),
} satisfies Record<Command, () => Promise<number>>;

// These act on the server everyone shares, so an argument they do not know stops here and never reaches the real thing.
const SERVER_VERBS: Record<string, string[] | undefined> = {
  start: [],
  stop: [],
  restart: [],
  update: [],
  uninstall: [],
  setup: ["desktop", "web"],
};

const asked = process.argv[2] ?? "open";
const run = Object.hasOwn(COMMANDS, asked) ? COMMANDS[asked as Command] : undefined;
if (!run) {
  console.error(`sidecar: no command '${asked}'\n\n${USAGE}`);
  process.exit(2);
}
const known = Object.hasOwn(SERVER_VERBS, asked) ? SERVER_VERBS[asked] : undefined;
const stray = known && process.argv.slice(3).find((one) => !known.includes(one));
if (stray === "--help") {
  console.log(USAGE);
  process.exit(0);
}
if (stray) {
  console.error(`sidecar: ${asked} takes no '${stray}'\n\n${USAGE}`);
  process.exit(2);
}
process.exit(await run());
