import type { EngineInterface, On } from "claude-code";

const REFUSED = "Subagents are disabled in Sidecar. Do the work yourself or coordinate through your team.";

async function hasSeat($: EngineInterface, api: string): Promise<boolean> {
  const id = await $.session.id();
  const reply = await $.http.fetch(`${api}/api/sessions/${id.slice(0, 8)}/seat`);
  const said: unknown = JSON.parse(reply.text);
  return !!said && typeof said === "object" && "seat" in said;
}

export const registerSubagents = (on: On, api: string): void => {
  on("tool.call", { tool: "Agent" }, async ($, e, next) => {
    if (!(await hasSeat($, api).catch(() => false))) return next(e);
    return { deny: REFUSED };
  });
};
