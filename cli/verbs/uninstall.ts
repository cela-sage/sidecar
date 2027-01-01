import { styleText } from "node:util";
import { isCancel, select } from "@clack/prompts";
import { forEachAsync } from "es-toolkit";
import { Host } from "../../lib/claude.ts";
import { Disk } from "../../lib/disk.ts";
import { homePath } from "../../lib/file.ts";
import { Refusal } from "../../lib/refusal.ts";
import { isLiveRoot } from "../../lib/sidecar/paths.ts";
import { Uninstall } from "../../lib/sidecar/uninstall.ts";
import {
  type UninstallAgent,
  UninstallEnd,
  UninstallGone,
  UninstallPlan,
  UninstallSize,
  UninstallUnsaved,
  UninstallYes,
} from "../../shared/types/uninstall.ts";
import { Count } from "../../shared/utils/count.ts";
import { plural } from "../../shared/utils/text.ts";
import { Args } from "../args.ts";
import { ServerCall } from "../client.ts";
import { Live } from "../live.ts";

const USAGE = `usage: sidecar uninstall
Removes Sidecar from this Mac: its projects, every agent with its chats, the settings, the server in the background and the app, or everything but the app, which then opens like new. It lists what goes and asks for your Touch ID first. Your project folders and your own Claude Code conversations stay. Only you run it, in your own terminal.`;

type Choice = "all" | "data" | "nothing";

interface Agent extends UninstallAgent {
  since?: number;
  size?: string;
}

interface Round {
  agents: Agent[];
  each: (agent: Agent) => Promise<void>;
  hint?: (slow?: Agent) => string;
  says: () => string;
}

const AT_ONCE = 8;
const SLOW_MS = 3000;
const GIGABYTE = 1024 ** 3;

const heading = (text: string): string => styleText("bold", text);

const listed = (title: string, lines: string[]): void => {
  if (lines.length) console.log(`${heading(title)}\n${lines.map((line) => `  • ${line}`).join("\n")}\n`);
};

const sizeOf = async (key: string): Promise<string> => {
  const { bytes } = await ServerCall.ask({ path: "uninstall/size", body: { key }, reply: UninstallSize, isOnce: true });
  return bytes < GIGABYTE ? Count.loaded(bytes) : Count.gigabytes(bytes);
};

const slowest = (agents: Agent[]): Agent | undefined =>
  agents.find(({ since }) => !!since && Date.now() - since > SLOW_MS);

const waitingOn = ({ size, who }: Agent): string => (size ? `${who} has ${size} to look through` : `Still on ${who}`);

const goThrough = async ({ agents, each, hint, says }: Round): Promise<void> => {
  const below = (): string[] => {
    const slow = slowest(agents);
    return [...(slow ? [waitingOn(slow)] : []), ...(hint ? [hint(slow)] : [])];
  };
  const step = async (agent: Agent): Promise<void> => {
    agent.since = Date.now();
    await each(agent);
    agent.since = undefined;
  };
  await Live.during({ below, says }, () => forEachAsync(agents, step, { concurrency: AT_ONCE }));
};

const unsavedOf = async (key?: string, signal?: AbortSignal): Promise<string[]> => {
  const asked = { path: "uninstall/unsaved", body: { key }, reply: UninstallUnsaved, isOnce: true, signal };
  return (await ServerCall.ask(asked)).unsaved;
};

const findUnsaved = async (agents: Agent[]): Promise<string[]> => {
  const skips = new Map(agents.map((agent) => [agent, new AbortController()]));
  const found: string[] = [];
  let done = 0;
  const each = async (agent: Agent): Promise<void> => {
    const signal = skips.get(agent)?.signal;
    const measure = async (): Promise<void> => void (agent.size = await sizeOf(agent.key).catch(() => undefined));
    const measuring = setTimeout(measure, SLOW_MS);
    const lines = await unsavedOf(agent.key, signal).catch((error: unknown) => {
      if (!signal?.aborted) throw error;
      return [`${agent.who}: not checked, you skipped it`];
    });
    clearTimeout(measuring);
    found.push(...lines);
    done += 1;
  };
  const says = (): string => `Checking for unsaved work, ${done} of ${agents.length}`;
  const hint = (slow?: Agent): string => `Nothing is deleted yet. ${slow ? "S to skip, " : ""}Ctrl+C to stop`;
  const press = (key: string): void => {
    const slow = slowest(agents);
    if (key === "s" && slow) skips.get(slow)?.abort();
  };
  const [own] = await Live.withKeys(press, () => Promise.all([unsavedOf(), goThrough({ agents, each, hint, says })]));
  return [...own, ...found];
};

