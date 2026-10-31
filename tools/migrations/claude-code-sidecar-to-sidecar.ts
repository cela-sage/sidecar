import { spawnSync } from "node:child_process";
import { existsSync, renameSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { parseArgs } from "node:util";

const WAS = "Claude Code Sidecar";
const NOW = "Sidecar";

const { values } = parseArgs({
  options: {
    applications: { type: "string" },
    support: { type: "string" },
    dry: { type: "boolean", default: false },
  },
});

const applications = values.applications ?? join(homedir(), "Applications");
const support = values.support ?? join(homedir(), "Library", "Application Support");
const oldApp = join(applications, `${WAS}.app`);
const oldData = join(support, WAS);
const newData = join(support, NOW);
const executables = `${oldApp}/Contents/MacOS/`;

const running = (): boolean => spawnSync("pgrep", ["-f", executables]).status === 0;
const say = (verb: string, what: string): void => console.log(`${values.dry ? "would " : ""}${verb} ${what}`);

const quit = async (): Promise<void> => {
  spawnSync("osascript", ["-e", `tell application "${WAS}" to quit`]);
  for (const end = Date.now() + 8000; running() && Date.now() < end; ) await sleep(200);
  if (running()) spawnSync("pkill", ["-f", executables]);
};

if (running()) {
  say("quit", oldApp);
  if (!values.dry) await quit();
}

if (existsSync(oldData)) {
  if (existsSync(newData)) {
    console.error(`${newData} exists already, so ${oldData} stays where it is`);
    process.exitCode = 1;
  } else {
    say("move", `${oldData} -> ${newData}`);
    if (!values.dry) renameSync(oldData, newData);
  }
}

if (existsSync(oldApp)) {
  say("remove", oldApp);
  if (!values.dry) rmSync(oldApp, { force: true, recursive: true });
}
