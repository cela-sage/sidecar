import { Refusal } from "../../../lib/refusal.ts";
import type { PresenceChange } from "../../../shared/types/conversation/status.ts";
import { isIdle } from "../conversation/turn/idle.ts";
import { liveSessions } from "../conversation/list/index.ts";
import { Lifecycle } from "../conversation/process/lifecycle.ts";
import { ClaudeUpdate } from "./update.ts";

const tried = new Map<string, string>();
let sweeping = false;

const now = async (key: string): Promise<PresenceChange> => {
  const stopped = await Lifecycle.kill(key);
  if (stopped.stopping) throw new Refusal("It is still stopping, so press Restart again in a moment");
  return Lifecycle.resume(key);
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
