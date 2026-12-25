import { lstatSync } from "node:fs";
import z from "zod";
import type { ClaudeInstall } from "../../../shared/types/claude.ts";
import { Host } from "../../../lib/claude.ts";
import { Env } from "../../../lib/env.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { claudeOrigin } from "./origin/find.ts";
import { ClaudePolicy } from "./policy.ts";

const VERSION_MS = 10_000;
const REGISTRY_MS = 10_000;

const Latest = z.object({ version: z.string() });

const changedAt = (binary = Host.link()): number | undefined => {
  const at = binary && lstatSync(binary, { throwIfNoEntry: false })?.mtimeMs;
  return at ? Math.round(at) : undefined;
};

/** The Claude Code at a path, or nothing where another program or none is there. */
const at = async (binary: string): Promise<ClaudeInstall | undefined> => {
  const { stdout } = await Host.run(["--version"], { at: binary, timeoutMs: VERSION_MS }).catch(() => ({ stdout: "" }));
  const version = /^(\d+\.\d+\.\d+) \(Claude Code\)/.exec(stdout.trim())?.[1];
  if (!version) return undefined;
  return { version, ...filled({ installedAt: changedAt(binary) }) };
};

const installed = (): Promise<ClaudeInstall | undefined> => at(Host.link() ?? Host.binary());

// Homebrew gets a version some time after npm, on the channel its cask names.
const listing = (): string => {
  const origin = claudeOrigin();
  return origin.kind === "homebrew"
    ? `${Env.claude.casks}/${origin.cask}.json`
    : `${Env.claude.registry}/${ClaudePolicy.channel()}`;
};

const latest = async (): Promise<string> => {
  const url = listing();
  const reply = await fetch(url, { signal: AbortSignal.timeout(REGISTRY_MS) });
  if (!reply.ok) throw new Error(`${url} answered ${reply.status}`);
  return Latest.parse(await reply.json()).version;
};

export const ClaudeInstalls = { at, changedAt, installed, latest };
