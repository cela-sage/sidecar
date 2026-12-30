import type { EngineInterface, Register } from "claude-code";

import { Json } from "../lib/json";
import { type Forwarded, reach } from "./forward";

export type On = Parameters<Register>[0];

export type Answer = { result: string } | { deny: string };

/** `unheard` is what the agent does next where no answer came, though Sidecar may have done it. */
export interface Ask extends Pick<Forwarded, "api" | "answerMs" | "body" | "path"> {
  unheard: string;
}

const WAIT_MS = 8000;
const DOWN = "Sidecar is not running or is restarting, so this did not go through. Try again in a minute.";

/** Runs a tool's call on the server, which writes the words the agent reads. */
export async function ask($: EngineInterface, { body, unheard, ...asked }: Ask): Promise<Answer> {
  const session = await $.session.id();
  const reply = await reach($, { ...asked, body: { ...body, session }, waitMs: WAIT_MS });
  if (reply === "refused") return { deny: DOWN };
  if (!reply) return { deny: unheard };
  const said = Json.recordOf(reply.text);
  const text = reply.ok ? Json.text(said?.text) : undefined;
  if (text) return { result: text };
  return { deny: Json.text(said?.message) ?? `Sidecar answered ${reply.status} and gave no reason.` };
}
