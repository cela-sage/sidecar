import { lstatSync } from "node:fs";
import z from "zod";
import type { ClaudeInstall } from "../../../shared/types/claude.ts";
import { Host } from "../../../lib/claude.ts";
import { Env } from "../../../lib/env.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { ClaudePolicy } from "./policy.ts";

const VERSION_MS = 10_000;
const REGISTRY_MS = 10_000;

const Latest = z.object({ version: z.string() });

const changedAt = (binary = Host.binary()): number | undefined => {
  const at = lstatSync(binary, { throwIfNoEntry: false })?.mtimeMs;
  return at && Math.round(at);
};

/** The Claude Code at a path, or nothing where another program or none is there. */
const at = async (binary: string): Promise<ClaudeInstall | undefined> => {
  const { stdout } = await Host.run(["--version"], { at: binary, timeoutMs: VERSION_MS }).catch(() => ({ stdout: "" }));
  const version = /^(\d+\.\d+\.\d+) \(Claude Code\)/.exec(stdout.trim())?.[1];
  if (!version) return undefined;
  return { version, ...filled({ installedAt: changedAt(binary) }) };
};

const installed = (): Promise<ClaudeInstall | undefined> => at(Host.binary());

const latest = async (): Promise<string> => {
  const reply = await fetch(`${Env.claude.registry}/${ClaudePolicy.channel()}`, {
    signal: AbortSignal.timeout(REGISTRY_MS),
  });
  if (!reply.ok) throw new Error(`the registry answered ${reply.status}`);
  return Latest.parse(await reply.json()).version;
};

export const ClaudeInstalls = { at, changedAt, installed, latest };
