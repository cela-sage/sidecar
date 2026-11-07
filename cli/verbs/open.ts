import { spawnSync } from "node:child_process";
import { parseArgs } from "node:util";
import { Commands } from "../../lib/sidecar/commands.ts";
import { Desktop } from "../../lib/sidecar/desktop.ts";
import { Refusal } from "../../lib/sidecar/refusal.ts";
import { ServerCall } from "../client.ts";

interface Point {
  key?: string;
  slug?: string;
}

// Absolute because a Notes-style bin/open can shadow it, and by bundle id so it finds the app wherever it lives.
const launch = (): boolean => spawnSync("/usr/bin/open", ["-b", Desktop.bundleId]).status === 0;

const pointAt = async ({ key, slug }: Point): Promise<void> => {
  await fetch(`${ServerCall.loopback}/api/follow`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ key, slug, source: "claude" }),
    signal: AbortSignal.timeout(5000),
  }).catch(() => undefined);
};

const open = async ({ key, slug }: Point): Promise<number> => {
  if (slug && !key) throw new Refusal(`no conversation to open ${slug} in: run it inside Claude Code, or give the key`, 2);
  if (!launch()) throw new Refusal("the Sidecar app is not installed: open Sidecar.dmg and drag it to Applications");
  await ServerCall.ready();
  if (key) await pointAt({ key, slug });
  const what = slug ? `${slug} in conversation ${key}` : `conversation ${key}`;
  console.log(`opened the desktop app${key ? ` on ${what}` : ""}`);
  return 0;
};

const run = async (args: string[]): Promise<number> => {
  const { positionals, values } = parseArgs({ args, allowPositionals: true, options: { artifact: { type: "string" } } });
  const key = positionals[0] ?? ServerCall.sessionOf().slice(0, 8);
  return open({ key: key || undefined, slug: values.artifact && Commands.artifact(values.artifact, key) }).catch(
    (error: unknown) => {
      if (!(error instanceof Refusal)) throw error;
      console.error(error.message);
      return error.code;
    },
  );
};

export const OpenCommand = { run };
