import type { EngineInterface, Register } from "claude-code";

import { tell } from "../tell";

type On = Parameters<Register>[0];

const REFUSED =
  'Sidecar runs a subagent on Haiku at medium effort and on nothing else, because a prompt cannot hold a tier. Call Agent again with model "haiku" and effort "medium", or do the work yourself. A fork always keeps your own model, so it is refused too.';

async function hasSeat($: EngineInterface, api: string): Promise<boolean> {
  const id = await $.session.id();
  const reply = await $.http.fetch(`${api}/api/sessions/${id.slice(0, 8)}/seat`);
  const said: unknown = JSON.parse(reply.text);
  return !!said && typeof said === "object" && "seat" in said;
}

export const registerSubagents = (on: On, api: string): void => {
  on("tool.call", { tool: "Agent" }, async ($, e, next) => {
    if (!(await hasSeat($, api).catch(() => false))) return next(e);
    if (e.model !== "haiku" || e.effort !== "medium" || e.subagent_type === "fork") return { deny: REFUSED };
    void tell($, { api, path: "subagent", body: {} }).catch(() => undefined);
    return next(e);
  });
};
