import type { EngineInterface, HttpResponse } from "claude-code";

import { configFolder } from "./config-folder";

interface Asked {
  api: string;
  path: "channel/post" | "channel/react" | "channel/read" | "lane/heard" | "review" | "start";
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

async function post(
  $: EngineInterface,
  { api, path, body, timeoutMs }: Asked & { timeoutMs: number },
): Promise<HttpResponse | "refused" | undefined> {
  const headers = { "content-type": "application/json", "x-sidecar-cli": await secretOf($) };
  return $.http
    .fetch(`${api}/api/cli/${path}`, { method: "POST", headers, body: JSON.stringify(body), timeoutMs })
    .catch((error: unknown) => (wasRefused(error) ? "refused" : undefined));
}

/** Asks the server on a CLI route, and waits up to `waitMs` for one that is restarting and `answerMs` for its answer. */
export async function reach(
  $: EngineInterface,
  { waitMs, answerMs = 0, ...asked }: Forwarded,
): Promise<HttpResponse | "refused" | undefined> {
  const end = (await $.clock.now()) + waitMs;
  for (let left = waitMs; ; left = end - (await $.clock.now())) {
    const reply = await post($, { ...asked, timeoutMs: Math.max(left, answerMs) });
    if (reply !== "refused" || left <= AGAIN_MS) return reply;
    await $.clock.sleep(AGAIN_MS);
  }
}

/** What the server answered on a CLI route, or nothing where it refused or was not there. */
export async function forward($: EngineInterface, asked: Forwarded): Promise<string | undefined> {
  const reply = await reach($, asked);
  return reply !== "refused" && reply?.ok ? reply.text : undefined;
}
