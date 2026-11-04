import { execFileSync, spawn } from "node:child_process";
import { existsSync, openSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import z from "zod";

const Job = z.object({
  Label: z.string(),
  ProgramArguments: z.array(z.string()).min(1),
  WorkingDirectory: z.string(),
  StandardOutPath: z.string(),
  EnvironmentVariables: z.record(z.string(), z.string()),
});

const home = homedir();
const pidFile = join(home, ".launchd-pid");
const plist = join(home, "Library", "LaunchAgents", "local.sidecar.server.plist");
const [verb, first] = process.argv.slice(2);

const stop = (): void => {
  if (!existsSync(pidFile)) return;
  try {
    process.kill(Number(readFileSync(pidFile, "utf8")));
  } catch {
    console.error("the job had already ended");
  }
  rmSync(pidFile, { force: true });
};

// launchd passes only what the plist names plus its own minimal PATH, which is why a Node that only a terminal has never reaches the job.
const start = (): number => {
  const job = Job.parse(JSON.parse(execFileSync("plutil", ["-convert", "json", "-o", "-", plist], { encoding: "utf8" })));
  const log = openSync(job.StandardOutPath, "a");
  const [program = "", ...args] = job.ProgramArguments;
  const child = spawn(program, args, {
    cwd: job.WorkingDirectory,
    detached: true,
    stdio: ["ignore", log, log],
    env: {
      HOME: home,
      PATH: `${join(home, "fake")}:/usr/bin:/bin:/usr/sbin:/sbin`,
      XPC_SERVICE_NAME: job.Label,
      ...job.EnvironmentVariables,
    },
  });
  writeFileSync(pidFile, String(child.pid));
  child.unref();
  return 0;
};

const isAlive = (): boolean => {
  try {
    process.kill(Number(readFileSync(pidFile, "utf8")), 0);
    return true;
  } catch {
    return false;
  }
};

const isLoaded = (): number => (existsSync(pidFile) ? 0 : 113);

const VERBS: Record<string, () => number> = {
  print: () => ((first ?? "").split("/").length > 2 ? isLoaded() : 0),
  bootout: () => {
    stop();
    return 0;
  },
  bootstrap: start,
  kickstart: () => {
    if (isLoaded()) return isLoaded();
    if (first === "-k") stop();
    return first === "-k" || !isAlive() ? start() : 0;
  },
};

process.exit(VERBS[verb ?? ""]?.() ?? 0);
