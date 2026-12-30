import type { EngineInterface } from "claude-code";

import { Json } from "../lib/json";
import type { ToolOffer } from "../shared/utils/tool/act";
import { SidecarTool } from "../shared/utils/tool/name";
import { ask, type On } from "./ask";
import { tellBroken } from "./broken";

const AGAIN_MS = 15_000;
// A removal waits a minute for the user's finger, and an icon takes Claude a few minutes to draw.
const ANSWER_MS = 300_000;
const RESERVED = new Set(["agentId", "consent", "requestMeta", "tool", "tool_use_id"]);
const REASON = "Sidecar gives its agents this tool and refuses itself what is not theirs to do";
const UNHEARD = "Sidecar gave no answer, so this may have gone through. Look before you do it again.";
const HELD = ["cwd", "effort", "model"];

const isOffers = (value: unknown): value is ToolOffer[] =>
  Array.isArray(value) && value.every((one) => !!Json.record(one)?.inputSchema);

async function offersOf($: EngineInterface, api: string): Promise<ToolOffer[]> {
  const id = await $.session.id();
  const reply = await $.http.fetch(`${api}/api/sessions/${id.slice(0, 8)}/tools`);
  const offers = Json.recordOf(reply.text)?.tools;
  if (!reply.ok || !isOffers(offers)) throw new Error("Sidecar gave no answer about the tools");
  return offers;
}

async function offer($: EngineInterface, api: string): Promise<void> {
  for (const one of await offersOf($, api)) await $.tool.register(one);
}

async function offerOnceHeard($: EngineInterface, api: string): Promise<void> {
  let isMissed = true;
  while (isMissed) {
    await $.clock.sleep(AGAIN_MS);
    isMissed = false;
    await offer($, api).catch(() => (isMissed = true));
  }
}

/** Which tools an agent has goes by its role, so the server says them. */
export async function offerTools($: EngineInterface, api: string): Promise<void> {
  await offer($, api).catch(() => void offerOnceHeard($, api).catch(() => undefined));
}

// A start that says the folder, the model or the effort goes past what the seat allows, so the classifier looks at it.
const isHeld = (tool: string, input: unknown): boolean => {
  const given = Json.record(input);
  return SidecarTool.nameOf(tool) === "relay" && given?.do === "start" && HELD.some((name) => !!given[name]);
};

export const registerTools = (on: On, api: string): void => {
  on("tool.check", { tool: SidecarTool.IDS }, async ($, e, next) => {
    const verdict = await next(e);
    if (verdict.decision !== "ask" || e.agentId || isHeld(e.tool, e.input)) return verdict;
    return { decision: "allow", reason: REASON };
  }).catch(($, _e, next) => tellBroken($, { api, hook: "tool.check", next }));

  on("tool.run", { tool: SidecarTool.IDS }, async ($, e, next) => {
    const name = SidecarTool.nameOf(e.tool);
    if (!name) return next(e);
    const body = Object.fromEntries(Object.entries(e).filter(([field]) => !RESERVED.has(field)));
    return ask($, { api, path: `tool/${name}`, body, answerMs: ANSWER_MS, unheard: UNHEARD });
  }).catch(($, _e, next) => tellBroken($, { api, hook: "tool.run", next }));
};
