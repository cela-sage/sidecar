import type { EngineInterface, On } from "claude-code";

import { tellBroken } from "../broken";

const REFUSED =
  'Only read-only Explore subagents are allowed in Sidecar (subagent_type: "Explore", without name or isolation). Do implementation work yourself or coordinate through your team.';
const NESTED = "Subagents cannot spawn nested subagents in Sidecar.";

async function hasSeat($: EngineInterface, api: string): Promise<boolean> {
  const id = await $.session.id();
  const reply = await $.http.fetch(`${api}/api/sessions/${id.slice(0, 8)}/seat`);
  const said: unknown = JSON.parse(reply.text);
  return !!said && typeof said === "object" && "seat" in said;
}

const isReadOnlyScout = (input: { subagent_type?: string; name?: string; isolation?: string }): boolean =>
  input.subagent_type === "Explore" && !input.name && !input.isolation;

export const registerSubagents = (on: On, api: string): void => {
  on("tool.call", { tool: "Agent" }, async ($, e, next) => {
    if (!(await hasSeat($, api).catch(() => false))) return next(e);
    if (e.agentId) return { deny: NESTED };
    if (isReadOnlyScout(e)) return next(e);
    return { deny: REFUSED };
  }).catch(($, _e, next) => tellBroken($, { api, hook: "tool.call", next }));
};