const choose = async (hasApp: boolean): Promise<Choice> => {
  const choice = await select<Choice>({
    message: heading("What should go?"),
    initialValue: hasApp ? "data" : "all",
    options: [
      { value: "all", label: "Everything" },
      ...(hasApp ? [{ value: "data" as const, label: "Everything but the app, for a fresh start" }] : []),
      { value: "nothing", label: "Nothing" },
    ],
    withGuide: false,
  });
  return isCancel(choice) ? "nothing" : choice;
};

// On Ctrl+C no other agent goes, and the ones already going finish, so the count told is what is gone.
const removeAgents = async (agents: Agent[], pass: string): Promise<boolean> => {
  let gone = 0;
  let isStopped = false;
  const stop = (): void => void (isStopped = true);
  const each = async ({ key }: Agent): Promise<void> => {
    if (isStopped) return;
    await ServerCall.ask({ path: "uninstall/agent", body: { key, pass }, reply: UninstallGone, isOnce: true });
    gone += 1;
  };
  const says = (): string => `${isStopped ? "Stopping" : "Removing agents"}, ${gone} of ${agents.length}`;
  process.once("SIGINT", stop);
  await goThrough({ agents, each, says }).finally(() => process.off("SIGINT", stop));
  if (isStopped) console.log(`Stopped with ${plural(gone, "agent")} gone. The rest of Sidecar stays.`);
  return !isStopped;
};

const removeChats = async (pass: string): Promise<string[]> => {
  const last = { path: "uninstall/end", body: { pass }, reply: UninstallEnd, isOnce: true };
  return (await Live.during({ says: () => "Removing the chats" }, () => ServerCall.ask(last))).worktrees;
};

const outcome = (isAppKept: boolean): string =>
  isAppKept ? "Open Sidecar to start fresh." : "Sidecar is gone from this Mac.";

const run = async (argv: string[]): Promise<number> => {
  const { values } = Args.read(argv, { switches: ["help"] });
  if (values.help) return (console.log(USAGE), 0);
  if (!Host.session() && !process.stdin.isTTY)
    throw new Refusal("sidecar uninstall asks before it removes anything, so run it in a terminal", 2);
  const { agents, goes, hasApp, home, server, stays } = await ServerCall.ask({
    path: "uninstall/plan",
    reply: UninstallPlan,
  });
  Uninstall.demandSame(home);
  await Uninstall.demandTerminal(server);
  console.log(`\n${heading(isLiveRoot() ? "Remove Sidecar from this Mac" : "Remove this test copy of Sidecar")}\n`);
  listed("Goes for good", goes);
  listed("Stays", stays);
  listed("Unsaved work that would be lost", await findUnsaved(agents));

  const choice = await choose(hasApp);
  if (choice === "nothing") return (console.log("\nNothing was removed."), 0);
  const isAppKept = choice === "data";
  console.log("\nConfirm with Touch ID…");
  const { pass } = await ServerCall.ask({
    path: "uninstall/ask",
    body: { isAppKept },
    reply: UninstallYes,
    isOnce: true,
  });

  if (agents.length && !(await removeAgents(agents, pass))) return 130;
  const worktrees = isLiveRoot() ? await removeChats(pass) : [];
  const left = await Live.during({ says: () => "Removing the rest" }, () => Uninstall.finish({ isAppKept, server }));

  console.log(`\n${heading(`Done. ${isLiveRoot() ? outcome(isAppKept) : "The test copy is gone."}`)}`);
  if (await Disk.isDiscarding())
    console.log("Your disk frees up over the next minutes, as old files are still being deleted.");
  console.log();
  listed("Git kept these worktrees, which may hold unsaved work", worktrees);
  if (!isLiveRoot()) listed("Left alone", stays);
  listed("macOS kept these, so move them to the Trash", left.map(homePath));
  if (isLiveRoot()) console.log("Is Claude Code still open somewhere? Type /exit there, then run claude --continue.");
  return left.length ? 1 : 0;
};

export const UninstallCommand = { run };
