import z from "zod";
import { Json } from "../../lib/json.ts";
import { Lead } from "./lead.ts";
import { TestSessions } from "./session.ts";

export interface StandIn {
  code: string;
  config: string;
}

const LAUNCHED = "[launch] echo ";
const Launched = z.object({
  agent: z.string().optional(),
  cwd: z.string(),
  effort: z.string().optional(),
  key: z.string(),
  prompt: z.string(),
  title: z.string().optional(),
});

/** Stands a sleeping process in for each agent a test copy would start, so it shows as online, and only a Project Lead answers. */
const standIn = ({ code, config }: StandIn): { hear: (line: string) => void; stop: () => void } => {
  const stops: (() => void)[] = [];
  const hear = (line: string): void => {
    const launched = line.startsWith(LAUNCHED) && Json.parse(Launched, line.slice(LAUNCHED.length));
    if (!launched) return;
    const { agent, cwd, effort, key, prompt, title } = launched;
    const session = TestSessions.start({ config, cwd, key, title });
    stops.push(session.stop);
    if (agent && Lead.ROLES.includes(agent))
      stops.push(Lead.open({ code, config, effort, prompt, role: agent, session }));
  };
  const stop = (): void => {
    for (const one of stops) one();
  };
  return { hear, stop };
};

export const Agents = { standIn };
