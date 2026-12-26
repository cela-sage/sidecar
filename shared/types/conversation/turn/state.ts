import z from "zod";

export const TurnLive = z.object({
  startedAt: z.number(),
  own: z.number(),
  agents: z.number(),
  agentTokens: z.number(),
});
export type TurnLive = z.infer<typeof TurnLive>;

const RunningKind = z.enum(["agent", "shell"]);
export type RunningKind = z.infer<typeof RunningKind>;

const RunningRow = z.object({
  id: z.string(),
  kind: RunningKind,
  name: z.string(),
  startedAt: z.number().optional(),
  tokens: z.number().optional(),
  canStop: z.boolean(),
});
export type RunningRow = z.infer<typeof RunningRow>;

const TurnRequest = z.object({ label: z.string(), url: z.string() });
export type TurnRequest = z.infer<typeof TurnRequest>;

export const TurnState = z.object({
  running: z.array(RunningRow),
  usd: z.number(),
  request: TurnRequest.optional(),
  live: TurnLive.optional(),
  endedAt: z.number().optional(),
});
export type TurnState = z.infer<typeof TurnState>;

export interface WorkedTurn {
  at: number;
  until: number;
  ms: number;
  isOpen: boolean;
  isStopped: boolean;
  own: number;
  agents: number;
  agentTokens: number;
  newInput: number;
  cacheReads: number;
  usd: number;
  pricedAs?: string;
}
