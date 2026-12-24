import type { AgentAct } from "../types/conversation/status.ts";

interface ActWords {
  ask: (name: string) => string;
  done: (name: string) => string;
}

export const AgentActs: Record<AgentAct, ActWords> = {
  offline: { ask: (name) => `put ${name} to sleep`, done: (name) => `put ${name} to sleep` },
  stop: { ask: (name) => `stop ${name}'s turn`, done: (name) => `stopped ${name}'s turn` },
  resume: { ask: (name) => `wake ${name} up`, done: (name) => `woke ${name} up` },
  restart: { ask: (name) => `restart ${name}`, done: (name) => `restarted ${name}` },
  respawn: { ask: (name) => `respawn ${name}`, done: (name) => `respawned ${name}` },
  tier: { ask: (name) => `run ${name}`, done: (name) => `changed what ${name} runs on` },
};
