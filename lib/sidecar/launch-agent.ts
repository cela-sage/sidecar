import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { readTextSafe } from "../files.ts";

export interface LaunchJob {
  program: string[];
  root: string;
  env: Record<string, string>;
  log: string;
  held: string;
}

const LABEL = "local.sidecar.server";

const file = (): string => join(homedir(), "Library", "LaunchAgents", `${LABEL}.plist`);
const domain = (): string => `gui/${process.getuid?.()}`;
const service = (): string => `${domain()}/${LABEL}`;
const launchctl = (...args: string[]): number => spawnSync("launchctl", args, { stdio: "ignore" }).status ?? 1;

// launchd keeps the job running while the held file is absent, so a process launchd no longer answers can still stop and start it.
const plist = ({ program, root, env, log, held }: LaunchJob): string =>
  spawnSync("plutil", ["-convert", "xml1", "-o", "-", "-"], {
    encoding: "utf8",
    input: JSON.stringify({
      Label: LABEL,
      ProgramArguments: program,
      WorkingDirectory: root,
      EnvironmentVariables: env,
      StandardOutPath: log,
      StandardErrorPath: log,
      KeepAlive: { PathState: { [held]: false } },
    }),
  }).stdout;

const isInstalled = (): boolean => existsSync(file());

const root = (): string | undefined => {
  const { stdout, status } = spawnSync("plutil", ["-extract", "WorkingDirectory", "raw", "-o", "-", file()], {
    encoding: "utf8",
  });
  return status === 0 ? stdout.trim() : undefined;
};

const isCurrent = (job: LaunchJob): boolean => readTextSafe(file()) === plist(job);

const start = (): boolean => launchctl("kickstart", service()) === 0 || launchctl("bootstrap", domain(), file()) === 0;

const restart = (): boolean => launchctl("kickstart", "-k", service()) === 0;

// A process whose login session ended gets no answer from launchd, so it can neither load nor reload the job.
const isReachable = (): boolean => launchctl("print", domain()) === 0;

const isLoaded = (): boolean => launchctl("print", service()) === 0;

// bootout returns while launchd still tears the old service down, and a start in that window revives it only for the teardown to kill it.
const unload = async (): Promise<void> => {
  launchctl("bootout", service());
  for (const end = Date.now() + 15_000; isLoaded() && Date.now() < end; ) await sleep(100);
};

const install = async (job: LaunchJob): Promise<boolean> => {
  if (!isReachable()) return false;
  if (isCurrent(job)) return start();
  mkdirSync(dirname(file()), { recursive: true });
  writeFileSync(file(), plist(job));
  await unload();
  return launchctl("bootstrap", domain(), file()) === 0;
};

const remove = async (): Promise<void> => {
  if (isReachable()) await unload();
  rmSync(file(), { force: true });
};

export const LaunchAgent = {
  file,
  install,
  isCurrent,
  isInstalled,
  isReachable,
  label: LABEL,
  remove,
  restart,
  root,
  start,
};
