import type { EngineInterface } from "claude-code";

export async function tell(
  $: EngineInterface,
  { api, path, body }: { api: string; path: string; body: unknown },
): Promise<void> {
  const id = await $.session.id();
  await $.http
    .fetch(`${api}/api/sessions/${id.slice(0, 8)}/${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    })
    .catch(() => undefined);
}
