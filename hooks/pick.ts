import type { EngineInterface, Register, Settings } from "claude-code";

import { tellBroken } from "./broken";
import { Commands } from "./command/list";
import { tell } from "./tell";

type On = Parameters<Register>[0];

let picking = 0;
// From the file, since $.settings.read misses a put back that follows the engine's own write, so a second pick would save the first.
let heldDefaults: Settings | undefined;
// The command's output row lands after its run settles, so this outlasts the pick.
let owesRow = false;

const isSettings = (value: unknown): value is Settings => !!value && typeof value === "object";

async function defaultsOf($: EngineInterface, api: string): Promise<Settings | undefined> {
  const id = await $.session.id();
  const reply = await $.http.fetch(`${api}/api/sessions/${id.slice(0, 8)}/defaults`);
  if (!reply.ok) return undefined;
  const parsed: unknown = JSON.parse(reply.text);
  return isSettings(parsed) ? parsed : undefined;
}

// Claude Code's /model saves the default and cannot run for one session, so what stood before goes back after.
export async function whilePicking<T>(
  $: EngineInterface,
  { api, run }: { api: string; run: () => Promise<T> },
): Promise<T> {
  picking += 1;
  heldDefaults ??= await defaultsOf($, api).catch(() => undefined);
  const user = heldDefaults;
  owesRow = !!user;
  try {
    return await run();
  } finally {
    picking -= 1;
    if (!picking) heldDefaults = undefined;
    if (user) await tell($, { api, path: "defaults", body: user });
  }
}

// Sidecar's popover already warned about the re-read, and Claude Code's own confirm would wait in a terminal nobody has open.
export const registerPick = (on: On, api: string): void => {
  on("classic.PreModelSwitch", async ($, e, next) => {
    const answer = await next(e);
    return picking && !answer.block && !answer.permissionDecision ? { ...answer, permissionDecision: "allow" } : answer;
  }).catch(($, _e, next) => tellBroken($, { api, hook: "classic.PreModelSwitch", next }));
  on("session.append", { door: "command" }, async ($, e, next) => {
    const said = e.message.content.some(
      (block) => typeof block.text === "string" && Commands.forThisSession(block.text) !== block.text,
    );
    if (!owesRow || !said) return next(e);
    owesRow = false;
    const content = e.message.content.map((block) =>
      typeof block.text === "string" ? { ...block, text: Commands.forThisSession(block.text) } : block,
    );
    return next({ ...e, message: { ...e.message, content } });
  }).catch(($, _e, next) => tellBroken($, { api, hook: "session.append", next }));
};
