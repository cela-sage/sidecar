import type { EngineInterface, HttpResponse } from "claude-code";

import type { ToolName } from "../shared/utils/tool/name";
import { isStranger } from "./agent";
import { configFolder } from "./config-folder";

interface Asked {
  api: string;
  path: `channel/${"post" | "react" | "read" | "withdraw"}` | `tool/${ToolName}` | "lane/heard" | "review";
  body: Record<string, unknown>;
}

export interface Forwarded extends Asked {
  waitMs: number;
  answerMs?: number;
}

const AGAIN_MS = 500;

// Refused at the door, so the server never saw it and it can go again.
const wasRefused = (error: unknown): boolean => error instanceof Error && error.message.includes("ECONNREFUSED");

// The CLI's routes take what an agent did only with the secret of a file no page can read.
async function secretOf($: EngineInterface): Promise<string> {
  const kept = await $.fs.read(`${await configFolder($)}/sidecar/cli-secret`).catch(() => "");
  return kept.trim();
}

async function isClosed($: EngineInterface): Promise<boolean> {
  const held = await $.fs.read(`${await configFolder($)}/sidecar/server.held`).catch(() => "");
  return held === "closed";
}

async function post(
  $: EngineInterface,
  { api, path, body, timeoutMs }: Asked & { timeoutMs: number },
): Promise<HttpResponse | "refused" | undefined> {
  const headers = { "content-type": "application/json", "x-sidecar-cli": await secretOf($) };
  return $.http
    .fetch(`${api}/api/cli/${path}`, { method: "POST", headers, body: JSON.stringify(body), timeoutMs })
    .catch((error: unknown) => (wasRefused(error) ? "refused" : undefined));
}

export async function reach(
  $: EngineInterface,
  { waitMs, answerMs = 0, ...asked }: Forwarded,
): Promise<HttpResponse | "refused" | undefined> {
  const end = (await $.clock.now()) + waitMs;
  for (let left = waitMs; ; left = end - (await $.clock.now())) {
    const reply = await post($, { ...asked, timeoutMs: Math.max(left, answerMs) });
    if (reply !== "refused" || left <= AGAIN_MS || (await isClosed($))) return reply;
    await $.clock.sleep(AGAIN_MS);
  }
}

export async function forward($: EngineInterface, asked: Forwarded): Promise<string | undefined> {
  if (await isStranger($, asked.api)) return undefined;
  const reply = await reach($, asked);
  return reply !== "refused" && reply?.ok ? reply.text : undefined;
}
