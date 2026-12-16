import type { AgentAct } from "../types/conversation/status.ts";

interface ActWords {
  ask: (name: string) => string;
  done: (name: string) => string;
}

export const AgentActs: Record<AgentAct, ActWords> = {
  offline: { ask: (name) => `take ${name} offline`, done: (name) => `took ${name} offline` },
  stop: { ask: (name) => `stop ${name}'s turn`, done: (name) => `stopped ${name}'s turn` },
  resume: { ask: (name) => `resume ${name}`, done: (name) => `resumed ${name}` },
  restart: { ask: (name) => `restart ${name}`, done: (name) => `restarted ${name}` },
  respawn: { ask: (name) => `respawn ${name}`, done: (name) => `respawned ${name}` },
  tier: { ask: (name) => `run ${name}`, done: (name) => `changed what ${name} runs on` },
};
