import { join } from "node:path";
import { isCancel, select } from "@clack/prompts";
import { Desktop } from "../../lib/desktop.ts";
import { homePath } from "../../lib/file.ts";
import { Processes } from "../../lib/processes.ts";
import { Sidecar } from "../../lib/sidecar/paths.ts";
import { errorText } from "../../lib/text.ts";
import { andList, does, plural } from "../../shared/utils/text.ts";
import { When } from "../../shared/utils/when.ts";
import { Server } from "../server.ts";
import { type Backup, Backups } from "./store.ts";

const QUIT = "Quit Sidecar with ⌘Q, choose Stop all and quit, and run this again";

const pick = async (all: Backup[]): Promise<Backup | undefined> => {
  const name = await select({
    message: "Which backup comes back? What is in Sidecar now is backed up first.",
    options: all.map(({ agents, at, isBeforeRestore, name, projects }) => ({
      hint: `${plural(agents, "agent")}${isBeforeRestore ? ", made by a restore" : ""}`,
      label: `${When.stamp(at)}, ${andList(projects) || "no project"}`,
      value: name,
    })),
  });
  return isCancel(name) ? undefined : all.find((one) => one.name === name);
};

const chosenOf = async (asked?: string): Promise<Backup | undefined> => {
  const all = Backups.all();
  if (!all.length) throw new Error(`there is no backup in ${homePath(Sidecar.backups())}, and pnpm backup makes one`);
  const names = all.map(({ name }) => name);
  if (!asked && process.stdin.isTTY) return pick(all);
  const found = all.find(({ name }) => name === asked);
  if (!found) throw new Error(`${asked ? `no backup is named ${asked}` : "say which one"}: ${andList(names)}`);
  return found;
};

// The window keeps what it read from the old database, and an agent goes on writing to files that are being replaced.
const demandQuiet = async (chosen: Backup): Promise<void> => {
  const window = join(Desktop.app(), "Contents", "MacOS");
  if ((await Processes.list()).some(({ command }) => command.startsWith(window)))
    throw new Error(`Sidecar is open. ${QUIT}.`);
  const awake = Backups.awakeUnder(chosen);
  if (awake) throw new Error(`${plural(awake, "agent")} ${does(awake, "is")} awake. ${QUIT}.`);
};

// Asked again once the server is down, since until then it can wake an agent by itself.
const run = async (): Promise<void> => {
  const chosen = await chosenOf(process.argv[2]);
  if (!chosen) return;
  await demandQuiet(chosen);
  let before: Backup | undefined;
  const stopped = await Server.whileDown(async () => {
    await demandQuiet(chosen);
    before = await Backups.putBack(chosen);
  });
  if (stopped) throw new Error("nothing was restored");
  console.info(`Sidecar is back as it was at ${When.stamp(chosen.at)}, with ${plural(chosen.agents, "agent")} asleep`);
  if (before) console.info(`To go back to what was there before: pnpm restore ${before.name}`);
};

await run().catch((error: unknown) => {
  console.error(errorText(error));
  process.exitCode = 1;
});
