import { execFileSync, spawn, spawnSync, type ChildProcess } from "node:child_process";
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { Leftovers } from "../runs/leftovers.ts";
import { RenderQueue } from "../runs/queue.ts";
import { RealClaude } from "../claude/real.ts";

export interface IsolatedConversation {
  key: string;
  name: string;
}

export interface IsolatedOptions {
  modelUrl?: string;
  mode?: string;
}

export interface IsolatedServer {
  url: string;
  loopback: string;
  home: string;
  config: string;
  cwd: string;
  claude: string;
  root: string;
  owner: {
    answers: (code: number) => void;
    checkAnswers: (code: number) => void;
    asked: () => string[];
    hangs: () => void;
    answersAgain: () => void;
    isMissing: (isMissing: boolean) => void;
  };
  add: (conversation: IsolatedConversation) => void;
  pidOf: (key: string) => number | undefined;
  stop: (key: string) => void;
  remove: (key: string) => void;
  say: (key: string, text: string) => void;
  front: (title: string) => void;
  up: () => Promise<void>;
  down: () => Promise<void>;
  close: () => Promise<void>;
}

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "..");
const SERVER = join(ROOT, ".output", "server", "index.mjs");
const CWD = "/tmp/isolated";
const SLUG = "-tmp-isolated";

const freePort = (): Promise<number> =>
  new Promise((done, fail) => {
    const probe = createServer();
    probe.once("error", fail);
    probe.listen(0, "localhost", () => {
      const address = probe.address();
      probe.close(() => done(typeof address === "object" && address ? address.port : 0));
    });
  });

