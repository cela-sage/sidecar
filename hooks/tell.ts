import type { EngineInterface } from "claude-code";

export interface Told {
  api: string;
  path: string;
  body: unknown;
}

export async function ask($: EngineInterface, { api, path, body }: Told): Promise<string | undefined> {
  const id = await $.session.id();
  const reply = await $.http
    .fetch(`${api}/api/sessions/${id.slice(0, 8)}/${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    })
    .catch(() => undefined);
  return reply?.ok ? reply.text : undefined;
}

export async function tell($: EngineInterface, told: Told): Promise<void> {
  await ask($, told);
}
