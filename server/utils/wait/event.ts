import { Refusal } from "../../../lib/refusal.ts";
import type { PullSeen } from "../../../shared/types/pull.ts";
import type { WaitEvent, Waited, WaitVerdict } from "../../../shared/types/wait.ts";
import { Pulls } from "../../../shared/utils/pull/index.ts";
import { Seated } from "../../../shared/utils/seated.ts";
import { TurnBus } from "../conversation/turn/bus.ts";
import { PullLooks } from "../pull.ts";
import { ShipLooks } from "../ship.ts";
import { WaitDate } from "./date.ts";
import { Followed } from "./followed.ts";

interface Way {
  look: (of: string) => WaitVerdict | undefined;
  named?: (of: string) => string;
  open?: (waited: Waited) => Promise<unknown>;
  hold?: (of: string) => () => void;
}

const met = (line: string): WaitVerdict => ({ isMet: true, line });
const missed = (line: string): WaitVerdict => ({ isMet: false, line });

const nameOf = (of: string): string => {
  const ref = Pulls.refOf(of);
  if (!ref) throw new Refusal(`${of} is no PR: name one as owner/repo#64`, 2);
  return Pulls.nameOf(ref);
};

const titled = ({ of, title }: Pick<PullSeen, "of" | "title">): string => `${of}, “${title}”,`;

const merged = (seen: PullSeen): WaitVerdict | undefined => {
  if (seen.state === "merged") return met(`${titled(seen)} is merged`);
  return seen.state === "closed" ? missed(`${titled(seen)} was closed without a merge`) : undefined;
};

const closed = (seen: PullSeen): WaitVerdict | undefined => {
  const verdict = merged(seen);
  return verdict && met(verdict.line);
};

const checked = (seen: PullSeen): WaitVerdict | undefined => {
  const { failed, passed, waiting } = seen.checks;
  const all = failed + passed;
  if (waiting || !all) return closed(seen);
  return met(failed ? `${failed} of ${all} checks failed on ${titled(seen)}` : `every check passed on ${titled(seen)}`);
};

const pull = (look: (seen: PullSeen) => WaitVerdict | undefined): Way => ({
  hold: (of) => PullLooks.hold(nameOf(of)),
  look: (of) => {
    const seen = PullLooks.last(nameOf(of));
    return seen && look(seen);
  },
  open: ({ of }) => PullLooks.view(of),
});

const shipped = (of: string): WaitVerdict | undefined => {
  const seen = ShipLooks.last(nameOf(of));
  if (!seen) return undefined;
  const named = titled({ of: nameOf(of), title: seen.title });
  if (seen.isClosed) return missed(`${named} was closed without a merge`);
  return seen.out ? met(`${named} ${seen.out}`) : undefined;
};

const ticketDone = (of: string): WaitVerdict | undefined => {
  const ticket = Followed.ticketOf(of);
  if (!ticket) return missed(`there is no ticket ${of}`);
  return ticket.task.state === "archived" ? met(`the ticket “${ticket.title}” is done`) : undefined;
};

const agentDone = (of: string): WaitVerdict | undefined => {
  const agent = Followed.agentOf(of);
  if (!agent) return missed(`there is no agent ${of}`);
  return TurnBus.snapshot()[agent.key]?.doing ? undefined : met(`${Seated.nameOf(agent)} is done working`);
};

const WAYS: Record<WaitEvent, Way> = {
  "agent.done": { look: agentDone },
  "date.comes": WaitDate,
  "pull.checked": pull(checked),
  "pull.closed": pull(closed),
  "pull.merged": pull(merged),
  "pull.shipped": {
    hold: (of) => ShipLooks.hold(nameOf(of)),
    look: shipped,
    open: ({ of }) => ShipLooks.view(nameOf(of)),
  },
  "ticket.done": { look: ticketDone },
};

const look = ({ event, of }: Waited): WaitVerdict | undefined => WAYS[event].look(of);

/** Refuses what can't be waited for, before anyone counts on hearing of it. */
const open = async (waited: Waited): Promise<WaitVerdict | undefined> => {
  await WAYS[waited.event].open?.(waited);
  const verdict = look(waited);
  if (verdict && !verdict.isMet) throw new Refusal(`${verdict.line}, so there is nothing to wait for`, 2);
  return verdict;
};

const hold = ({ event, of }: Waited): (() => void) | undefined => WAYS[event].hold?.(of);

const named = ({ event, of }: Waited): string => WAYS[event].named?.(of) ?? of;

export const WaitEvents = { hold, look, named, open };
