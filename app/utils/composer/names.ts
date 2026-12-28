import type { Agent } from "@cela/design";
import type { Span } from "../../../shared/utils/spans.ts";
import type { AgentFace, AgentPresence } from "~~/shared/types/conversation/status";
import type { Role } from "~~/shared/types/workstream/state";
import type { Cast } from "../channel/cast.ts";
import type { OrgConversation } from "../org/seat.ts";
import type { TaskMeta } from "../workstream/look.ts";

export interface PromptName extends Span {
  agent?: Agent & { asleep: boolean };
  isGone?: boolean;
  kind: "agent" | "channel" | "ticket";
  label: string;
}

interface Faced {
  face?: AgentFace;
  presence: AgentPresence;
  role?: Role;
}

const agentOf = ({ face, presence, role }: Faced): Pick<PromptName, "agent"> =>
  face ? { agent: { ...faceOf({ ...face, role }), asleep: isShut(role, presence) } } : {};

const rowed = (row: OrgConversation): Pick<PromptName, "agent" | "kind"> => ({
  ...agentOf({ face: row.agent, presence: Org.presenceOf(row), role: row.role }),
  kind: "agent",
});

const agents = (said: string, rows: OrgConversation[]): PromptName[] =>
  Handles.of(said).flatMap(({ word, ...span }) => {
    const called = word.toLowerCase();
    const row = rows.find(({ agent, key }) => agent && (key === called || agent.name.toLowerCase() === called));
    return row?.agent ? [{ ...span, ...rowed(row), label: `@${row.agent.name}` }] : [];
  });

const speakers = (said: string, cast: Cast): PromptName[] =>
  Handles.of(said).flatMap(({ word, ...span }) => {
    const mark = ChannelCast.markOf(word, cast);
    if (!mark) return [];
    const { label = `@${word}`, speaker, tone } = mark;
    return [{ ...span, ...(speaker ? agentOf(speaker) : {}), isGone: tone === "removed", kind: "agent", label }];
  });

const channels = (said: string, teams: TaskMeta[]): PromptName[] =>
  ChannelRefs.of(said).flatMap(({ slug, ...span }) => {
    const team = teams.find((one) => one.slug === slug);
    return team ? [{ ...span, kind: "channel", label: team.title }] : [];
  });

const refs = (said: string, rows: OrgConversation[]): PromptName[] =>
  Handles.refs(said).map(({ id, kind, title, ...span }) => {
    const row = rows.find(({ key }) => key === id);
    const look = kind === "ticket" ? { kind } : { kind: "agent" as const, ...(row ? rowed(row) : {}) };
    return { ...span, ...look, label: cutAtWord(title) };
  });

export const PromptNames = { agents, channels, refs, speakers };
