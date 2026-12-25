import type { ContextCategoryId, ContextMessageBreakdown, SessionContextBreakdown } from "claude-code";
import { ContextPartKind, type ContextItem, type ContextPart } from "../shared/types/usage";

const KINDS: Partial<Record<ContextCategoryId, ContextPartKind>> = {
  system_prompt: "system",
  system_tools: "tools",
  memory_files: "rules",
  skills: "skills",
  mcp_tools: "mcp",
  mcp_instructions: "mcp",
  custom_agents: "agents",
  messages: "conversation",
};

const ITEMS_KEPT = 8;

// Each item is an estimate of its own while the part is measured, so what they claim past the part is taken off them all alike.
const within = (items: ContextItem[], whole: number): ContextItem[] => {
  let claimed = 0;
  for (const { tokens } of items) claimed += tokens;
  return claimed > whole
    ? items.map(({ name, tokens }) => ({ name, tokens: Math.round((tokens / claimed) * whole) }))
    : items;
};

const heaviest = (items: ContextItem[]): ContextItem[] => {
  const sorted = items.filter(({ tokens }) => tokens > 0).toSorted((a, b) => b.tokens - a.tokens);
  if (sorted.length <= ITEMS_KEPT + 1) return sorted;
  let tokens = 0;
  for (const one of sorted.slice(ITEMS_KEPT)) tokens += one.tokens;
  return [...sorted.slice(0, ITEMS_KEPT), { name: `${sorted.length - ITEMS_KEPT} more`, tokens }];
};

const serversOf = (tools: SessionContextBreakdown["mcpTools"]): ContextItem[] => {
  const servers = new Map<string, number>();
  for (const { isLoaded, serverName, tokens } of tools)
    if (isLoaded) servers.set(serverName, (servers.get(serverName) ?? 0) + tokens);
  return [...servers].map(([name, tokens]) => ({ name, tokens }));
};

const saidOf = (messages: ContextMessageBreakdown, summary: number): ContextItem[] => [
  { name: "Messages it got", tokens: Math.max(messages.userMessageTokens - summary, 0) },
  { name: "What it wrote", tokens: messages.assistantMessageTokens },
  { name: "Tool calls", tokens: messages.toolCallTokens },
  { name: "Tool results", tokens: messages.toolResultTokens },
  { name: "Files and notes", tokens: messages.attachmentTokens },
  { name: "Folder, git and memory", tokens: messages.redirectedContextTokens },
];

const itemsOf = (
  breakdown: SessionContextBreakdown,
  summary: number,
): Partial<Record<ContextPartKind, ContextItem[]>> => ({
  system: breakdown.systemPromptSections,
  tools: breakdown.systemTools,
  rules: breakdown.memoryFiles.map(({ path, tokens }) => ({ name: path.split("/").slice(-2).join("/"), tokens })),
  skills: breakdown.skills?.skillFrontmatter.map(({ name, tokens }) => ({ name, tokens })),
  mcp: serversOf(breakdown.mcpTools),
  agents: breakdown.agents.map(({ agentType, tokens }) => ({ name: agentType, tokens })),
  conversation: breakdown.messageBreakdown && saidOf(breakdown.messageBreakdown, summary),
});

/** What fills the window, part by part, where what the last compaction left of the conversation is a part of its own. */
const of = (breakdown: SessionContextBreakdown, summary = 0): ContextPart[] => {
  const totals = new Map<ContextPartKind, number>();
  for (const { id, kind, tokens } of breakdown.categories) {
    if (kind !== "used") continue;
    const part = (id && KINDS[id]) ?? "system";
    totals.set(part, (totals.get(part) ?? 0) + tokens);
  }
  const said = totals.get("conversation") ?? 0;
  const kept = Math.min(summary, said);
  totals.set("summary", kept);
  totals.set("conversation", said - kept);
  const items = itemsOf(breakdown, kept);
  return ContextPartKind.flatMap((kind) => {
    const tokens = totals.get(kind) ?? 0;
    const made = heaviest(within(items[kind] ?? [], tokens));
    return tokens > 0 ? [{ kind, tokens, ...(made.length ? { items: made } : {}) }] : [];
  });
};

export const ContextParts = { of };
