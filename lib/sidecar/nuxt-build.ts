import z from "zod";
import { spawn } from "node:child_process";
import { mkdirSync, openSync } from "node:fs";
import { dirname, join } from "node:path";
import { readTextSafe } from "../files.ts";
import { Json } from "../json.ts";
import { until } from "../polling.ts";
import { isObject } from "../text.ts";
import { Runtime } from "./runtime.ts";

export interface NuxtBuildOptions {
  root: string;
  output: string;
  log: string;
}

const PATIENCE_MS = 300_000;
const NuxtLock = z.object({ pid: z.number(), command: z.string() });

const isAlive = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return isObject(error) && error.code === "EPERM";
  }
};

// Nuxt holds one lock per .nuxt and treats a dead holder's as free. A dev server holds it for good, so only a build is waited for.
const otherBuild = (root: string): number | undefined => {
  const lock = Json.parse(NuxtLock, readTextSafe(join(root, ".nuxt", "nuxt.lock")));
  return lock?.command === "build" && isAlive(lock.pid) ? lock.pid : undefined;
};

// Never blocking, because the caller's lock has to keep showing it is alive.
const compile = ({ root, output, log }: NuxtBuildOptions): Promise<boolean> =>
  new Promise((done) => {
    mkdirSync(dirname(log), { recursive: true });
    const fd = openSync(log, "w");
    console.info("building the sidecar");
    spawn(process.execPath, [join(root, "node_modules", "nuxt", "bin", "nuxt.mjs"), "build"], {
      cwd: root,
      env: Runtime.asNode({ ...process.env, SIDECAR_BUILD_DIR: output }),
      stdio: ["ignore", fd, fd],
    })
      .on("error", () => done(false))
      .on("close", (code) => done(code === 0));
  });

const isLostRace = (log: string): boolean => !!readTextSafe(log)?.includes("Another Nuxt build is already running");

// Waits for another build in the checkout as a restart waits for another restart, and a build that lost the lock between the wait and its start waits again.
const run = async (options: NuxtBuildOptions): Promise<string | undefined> => {
  const deadline = Date.now() + PATIENCE_MS;
  for (;;) {
    const pid = otherBuild(options.root);
    if (pid) {
      console.info(`waiting for another Nuxt build in this checkout, pid ${pid}`);
      const started = Date.now();
      if (!(await until(() => !otherBuild(options.root), { every: 1000, within: deadline - started })))
        return `another Nuxt build, pid ${otherBuild(options.root) ?? pid}, still runs after 5 minutes, so this one gave up`;
      console.info(`waited ${Math.round((Date.now() - started) / 1000)} s for the Nuxt build pid ${pid}`);
    }
    if (await compile(options)) return undefined;
    if (!isLostRace(options.log) || Date.now() > deadline) return `the build failed; the log is ${options.log}`;
  }
};

export const NuxtBuild = { run };
