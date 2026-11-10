import { execFile } from "node:child_process";
import { lstatSync } from "node:fs";
import { promisify } from "node:util";
import z from "zod";
import type { ClaudeInstall } from "../../../shared/types/claude.ts";
import { Host } from "../../../lib/host/index.ts";

const VERSION_MS = 10_000;
const REGISTRY_MS = 10_000;

const run = promisify(execFile);
const Latest = z.object({ version: z.string() });

const installed = async (): Promise<ClaudeInstall | undefined> => {
  const { stdout } = await run(Host.binary(), ["--version"], { env: Host.env(), timeout: VERSION_MS }).catch(() => ({
    stdout: "",
  }));
  const [version = ""] = stdout.trim().split(" ");
  const parts = version.split(".");
  if (parts.length !== 3 || parts.some((part) => !part || Number.isNaN(Number(part)))) return undefined;
  const installedAt = lstatSync(Host.binary(), { throwIfNoEntry: false })?.mtimeMs;
  return { version, ...(installedAt ? { installedAt: Math.round(installedAt) } : {}) };
};

const latest = async (): Promise<string> => {
  const url = process.env.SIDECAR_CLAUDE_REGISTRY ?? "https://registry.npmjs.org/@anthropic-ai/claude-code/latest";
  const reply = await fetch(url, { signal: AbortSignal.timeout(REGISTRY_MS) });
  if (!reply.ok) throw new Error(`the registry answered ${reply.status}`);
  return Latest.parse(await reply.json()).version;
};

export const ClaudeInstalls = { installed, latest };
