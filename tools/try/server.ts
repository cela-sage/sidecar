import { type ChildProcess, spawn } from "node:child_process";
import { createWriteStream, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline";
import { Pace } from "../../lib/pace.ts";
import { SidecarServer } from "../../lib/server/address.ts";
import { Agents } from "./agents.ts";
import { BareHome } from "./home.ts";
import { Env } from "../../lib/env.ts";

export interface TestCopy {
  /** The checkout it runs. */
  code: string;
  /** Its own stand-in for the Claude config folder. */
  config: string;
  hasChats: boolean;
  /** Without it the copy starts as a Mac that never had Claude Code, and what it installs stays in the copy. */
  hasClaude: boolean;
  log: string;
}

const CLAUDE = join(import.meta.dirname, "claude.sh");
const SYSTEM_PATH = "/usr/bin:/bin:/usr/sbin:/sbin";
const DAY_MS = 86_400_000;
const PASSED = ["HOME", "PATH", "USER"];
const SEEDED = "seed is built";

const homeOf = ({ config }: TestCopy): string => join(dirname(config), "home");

const claudeOf = (copy: TestCopy): Record<string, string> =>
  copy.hasClaude ? { CLAUDE_BIN: CLAUDE } : { HOME: homeOf(copy), PATH: SYSTEM_PATH };

const serveEmpty = (copy: TestCopy): ChildProcess => {
  const { code, config } = copy;
  mkdirSync(join(config, "projects"), { recursive: true });
  mkdirSync(join(config, "sidecar", "artifacts"), { recursive: true });
  return spawn(process.execPath, [join(code, ".output-check", "server", "index.mjs")], {
    env: Env.inherit(
      {
        ...claudeOf(copy),
        CLAUDE_CONFIG_DIR: config,
        NITRO_HOST: "localhost",
        NITRO_PORT: SidecarServer.port,
        SIDECAR_LAUNCH: "echo",
        SIDECAR_ROOT: code,
        SIDECAR_SEARCH_DELAY_MS: String(DAY_MS),
        SIDECAR_URL: SidecarServer.url,
      },
      (name) => PASSED.includes(name),
    ),
    stdio: ["ignore", "pipe", "pipe"],
  });
};

const serveChats = ({ code, config }: TestCopy): ChildProcess =>
  spawn("sh", [join(code, "tools", "shoot", "readme", "seed.sh"), dirname(config), SidecarServer.port], {
    stdio: ["ignore", "pipe", "pipe"],
  });

/** Serves a test copy and answers with its stop. The chats are seeded by a server that stops again, so only one after the seed is up. */
const start = async (copy: TestCopy): Promise<() => void> => {
  if (!copy.hasClaude) await BareHome.make(homeOf(copy));
  const agents = Agents.standIn(copy);
  const server = (copy.hasChats ? serveChats : serveEmpty)(copy);
  const log = createWriteStream(copy.log);
  let isSeeded = !copy.hasChats;
  let hasStopped = false;
  server.on("exit", () => (hasStopped = true));
  for (const stream of [server.stdout, server.stderr]) stream?.pipe(log, { end: false });
  if (server.stdout)
    createInterface({ input: server.stdout }).on("line", (line) => {
      isSeeded ||= line.includes(SEEDED);
      agents.hear(line);
    });
  const stop = (): void => {
    server.kill();
    agents.stop();
  };
  const isUp = async (): Promise<boolean> => isSeeded && (await SidecarServer.isUp());
  if ((await Pace.until(async () => hasStopped || (await isUp()), { every: 300, within: 90_000 })) && !hasStopped)
    return stop;
  stop();
  throw new Error(`the test copy did not start, its log is ${copy.log}`);
};

export const TestServer = { start };