const start = async ({ modelUrl, mode }: IsolatedOptions = {}): Promise<IsolatedServer> => {
  if (!existsSync(SERVER)) throw new Error(`No build at ${SERVER}. Run pnpm build in this checkout first.`);
  const leave = await RenderQueue.take();
  Leftovers.sweepOnce();
  const home = realpathSync(mkdtempSync(join(tmpdir(), "sidecar-isolated-")));
  Leftovers.mark(home);
  const config = join(home, ".claude");
  const cwd = modelUrl ? join(home, "work") : CWD;
  const bin = join(home, "bin");
  const frontFile = join(home, "front");
  const port = await freePort();
  const sessionOf = (key: string): string => `${key}-0000-4000-8000-000000000000`;
  const standIns = new Map<string, ChildProcess>();
  const registry = (pid: number): string => join(config, "sessions", `${pid}.json`);
  const jobFolder = (key: string): string => join(config, "jobs", key);
  const transcript = (key: string): string => join(config, "projects", SLUG, `${sessionOf(key)}.jsonl`);
  for (const folder of [bin, cwd, join(config, "sessions"), join(config, "projects", SLUG), join(config, "sidecar")])
    mkdirSync(folder, { recursive: true });
  const lanes = [
    ["acme", "Acme"],
    ["cela", "Cela"],
    ["home", "Home"],
    ["me", "me"],
    ["meta", "meta"],
  ].map(([key = "", name = ""]) => ({ key, name, token: name, folder: join(home, "lanes", key) }));
  for (const { folder } of lanes) mkdirSync(folder, { recursive: true });
  writeFileSync(join(config, "sidecar", "config.json"), JSON.stringify({ projects: lanes }));
  writeFileSync(frontFile, "");

  // macOS can hold the first exec of a new script for 3 seconds, so that wait happens once, before anything is timed.
  const script = (name: string, body: string): void => {
    const path = join(bin, name);
    writeFileSync(path, `#!/bin/sh\n${body}\n`, { mode: 0o755 });
    execFileSync(path, ["warm"], { input: "" });
  };
  const attach = `trap 'exit 0' TSTP; printf 'Attaching\\n'; while IFS= read -r line; do printf 'typed:%s\\n' "$line"; done`;
  const stage = modelUrl && {
    home,
    config,
    cwd,
    url: `http://localhost:${port}`,
    model: modelUrl,
    root: ROOT,
    ...(mode ? { mode } : {}),
  };
  if (stage) RealClaude.stage(stage);
  script("claude", stage ? RealClaude.launcher(stage) : `[ "$1" = attach ] || exit 0\n${attach}`);
  script("osascript", `cat "${frontFile}"`);
  script("security", '[ "$1" = warm ] && exit 0\ncase "$1" in -i) cat > /dev/null;; esac\nexit 44');
  script("open", `echo "$@" >> "${join(home, "opened")}"`);
  const ownerAsked = join(home, "owner-asked");
  const ownerAnswer = join(home, "owner-answer");
  const ownerProgram = join(bin, "owner-check");
  const ownerWait = join(home, "owner-wait");
  const ownerCheck = join(home, "owner-check-answer");
  script(
    "owner-check",
    [
      `[ "$1" = --check ] && exit "$(cat "${ownerCheck}" 2>/dev/null || echo 0)"`,
      '[ "$1" = --ask ] || exit 0',
      `echo "$2" >> "${ownerAsked}"`,
      `[ -f "${ownerWait}" ] && exec sleep "$(cat "${ownerWait}")"`,
      `exit "$(cat "${ownerAnswer}" 2>/dev/null || echo 0)"`,
    ].join("\n"),
  );

  const env = Object.fromEntries(
    Object.entries(process.env).filter(([key]) => !/^(CLAUDE|SIDECAR|NITRO|NOTES_)/.test(key)),
  );
  const log = openSync(join(home, "server.log"), "a");
  let child: ChildProcess | undefined;

  const answers = async (): Promise<boolean> =>
    !!(
      await fetch(`http://localhost:${port}/manifest.webmanifest`, { signal: AbortSignal.timeout(1000) }).catch(
        () => undefined,
      )
    )?.ok;

  const up = async (): Promise<void> => {
    const started = spawn(process.execPath, [SERVER], {
      stdio: ["ignore", log, log],
      env: {
        ...env,
        CLAUDE_BIN: join(bin, "claude"),
        CLAUDE_CONFIG_DIR: config,
        NITRO_HOST: "localhost",
        NITRO_PORT: String(port),
        NOTES_ARTIFACTS: join(home, "artifacts"),
        PATH: `${bin}:${process.env.PATH}`,
        SIDECAR_OWNER_CHECK: ownerProgram,
        SIDECAR_OWNER_MS: "5000",
        SIDECAR_ROOT: ROOT,
        ...(modelUrl ? { HOME: home } : {}),
      },
    });
    child = started;
    started.once("exit", () => {
      if (child === started) child = undefined;
    });
    for (const end = Date.now() + 30_000; Date.now() < end; await sleep(100)) if (await answers()) return;
    throw new Error(`The isolated server did not answer. Its log is ${join(home, "server.log")}`);
  };

  // Its tabs end first, as they can under `sidecar stop`, so the page loses a tab and its focus before it sees the server go.
  const down = async (): Promise<void> => {
    const running = child;
    if (!running) return;
    const ended = new Promise((done) => running.once("exit", done));
    spawnSync("pkill", ["-TERM", "-P", String(running.pid)]);
    await sleep(150);
    running.kill("SIGTERM");
    await Promise.race([ended, sleep(10_000)]);
    running.kill("SIGKILL");
  };

  // One process holds one session, as in Claude Code, because the server follows a session by its pid.
  const addStandIn = (key: string, name: string): void => {
    const standIn = spawn("sleep", ["3600"], { stdio: "ignore" });
    const { pid } = standIn;
    if (!pid) throw new Error(`No stand-in process for ${key}`);
    standIns.set(key, standIn);
    writeFileSync(
      registry(pid),
      JSON.stringify({ pid, sessionId: sessionOf(key), name, cwd: CWD, status: "idle", updatedAt: Date.now() }),
    );
  };

  const stopStandIn = (key: string): void => {
    const standIn = standIns.get(key);
    if (!standIn?.pid) return;
    standIn.kill();
    rmSync(registry(standIn.pid), { force: true });
    standIns.delete(key);
  };

  const say = (key: string, text: string): void =>
    appendFileSync(
      transcript(key),
      `${JSON.stringify({ type: "user", cwd: CWD, timestamp: new Date().toISOString(), message: { role: "user", content: text } })}\n`,
    );

  let isClosed = false;
  const shutdown = (): void => {
    if (isClosed) return;
    isClosed = true;
    child?.kill("SIGKILL");
    for (const key of [...standIns.keys()]) stopStandIn(key);
    if (modelUrl) Leftovers.stop(home);
    Leftovers.removeWhenGone(home);
  };
  const release = Leftovers.guard(shutdown);

  try {
    await up();
  } catch (error) {
    shutdown();
    release();
    leave();
    throw error;
  }
  return {
    url: `http://sidecar.localhost:${port}`,
    loopback: `http://localhost:${port}`,
    home,
    config,
    cwd,
    claude: join(bin, "claude"),
    root: ROOT,
    owner: {
      answers: (code) => writeFileSync(ownerAnswer, String(code)),
      checkAnswers: (code) => writeFileSync(ownerCheck, String(code)),
      asked: () => (existsSync(ownerAsked) ? readFileSync(ownerAsked, "utf8").split("\n").filter(Boolean) : []),
      hangs: () => writeFileSync(ownerWait, "30"),
      answersAgain: () => rmSync(ownerWait, { force: true }),
      isMissing: (isMissing) =>
        isMissing ? renameSync(ownerProgram, `${ownerProgram}.off`) : renameSync(`${ownerProgram}.off`, ownerProgram),
    },
    add: ({ key, name }) => {
      addStandIn(key, name);
      mkdirSync(jobFolder(key), { recursive: true });
      writeFileSync(
        join(jobFolder(key), "state.json"),
        JSON.stringify({ sessionId: sessionOf(key), state: "working", name, cwd: CWD }),
      );
      say(key, `This is ${name}`);
    },
    pidOf: (key) => standIns.get(key)?.pid,
    stop: stopStandIn,
    remove: (key) => {
      stopStandIn(key);
      for (const path of [jobFolder(key), transcript(key)]) rmSync(path, { recursive: true, force: true });
    },
    say,
    front: (title) => writeFileSync(frontFile, title),
    up,
    down,
    close: async () => {
      await down();
      shutdown();
      release();
      leave();
    },
  };
};

export const IsolatedServer = { freePort, start };
