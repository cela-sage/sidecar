import z from "zod";
import { spawn } from "node:child_process";
import { mkdirSync, openSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { readTextSafe } from "../files.ts";
import { Json } from "../json.ts";
import { until } from "../polling.ts";
import { isObject } from "../text.ts";
import { Lock } from "./lock.ts";
import { Runtime } from "./runtime.ts";

export interface NuxtBuildOptions {
  root: string;
  output: string;
  who: string;
  nuxtDir?: string;
  log?: string;
}

const PATIENCE_MS = 300_000;
const NuxtLock = z.object({ pid: z.number(), command: z.string() });
const Holder = z.object({ pid: z.number(), who: z.string() });

const lockOf = (root: string): string => join(root, "node_modules", ".cache", "sidecar-build");
const holderFileOf = (root: string): string => `${lockOf(root)}.holder`;

const isAlive = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return isObject(error) && error.code === "EPERM";
  }
};

const holderOf = (root: string): string => {
  const holder = Json.parse(Holder, readTextSafe(holderFileOf(root)));
  return holder && isAlive(holder.pid)
    ? `${holder.who} in this checkout, pid ${holder.pid}`
    : "another build of this checkout";
};

// Nuxt holds one lock per folder and treats a dead holder's as free. A dev server holds it for good, so only a build is waited for.
const otherBuild = ({ root, nuxtDir = ".nuxt" }: NuxtBuildOptions): number | undefined =>
  [...new Set([".nuxt", nuxtDir])]
    .map((dir) => Json.parse(NuxtLock, readTextSafe(join(root, dir, "nuxt.lock"))))
    .find((lock) => lock?.command === "build" && isAlive(lock.pid))?.pid;

// Never blocking, because the lock's holder has to keep showing it is alive.
const compile = ({ root, output, nuxtDir, log }: NuxtBuildOptions): Promise<boolean> =>
  new Promise((done) => {
    if (log) mkdirSync(dirname(log), { recursive: true });
    const out = log ? openSync(log, "w") : "inherit";
    console.info("building the sidecar");
    spawn(process.execPath, [join(root, "node_modules", "nuxt", "bin", "nuxt.mjs"), "build"], {
      cwd: root,
      env: Runtime.asNode({
        ...process.env,
        SIDECAR_BUILD_DIR: output,
        ...(nuxtDir ? { SIDECAR_NUXT_DIR: nuxtDir } : {}),
      }),
      stdio: ["ignore", out, out],
    })
      .on("error", () => done(false))
      .on("close", (code) => done(code === 0));
  });

const isLostRace = (log?: string): boolean =>
  !!log && !!readTextSafe(log)?.includes("Another Nuxt build is already running");

// A build that takes no part in the checkout's lock, a bare nuxt build, is waited for by its Nuxt lock, and one that took that lock between the wait and this build's start is waited for again.
const afterBareBuilds = async (options: NuxtBuildOptions, deadline: number): Promise<string | undefined> => {
  for (;;) {
    const pid = otherBuild(options);
    if (pid) {
      console.info(`waiting for another Nuxt build in this checkout, pid ${pid}`);
      const started = Date.now();
      if (!(await until(() => !otherBuild(options), { every: 1000, within: deadline - started })))
        return `another Nuxt build, pid ${otherBuild(options) ?? pid}, still runs after 5 minutes, so this one gave up`;
      console.info(`waited ${Math.round((Date.now() - started) / 1000)} s for the Nuxt build pid ${pid}`);
    }
    if (await compile(options)) return undefined;
    if (!isLostRace(options.log) || Date.now() > deadline)
      return `the build failed${options.log ? `; the log is ${options.log}` : ""}`;
  }
};

// Every build reads .nuxt through the root tsconfig, and a build in .nuxt clears it first, so one build of a checkout runs at a time.
const run = async (options: NuxtBuildOptions): Promise<string | undefined> => {
  const deadline = Date.now() + PATIENCE_MS;
  return Lock.around({
    file: lockOf(options.root),
    patienceSeconds: PATIENCE_MS / 1000,
    waiting: () => console.info(`waiting for ${holderOf(options.root)}`),
    waited: (seconds) => console.info(`waited ${seconds} s for the other build`),
    run: () => {
      writeFileSync(holderFileOf(options.root), JSON.stringify({ pid: process.pid, who: options.who }));
      return afterBareBuilds(options, deadline);
    },
  }).catch((error: unknown) => {
    if (!Lock.isHeld(error)) throw error;
    return `${holderOf(options.root)} still builds after 5 minutes, so this one gave up`;
  });
};

export const NuxtBuild = { run };
