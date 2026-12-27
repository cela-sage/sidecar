import type { EngineInterface } from "claude-code";

const AGAIN_MS = 15_000;

// An agent keeps its seat through a clear or a move, so only a no asks again under a new id.
let isSeated = false;
let stranger: string | undefined;

async function seated($: EngineInterface, api: string): Promise<boolean> {
  if (isSeated) return true;
  const id = await $.session.id();
  if (id === stranger) return false;
  const reply = await $.http.fetch(`${api}/api/sessions/${id.slice(0, 8)}/seat`);
  const said: unknown = JSON.parse(reply.text);
  if (!reply.ok || !said || typeof said !== "object") throw new Error("Sidecar gave no answer about the seat");
  isSeated = "seat" in said;
  if (!isSeated) stranger = id;
  return isSeated;
}

export async function isAgent($: EngineInterface, api: string): Promise<boolean> {
  return seated($, api).catch(() => false);
}

/** Whether the user started this conversation. While Sidecar does not answer nobody knows, so it counts as an agent's. */
export async function isStranger($: EngineInterface, api: string): Promise<boolean> {
  return !(await seated($, api).catch(() => true));
}

/** Asks until Sidecar answers, since an agent can wake while its server is down. */
export async function isAgentOnceHeard($: EngineInterface, api: string): Promise<boolean> {
  while (!(await isStranger($, api))) {
    if (isSeated) return true;
    await $.clock.sleep(AGAIN_MS);
  }
  return false;
}
