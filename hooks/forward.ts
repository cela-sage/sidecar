import type { EngineInterface, HttpResponse } from "claude-code";

import { configFolder } from "./config-folder";

interface Asked {
  api: string;
  path: "lane/heard" | "review";
  body: Record<string, unknown>;
}

export interface Forwarded extends Asked {
  waitMs: number;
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

/** Hands the server what the conversation did, and waits up to `waitMs` for one that is restarting. */
export async function forward($: EngineInterface, { waitMs, ...asked }: Forwarded): Promise<string | undefined> {
  const end = (await $.clock.now()) + waitMs;
  for (let left = waitMs; left > 0; left = end - (await $.clock.now())) {
    const reply = await post($, { ...asked, timeoutMs: left });
    if (reply !== "refused") return reply?.ok ? reply.text : undefined;
    await $.clock.sleep(AGAIN_MS);
  }
  return undefined;
}
