import { spawn } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import z from "zod";
import { Env } from "../../lib/env.ts";
import { SidecarServer } from "../../lib/server/address.ts";
import { Branch } from "./branch.ts";
import { TestServer } from "./server.ts";

const ROOT = join(import.meta.dirname, "..", "..");
const COPY = join(tmpdir(), "sidecar-try");

/** Opens the branch's own shell on the copy's data and waits until its window is quit. */
const openWindow = async (code: string, config: string): Promise<void> => {
  const app = join(COPY, "app");
  mkdirSync(app, { recursive: true });
  writeFileSync(join(app, "cookies-imported-v3"), "");
  const desktop = join(code, "desktop");
  const electron = z.string().parse(createRequire(join(desktop, "package.json"))("electron"));
  const env = Env.inherit({ CLAUDE_CONFIG_DIR: config });
  const shell = spawn(electron, [desktop, `--user-data-dir=${app}`], { env, stdio: "ignore" });
  await new Promise((done, failed) => shell.on("close", done).on("error", failed));
};

/** Opens a fetched branch with its own tools, so a change to the test copy itself can be tried too. */
const handOver = async (code: string, flags: string[]): Promise<void> => {
  const tool = join(code, "tools", "try", "run.ts");
  const own = spawn(process.execPath, [...process.execArgv, tool, ...flags], { stdio: "inherit" });
  process.exitCode = await new Promise<number>((done, failed) =>
    own.on("close", (status) => done(status ?? 1)).on("error", failed),
  );
};

const run = async (): Promise<void> => {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { chats: { default: false, type: "boolean" }, "no-claude": { default: false, type: "boolean" } },
  });
  const [asked] = positionals;
  const { chats: hasChats, "no-claude": isBare } = values;
  if (hasChats && isBare) throw new Error("--no-claude shows the first run, so it goes without --chats");
  if (SidecarServer.listeners().length)
    throw new Error(`port ${SidecarServer.port} is taken, most likely by a test copy that is still open`);
  const code = asked ? Branch.fetch(ROOT, asked) : ROOT;
  Branch.build(code);
  if (asked) return handOver(code, [...(hasChats ? ["--chats"] : []), ...(isBare ? ["--no-claude"] : [])]);
  console.info(`trying ${Branch.subjectOf(code)}`);

  rmSync(COPY, { force: true, recursive: true });
  mkdirSync(COPY, { recursive: true });
  const config = join(COPY, "data", "claude");
  const stop = await TestServer.start({ code, config, hasChats, hasClaude: !isBare, log: join(COPY, "server.log") });
  console.info("It is open in a window of its own, beside your real Sidecar. Quit that window to stop it.");
  await openWindow(code, config).finally(stop);
};

await run().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
