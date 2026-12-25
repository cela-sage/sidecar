import { uniq } from "es-toolkit";
import z from "zod";
import { spawn } from "node:child_process";
import { mkdirSync, openSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { readTextSafe } from "../file.ts";
import { Json } from "../json.ts";
import { until } from "../polling.ts";
import { BuildQueue } from "./build-queue.ts";
import { Lock } from "../server/lock.ts";
import { filled } from "../../shared/utils/filled.ts";

export interface NuxtBuildOptions {
  root: string;
  output: string;
  who: string;
  nuxtDir?: string;
  log?: string;
  env?: Record<string, string>;
}

const PATIENCE_MS = 300_000;
const NuxtLock = z.object({ pid: z.number(), command: z.string() });
const Holder = z.object({ pid: z.number(), who: z.string() });

const lockOf = (root: string): string => join(root, "node_modules", ".cache", "sidecar-build");
const holderFileOf = (root: string): string => `${lockOf(root)}.holder`;

const holderOf = (root: string): string => {
  const holder = Json.parse(Holder, readTextSafe(holderFileOf(root)));
  return holder && Lock.isAlive(holder.pid)
    ? `${holder.who} in this checkout, pid ${holder.pid}`
    : "another build of this checkout";
};

// Nuxt holds one lock per folder and treats a dead holder's as free. A dev server holds it for good, so only a build is waited for.
const otherBuild = ({ root, nuxtDir = ".nuxt" }: Pick<NuxtBuildOptions, "root" | "nuxtDir">): number | undefined =>
  uniq([".nuxt", nuxtDir])
    .map((dir) => Json.parse(NuxtLock, readTextSafe(join(root, dir, "nuxt.lock"))))
    .find((lock) => lock?.command === "build" && Lock.isAlive(lock.pid))?.pid;

// Never blocking, because the lock's holder has to keep showing it is alive.
const compile = ({ root, output, nuxtDir, log, env }: Omit<NuxtBuildOptions, "who">): Promise<boolean> =>
  new Promise((done) => {
    if (log) mkdirSync(dirname(log), { recursive: true });
    const out = log ? openSync(log, "w") : "inherit";
    spawn(process.execPath, [join(root, "node_modules", "nuxt", "bin", "nuxt.mjs"), "build"], {
      cwd: root,
      env: {
        ...process.env,
        SIDECAR_BUILD_DIR: output,
        ...filled({ SIDECAR_NUXT_DIR: nuxtDir }),
        ...env,
      },
      stdio: ["ignore", out, out],
    })
      .on("error", () => done(false))
      .on("close", (code) => done(code === 0));
  });

const isLostRace = (log?: string): boolean =>
  !!log && !!readTextSafe(log)?.includes("Another Nuxt build is already running");

export interface HoldOptions {
  root: string;
  who: string;
  nuxtDir?: string;
  run: () => Promise<string | undefined>;
}

// A bare nuxt build takes no part in the checkout's lock, so it is waited for by its Nuxt lock.
const afterBareBuilds = async (options: Omit<HoldOptions, "run">, deadline: number): Promise<string | undefined> => {
  const pid = otherBuild(options);
  if (!pid) return undefined;
  console.info(`waiting for another Nuxt build in this checkout, pid ${pid}`);
  const started = Date.now();
  if (!(await until(() => !otherBuild(options), { every: 1000, within: deadline - started })))
    return `another Nuxt build, pid ${otherBuild(options) ?? pid}, still runs after 5 minutes, so this one gave up`;
  console.info(`waited ${Math.round((Date.now() - started) / 1000)} s for the Nuxt build pid ${pid}`);
  return undefined;
};

// Every build reads .nuxt through the root tsconfig and a build in .nuxt clears it first, so whatever reads or writes .nuxt holds the checkout's lock and runs alone.
const hold = async ({ run, ...options }: HoldOptions): Promise<string | undefined> => {
  const deadline = Date.now() + PATIENCE_MS;
  let other = "";
  return Lock.around({
    file: lockOf(options.root),
    patienceSeconds: PATIENCE_MS / 1000,
    waiting: () => {
      other = holderOf(options.root);
      console.info(`waiting for ${other}`);
    },
    waited: (seconds) => console.info(`waited ${seconds} s for ${other || "another build of this checkout"}`),
    run: async () => {
      writeFileSync(holderFileOf(options.root), JSON.stringify({ pid: process.pid, who: options.who }));
      return (await afterBareBuilds(options, deadline)) ?? run();
    },
  }).catch((error: unknown) => {
    if (!Lock.isHeld(error)) throw error;
    return `${holderOf(options.root)} still holds .nuxt after 5 minutes, so this one gave up`;
  });
};

// A build that lost Nuxt's lock to a bare build between the wait and its start waits for it again.
const compileRetrying = async (options: NuxtBuildOptions): Promise<string | undefined> => {
  const deadline = Date.now() + PATIENCE_MS;
  console.info("building Sidecar");
  for (;;) {
    if (await compile(options)) return undefined;
    if (!isLostRace(options.log) || Date.now() > deadline)
      return `the build failed${options.log ? `; the log is ${options.log}` : ""}`;
    const gaveUp = await afterBareBuilds(options, deadline);
    if (gaveUp) return gaveUp;
  }
};

// The slot comes before the checkout's lock, so a queued build never keeps pnpm check's steps waiting.
const build = (options: NuxtBuildOptions): Promise<string | undefined> =>
  BuildQueue.slot({
    who: options.who,
    root: options.root,
    run: () => hold({ ...options, run: () => compileRetrying(options) }),
  });

export const NuxtBuild = { compile, hold, run: build };
