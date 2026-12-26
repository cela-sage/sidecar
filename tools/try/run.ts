import { spawn } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import z from "zod";
import { Env } from "../../lib/env.ts";
import { readTextSafe } from "../../lib/file.ts";
import { Json } from "../../lib/json.ts";
import { SidecarServer } from "../../lib/server/address.ts";
import { Update } from "../../shared/utils/update.ts";
import { Branch } from "./branch.ts";
import { NextVersion } from "./next-version.ts";
import { TestServer } from "./server.ts";

const ROOT = join(import.meta.dirname, "..", "..");
const COPY = join(tmpdir(), "sidecar-try");
// What the window keeps can be a copy of Chrome's cookies, so it goes once the last window is quit.
const KEPT = join(COPY, "app");

interface WindowOptions {
  code: string;
  config: string;
  /** Where it finds its next version, when it has one to offer. */
  site?: string;
  version: string;
}

/** Opens the branch's own shell on the copy's data as this version, waits until its window is quit and gives its exit code. */
const openWindow = async ({ code, config, site, version }: WindowOptions): Promise<number> => {
  const shell = join(COPY, "shell");
  for (const folder of [KEPT, shell]) mkdirSync(folder, { recursive: true });
  const desktop = join(code, "desktop");
  const manifest = { main: join(desktop, "dist", "main.cjs"), name: "sidecar-desktop", version };
  writeFileSync(join(shell, "package.json"), JSON.stringify(manifest));
  const electron = z.string().parse(createRequire(join(desktop, "package.json"))("electron"));
  const env = Env.inherit({ CLAUDE_CONFIG_DIR: config, SIDECAR_UPDATE_SITE: site });
  const opened = spawn(electron, [shell, `--user-data-dir=${KEPT}`], { env, stdio: "ignore" });
  return new Promise((done, failed) => opened.on("close", (status) => done(status ?? 1)).on("error", failed));
};

/** Opens the copy with a next version to offer, and once more as that version when its Restart closed it. */
const openUpdating = async (copy: WindowOptions): Promise<void> => {
  const { site, stop, version } = await NextVersion.offer(copy.version);
  const open = async (): Promise<void> => {
    if ((await openWindow({ ...copy, site })) === Update.REOPENS) await openWindow({ ...copy, site, version });
  };
  await open().finally(stop);
};

/** Opens a fetched branch with its own tools, so a change to the test copy itself can be tried too. */
const handOver = async (code: string, flags: string[]): Promise<void> => {
  const tool = join(code, "tools", "try", "run.ts");
  const own = spawn(process.execPath, [...process.execArgv, tool, ...flags], { stdio: "inherit" });
  process.exitCode = await new Promise<number>((done, failed) =>
    own.on("close", (status) => done(status ?? 1)).on("error", failed),
  );
};

const versionOf = (code: string): string => {
  const manifest = Json.parse(z.object({ version: z.string() }), readTextSafe(join(code, "package.json")));
  if (!manifest) throw new Error(`package.json in ${code} names no version`);
  return manifest.version;
};

// An update brings the chats too, since New project covers the sidebar, where the next version shows, until there is a project.
const run = async (): Promise<void> => {
  const { positionals, tokens, values } = parseArgs({
    allowPositionals: true,
    options: {
      chats: { default: false, type: "boolean" },
      "no-claude": { default: false, type: "boolean" },
      update: { default: false, type: "boolean" },
    },
    tokens: true,
  });
  const [asked] = positionals;
  const { "no-claude": isBare, update: isUpdating } = values;
  const hasChats = values.chats || isUpdating;
  if (hasChats && isBare) throw new Error("--no-claude shows the first run, so it goes without --chats and --update");
  if (SidecarServer.listeners().length)
    throw new Error(`port ${SidecarServer.port} is taken, most likely by a test copy that is still open`);
  const code = asked ? Branch.fetch(ROOT, asked) : ROOT;
  Branch.build(code);
  if (asked)
    return handOver(
      code,
      tokens.flatMap((token) => (token.kind === "option" ? [token.rawName] : [])),
    );
  console.info(`trying ${Branch.subjectOf(code)}`);

  rmSync(COPY, { force: true, recursive: true });
  mkdirSync(COPY, { recursive: true });
  const config = join(COPY, "data", "claude");
  const stop = await TestServer.start({ code, config, hasChats, hasClaude: !isBare, log: join(COPY, "server.log") });
  console.info("It is open in a window of its own, beside your real Sidecar. Quit that window to stop it.");
  const copy = { code, config, version: versionOf(code) };
  await (isUpdating ? openUpdating(copy) : openWindow(copy)).finally(() => {
    rmSync(KEPT, { force: true, recursive: true });
    stop();
  });
};

await run().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
