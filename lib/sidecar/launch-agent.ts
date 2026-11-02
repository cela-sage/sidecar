import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { readTextSafe } from "../files.ts";
import { Desktop } from "./desktop.ts";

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
      AssociatedBundleIdentifiers: [Desktop.bundleId],
    }),
  }).stdout;

const isInstalled = (): boolean => existsSync(file());

const isCurrent = (job: LaunchJob): boolean => readTextSafe(file()) === plist(job);

const start = (): boolean => launchctl("kickstart", service()) === 0 || launchctl("bootstrap", domain(), file()) === 0;

// A process whose login session ended gets no answer from launchd, so it can neither load nor reload the job.
const isReachable = (): boolean => launchctl("print", domain()) === 0;

const install = (job: LaunchJob): boolean => {
  if (!isReachable()) return false;
  if (!isCurrent(job)) {
    mkdirSync(dirname(file()), { recursive: true });
    writeFileSync(file(), plist(job));
    launchctl("bootout", service());
  }
  return start();
};

export const LaunchAgent = { file, install, isCurrent, isInstalled, isReachable, label: LABEL, start };
