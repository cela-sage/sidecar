import type { EngineInterface } from "claude-code";

const WAIT_MS = 2000;
const ASK =
  'Name this conversation now with `sidecar title "<subject>"` (five plain words at most describing what you work on).';

const isNameless = (said: unknown): boolean =>
  !!said && typeof said === "object" && "isNameless" in said && said.isNameless === true;

/** The words that ask Claude to name a conversation, for one that has worked and still has no title. */
export async function titleAsk($: EngineInterface, api: string): Promise<string | undefined> {
  if ((await $.env.get("CLAUDE_CODE_ENTRYPOINT"))?.startsWith("sdk-")) return undefined;
  const id = await $.session.id();
  const reply = await $.http.fetch(`${api}/api/sessions/${id.slice(0, 8)}/title`, { timeoutMs: WAIT_MS });
  if (!reply.ok || !isNameless(JSON.parse(reply.text))) return undefined;
  const messages = await $.session.messages();
  return messages.some(({ toolUses }) => toolUses.length) ? ASK : undefined;
}
