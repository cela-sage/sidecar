import type { EngineInterface, TurnStepChunk } from "claude-code";

import { tell } from "../tell";

interface Count {
  exact: number;
  chars: number;
}

interface Ledger {
  turnId: string;
  startedAt: number;
  own: Count;
  agents: Set<string>;
  agentsDone: number;
}

const CHARS_PER_TOKEN = 4;
const TELL_EVERY_MS = 1000;

// A background agent can outlast the turn that started it, so its count lives apart from any one turn.
const running = new Map<string, Count>();
let ledger: Ledger | undefined;
let told = 0;
let step = 0;

const tokensOf = ({ exact, chars }: Count): number => exact + Math.ceil(chars / CHARS_PER_TOKEN);

const spent = (): Record<string, number> =>
  Object.fromEntries([...running].map(([id, count]) => [id, tokensOf(count)]));

const agentTokens = ({ agents, agentsDone }: Ledger): number => {
  let sum = agentsDone;
  for (const id of agents) sum += tokensOf(running.get(id) ?? { exact: 0, chars: 0 });
  return sum;
};

const report = (): Record<string, unknown> => ({
  spent: spent(),
  ...(ledger
    ? {
        live: {
          startedAt: ledger.startedAt,
          own: tokensOf(ledger.own),
          agents: ledger.agents.size,
          agentTokens: agentTokens(ledger),
        },
      }
    : {}),
});

const agentCount = (id: string): Count => {
  const held = running.get(id);
  if (held) return held;
  const count = { exact: 0, chars: 0 };
  running.set(id, count);
  ledger?.agents.add(id);
  return count;
};

const addChunk = (count: Count, chunk: TurnStepChunk): void => {
  if (chunk.kind === "text" || chunk.kind === "thinking") count.chars += chunk.text.length;
  if (chunk.kind === "input") count.chars += chunk.json.length;
  if (chunk.kind === "stop") {
    count.exact += chunk.usage?.output_tokens ?? Math.ceil(count.chars / CHARS_PER_TOKEN);
    count.chars = 0;
  }
};

export async function openTurn($: EngineInterface, { api, turnId }: { api: string; turnId: string }): Promise<void> {
  const startedAt = await $.clock.now();
  ledger = {
    turnId,
    startedAt,
    own: { exact: 0, chars: 0 },
    agents: new Set(),
    agentsDone: 0,
  };
  told = startedAt;
  void tell($, { api, path: "turn", body: report() });
}

/** Calls that share a number were written together, before the agent heard back from any of them. */
export const stepNow = (): number => step;

// Claude Code makes one more request after a turn with its own id, which no one asked for and the transcript does not hold.
export async function* countedStep(
  $: EngineInterface,
  {
    api,
    turnId,
    agentId,
    chunks,
  }: { api: string; turnId: string; agentId?: string; chunks: AsyncIterable<TurnStepChunk> },
): AsyncGenerator<TurnStepChunk, void> {
  let count: Count | undefined;
  if (!agentId) step += 1;
  if (agentId) count = agentCount(agentId);
  else if (turnId === ledger?.turnId) count = ledger.own;
  for await (const chunk of chunks) {
    if (count) {
      addChunk(count, chunk);
      const now = await $.clock.now();
      if (now - told >= TELL_EVERY_MS) {
        told = now;
        void tell($, { api, path: "turn", body: report() });
      }
    }
    yield chunk;
  }
}

export async function closeTurn(
  $: EngineInterface,
  { api, turnId, agentId }: { api: string; turnId: string; agentId?: string },
): Promise<void> {
  if (agentId) {
    const count = running.get(agentId);
    if (count && ledger?.agents.has(agentId)) ledger.agentsDone += tokensOf(count);
    running.delete(agentId);
    return;
  }
  if (turnId !== ledger?.turnId) return;
  ledger = undefined;
  await tell($, { api, path: "turn", body: { ...report(), ended: true } });
}
