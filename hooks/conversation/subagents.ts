import type { On } from "claude-code";

import { isAgent } from "../agent";
import { tellBroken } from "../broken";

const REFUSED =
  'Only read-only Explore subagents are allowed in Sidecar (subagent_type: "Explore", without name or isolation). Do implementation work yourself or coordinate through your team.';
const NESTED = "Subagents cannot spawn nested subagents in Sidecar.";

const isReadOnlyScout = (input: { subagent_type?: string; name?: string; isolation?: string }): boolean =>
  input.subagent_type === "Explore" && !input.name && !input.isolation;

export const registerSubagents = (on: On, api: string): void => {
  on("tool.call", { tool: "Agent" }, async ($, e, next) => {
    if (!(await isAgent($, api))) return next(e);
    if (e.agentId) return { deny: NESTED };
    if (isReadOnlyScout(e)) return next(e);
    return { deny: REFUSED };
  }).catch(($, _e, next) => tellBroken($, { api, hook: "tool.call", next }));
};
