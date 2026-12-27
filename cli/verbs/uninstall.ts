import { isCancel, select } from "@clack/prompts";
import { forEachAsync } from "es-toolkit";
import { Host } from "../../lib/claude.ts";
import { Disk } from "../../lib/disk.ts";
import { homePath } from "../../lib/file.ts";
import { Refusal } from "../../lib/refusal.ts";
import { Uninstall } from "../../lib/sidecar/uninstall.ts";
import {
  UninstallEnd,
  UninstallGone,
  UninstallPlan,
  UninstallUnsaved,
  UninstallYes,
} from "../../shared/types/uninstall.ts";
import { plural } from "../../shared/utils/text.ts";
import { Args } from "../args.ts";
import { ServerCall } from "../client.ts";

const USAGE = `usage: sidecar uninstall
Removes Sidecar from this Mac: its projects, every agent with its chats, the settings, the server in the background and the app, or everything but the app, which then opens like new. It lists what goes and asks for your Touch ID first. Your project folders and your own Claude Code conversations stay. Only you run it, in your own terminal.`;

type Choice = "all" | "data" | "nothing";

interface Counting {
  says: string;
  keys: string[];
  each: (key: string) => Promise<void>;
}

const AT_ONCE = 8;

const listed = (lines: string[]): string => lines.map((line) => `  • ${line}`).join("\n");

const show = (text: string): void => {
  process.stdout.cursorTo(0);
  process.stdout.write(text);
  process.stdout.clearLine(1);
};

const counted = async ({ says, keys, each }: Counting): Promise<void> => {
  let done = 0;
  const tell = (): void => show(`${says}, ${done} of ${keys.length}`);
  tell();
  const step = async (key: string): Promise<void> => {
    await each(key);
    done += 1;
    tell();
  };
  await forEachAsync(keys, step, { concurrency: AT_ONCE }).finally(() => show(""));
};

const findUnsaved = async (keys: string[]): Promise<string[]> => {
  const look = async (key?: string): Promise<string[]> =>
    (await ServerCall.ask({ path: "uninstall/unsaved", body: { key }, reply: UninstallUnsaved, isOnce: true })).unsaved;
  const found = await look();
  const each = async (key: string): Promise<void> => void found.push(...(await look(key)));
  await counted({ says: "Looking for work saved nowhere else", keys, each });
  return found;
};

const choose = async (hasApp: boolean): Promise<Choice> => {
  const choice = await select<Choice>({
    message: "What should go?",
    options: [
      { value: "all", label: "Everything" },
      ...(hasApp
        ? [{ value: "data" as const, label: "Everything but the app", hint: "Sidecar then opens like new" }]
        : []),
      { value: "nothing", label: "Nothing" },
    ],
  });
  return isCancel(choice) ? "nothing" : choice;
};

// On Ctrl+C no other agent goes, and the ones already going finish, so the count told is what is gone.
const removeAgents = async (keys: string[], pass: string): Promise<boolean> => {
  let gone = 0;
  let isStopped = false;
  const stop = (): void => void (isStopped = true);
  const each = async (key: string): Promise<void> => {
    if (isStopped) return;
    await ServerCall.ask({ path: "uninstall/agent", body: { key, pass }, reply: UninstallGone, isOnce: true });
    gone += 1;
  };
  process.once("SIGINT", stop);
  await counted({ says: "Removing the agents", keys, each }).finally(() => process.off("SIGINT", stop));
  if (isStopped) console.log(`Stopped with ${plural(gone, "agent")} gone. The rest of Sidecar stays.`);
  return !isStopped;
};

const run = async (argv: string[]): Promise<number> => {
  const { values } = Args.read(argv, { switches: ["help"] });
  if (values.help) return (console.log(USAGE), 0);
  if (!Host.session() && !process.stdin.isTTY)
    throw new Refusal("sidecar uninstall asks before it removes anything, so run it in a terminal", 2);
  const { agents, goes, hasApp, server, stays } = await ServerCall.ask({
    path: "uninstall/plan",
    reply: UninstallPlan,
  });
  await Uninstall.demandTerminal(server);
  console.log(`This goes, and can't be undone:\n${listed(goes)}\n\nThis stays:\n${listed(stays)}\n`);
  const unsaved = await findUnsaved(agents);
  if (unsaved.length) console.log(`This work is saved nowhere else, so it is lost too:\n${listed(unsaved)}\n`);

  const choice = await choose(hasApp);
  if (choice === "nothing") return (console.log("Nothing was removed."), 0);
  const isAppKept = choice === "data";
  console.log("Waiting for your Touch ID…");
  const { pass } = await ServerCall.ask({
    path: "uninstall/ask",
    body: { isAppKept },
    reply: UninstallYes,
    isOnce: true,
  });

  if (!(await removeAgents(agents, pass))) return 130;
  show("Removing the chats…");
  const last = { path: "uninstall/end", body: { pass }, reply: UninstallEnd, isOnce: true };
  const { worktrees } = await ServerCall.ask(last).finally(() => show(""));
  show("Removing the rest…");
  const left = await Uninstall.finish({ isAppKept, server }).finally(() => show(""));

  console.log(
    isAppKept
      ? "Sidecar is like new. Open the app to start again."
      : "Sidecar is gone from this Mac, and so is the app.",
  );
  if (worktrees.length)
    console.log(`\nGit kept these worktrees of your agents, which may hold unsaved work:\n${listed(worktrees)}`);
  if (left.length) console.log(`\nmacOS kept these, so move them to the Trash:\n${listed(left.map(homePath))}`);
  if (await Disk.isDiscarding())
    console.log("\nThe agents' scratch files are still being deleted, which goes on by itself for some minutes.");
  console.log(
    "\nA Claude Code you have open still looks for Sidecar. Type `/exit` in it, then run `claude --continue` to go on with the same chat.",
  );
  return left.length ? 1 : 0;
};

export const UninstallCommand = { run };
