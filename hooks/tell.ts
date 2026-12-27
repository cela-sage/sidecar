import type { EngineInterface } from "claude-code";

import { isStranger } from "./agent.ts";

export interface Told {
  api: string;
  path: string;
  body: unknown;
  timeoutMs?: number;
}

export async function ask($: EngineInterface, { api, path, body, timeoutMs }: Told): Promise<string | undefined> {
  if (await isStranger($, api)) return undefined;
  const id = await $.session.id();
  const reply = await $.http
    .fetch(`${api}/api/sessions/${id.slice(0, 8)}/${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      ...(timeoutMs ? { timeoutMs } : {}),
    })
    .catch(() => undefined);
  return reply?.ok ? reply.text : undefined;
}

export async function tell($: EngineInterface, told: Told): Promise<void> {
  await ask($, told);
}
