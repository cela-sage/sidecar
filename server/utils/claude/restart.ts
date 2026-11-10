import { Refusal } from "../../../lib/sidecar/refusal.ts";
import type { LiveSession, PresenceChange } from "../../../shared/types/session.ts";
import { TurnBus } from "../sessions/busy.ts";
import { Follows } from "../sessions/follows.ts";
import { liveSessions } from "../sessions/index.ts";
import { Lifecycle } from "../sessions/lifecycle.ts";
import { ClaudeUpdate } from "./update.ts";

const tried = new Map<string, string>();
let sweeping = false;

const now = async (key: string): Promise<PresenceChange> => {
  const stopped = await Lifecycle.kill(key);
  if (stopped.stopping) throw new Refusal("It is still stopping, so press Restart again in a moment");
  return Lifecycle.resume(key);
};

const isIdle = ({ key, status }: LiveSession): boolean => {
  const turn = TurnBus.snapshot()[key];
  return status === "idle" && !turn?.doing && !turn?.asking && !Follows.going(key);
};

// A restart that lands on the old binary again would loop, so each conversation is tried once per version.
const sweep = async (): Promise<void> => {
  if (sweeping) return;
  sweeping = true;
  try {
    ClaudeUpdate.prove();
    for (const session of liveSessions({ scope: "live" })) {
      const to = session.restartsOn;
      if (!to || tried.get(session.key) === to || !isIdle(session)) continue;
      tried.set(session.key, to);
      console.info(`[claude] restarting ${session.key} on ${to}`);
      await now(session.key).catch((error: unknown) =>
        console.error(`[claude] could not restart ${session.key} on ${to}`, error),
      );
    }
  } finally {
    sweeping = false;
  }
};

export const ClaudeRestarts = { now, sweep };
