import type { ContextPart, ContextPartKind } from "~~/shared/types/usage";

interface Look {
  label: string;
  tint: string;
}

// Neighbours are a hue apart for a colour-blind reader too, which the order of the seven agent hues does not give.
const LOOKS: Record<ContextPartKind, Look> = {
  system: { label: "System prompt", tint: "slate" },
  tools: { label: "Tool definitions", tint: "violet" },
  rules: { label: "Rules", tint: "lime" },
  skills: { label: "Skills", tint: "sky" },
  mcp: { label: "MCP tools", tint: "teal" },
  agents: { label: "Subagent definitions", tint: "iris" },
  summary: { label: "Summarized conversation", tint: "pink" },
  conversation: { label: "Conversation", tint: "amber" },
};

const lookOf = ({ kind }: ContextPart): Look => LOOKS[kind];

/** A part's own size, which is small beside the window, so it keeps the tenth that `Count.whole` rounds off. */
const size = (tokens: number): string =>
  tokens < 1000 || tokens >= 1_000_000 ? Count.whole(tokens) : `${Number((tokens / 1000).toFixed(1))}k`;

export const ContextLook = { of: lookOf, size };
