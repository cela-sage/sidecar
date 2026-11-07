import { spawnSync } from "node:child_process";
import { parseArgs } from "node:util";
import { Commands } from "../../lib/sidecar/commands.ts";
import { DesktopApp } from "../../tools/desktop.ts";
import { Server } from "../../tools/server.ts";

type Point = { key?: string; slug?: string };

// Absolute, because a bin/open earlier on PATH shadows the system one inside a Notes-style tree.
const OPEN = "/usr/bin/open";

const launchDesktop = (): boolean => spawnSync(OPEN, [DesktopApp.path]).status === 0;

async function pointAt({ key, slug }: Point): Promise<void> {
  await fetch(`${Server.loopback}/api/follow`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ key, slug, source: "claude" }),
    signal: AbortSignal.timeout(5000),
  }).catch(() => undefined);
}

async function open({ key = process.env.CLAUDE_CODE_SESSION_ID?.slice(0, 8), slug }: Point): Promise<number> {
  if (slug && !key) {
    console.error(`no conversation to open ${slug} in: run it inside Claude Code, or give the key`);
    return 2;
  }
  if (!DesktopApp.isInstalled()) {
    console.error("the desktop app is not installed; run sidecar setup");
    return 1;
  }
  if (!(await Server.isUp()) && (await Server.start()) !== 0) return 1;
  if (key) await pointAt({ key, slug });
  if (!launchDesktop()) {
    console.error(`could not open ${DesktopApp.path}`);
    return 1;
  }
  const what = slug ? `${slug} in conversation ${key}` : `conversation ${key}`;
  console.log(`opened the desktop app${key ? ` on ${what}` : ""}`);
  return 0;
}

async function run(args: string[]): Promise<number> {
  const { positionals, values } = parseArgs({
    args,
    allowPositionals: true,
    options: { artifact: { type: "string" } },
  });
  const key = positionals[0] ?? process.env.CLAUDE_CODE_SESSION_ID?.slice(0, 8);
  return open({ key, slug: values.artifact && Commands.artifact(values.artifact, key) });
}

export const OpenCommand = { run, launchDesktop };
