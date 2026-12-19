import type { EngineInterface } from "claude-code";

import type { SentAnswer } from "../../shared/types/conversation/sent";

const isAnswer = (value: unknown): value is SentAnswer =>
  !!value &&
  typeof value === "object" &&
  "isSent" in value &&
  (value.isSent === false || (value.isSent === true && "isHis" in value && typeof value.isHis === "boolean"));

// The marker and from_plugin are whatever a same-user process wrote on the socket, so only Sidecar's own record of the send counts.
export async function sentOf($: EngineInterface, { api, text }: { api: string; text: string }): Promise<SentAnswer> {
  const id = await $.session.id();
  const reply = await $.http.fetch(`${api}/api/sessions/${id.slice(0, 8)}/sent`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text }),
    timeoutMs: 5000,
  });
  const said: unknown = reply.ok ? JSON.parse(reply.text) : undefined;
  return isAnswer(said) ? said : { isSent: false };
}
