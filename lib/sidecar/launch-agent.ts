import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import z from "zod";
import { Desktop } from "../desktop.ts";
import { Pace } from "../pace.ts";
import { readTextSafe } from "../file.ts";
import { Json } from "../json.ts";
import { Sidecar } from "./paths.ts";

export interface LaunchJob {
  program: string[];
  root: string;
  env: Record<string, string>;
  log: string;
}

export type Holder = "closed" | "stopped";

const LABEL = "local.sidecar.server";
const Plist = z.object({
  EnvironmentVariables: z.record(z.string(), z.string()),
  ProgramArguments: z.array(z.string()),
  StandardOutPath: z.string(),
  WorkingDirectory: z.string(),
});

const file = (): string => join(homedir(), "Library", "LaunchAgents", `${LABEL}.plist`);
const held = (): string => join(Sidecar.home(), "server.held");
const domain = (): string => `gui/${process.getuid?.()}`;
const service = (): string => `${domain()}/${LABEL}`;
const launchctl = (...args: string[]): number => spawnSync("launchctl", args, { stdio: "ignore" }).status ?? 1;

// launchd keeps the job running while the held file is absent, so a process it no longer answers can still stop and start it.
const plist = ({ program, root, env, log }: LaunchJob): string =>
  spawnSync("plutil", ["-convert", "xml1", "-o", "-", "-"], {
    encoding: "utf8",
    input: JSON.stringify({
      Label: LABEL,
      AssociatedBundleIdentifiers: Desktop.bundleId,
      ProgramArguments: program,
      WorkingDirectory: root,
      EnvironmentVariables: env,
      StandardOutPath: log,
      StandardErrorPath: log,
      KeepAlive: { PathState: { [held()]: false } },
    }),
  }).stdout;

const hold = (by: Holder): void => {
  mkdirSync(Sidecar.home(), { recursive: true });
  writeFileSync(held(), by);
};

const release = (): void => rmSync(held(), { force: true });

const isClosed = (): boolean => readTextSafe(held()) === "closed";

const isStopped = (): boolean => existsSync(held()) && !isClosed();

const reopen = (): void => {
  if (isClosed()) release();
};

const isInstalled = (): boolean => existsSync(file());

const installed = (): LaunchJob | undefined => {
  const { stdout } = spawnSync("plutil", ["-convert", "json", "-o", "-", file()], { encoding: "utf8" });
  const read = Json.parse(Plist, stdout);
  if (!read) return undefined;
  const { EnvironmentVariables: env, ProgramArguments: program, StandardOutPath: log, WorkingDirectory: root } = read;
  return { env, log, program, root };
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
  await Pace.until(() => !isLoaded(), { every: 100, within: 15_000 });
};

const install = async (job: LaunchJob): Promise<boolean> => {
  if (!isReachable()) return false;
  if (isCurrent(job)) return start();
  mkdirSync(dirname(file()), { recursive: true });
  writeFileSync(file(), plist(job));
  await unload();
  return launchctl("bootstrap", domain(), file()) === 0;
};

const uninstall = async (): Promise<void> => {
  if (!isInstalled()) return;
  await unload();
  rmSync(file(), { force: true });
};

export const LaunchAgent = {
  hold,
  install,
  installed,
  isClosed,
  isCurrent,
  isInstalled,
  isReachable,
  isStopped,
  label: LABEL,
  release,
  reopen,
  restart,
  start,
  uninstall,
};
