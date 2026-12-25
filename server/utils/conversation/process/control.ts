import { createError } from "h3";
import z from "zod";
import { Control } from "../../../../hooks/conversation/control.ts";
import { SidecarConfig } from "../../../../lib/config.ts";
import { Refusal } from "../../../../lib/refusal.ts";
import { AgentAct, type Presence, type Seat } from "../../../../shared/types/conversation/status.ts";
import type { Role } from "../../../../shared/types/workstream/state.ts";
import { AgentActs } from "../../../../shared/utils/agent-acts.ts";
import { OwnerAsks } from "../../../../shared/utils/owner.ts";
import { Channels } from "../../channel/post.ts";
import { ChannelStore } from "../../channel/store.ts";
import { ChannelSync } from "../../channel/sync.ts";
import { ClaudeRestarts } from "../../claude/restart.ts";
import { Owner, type OwnerRefusal } from "../../owner.ts";
import { TaskCaller } from "../../workstream/caller.ts";
import { DismissReach, type DismissSeat, type DismissableOf } from "../../tasks/dismissal/reach.ts";
import { DismissTargets } from "../../tasks/dismissal/targets.ts";
import { Domains } from "../../project/domain.ts";
import { Teams } from "../../tasks/teams.ts";
import { TurnBus } from "../turn/bus.ts";
import type { Tier } from "../reach/fresh.ts";
import { Lifecycle } from "./lifecycle.ts";
import { Moves } from "../list/move.ts";
import { Presences } from "../list/presence.ts";
import { Efforts } from "../../team/efforts.ts";
import { Seats } from "../../team/seats.ts";

const Body = z.object({
  session: z.string().default(""),
  act: z.enum(AgentAct),
  target: z.string().trim().min(1),
  project: z.string().optional(),
  reason: z.string().trim().optional(),
  model: z.string().trim().min(1).optional(),
  effort: z.enum(Seats.EFFORTS).optional(),
});

export type ControlAsk = z.infer<typeof Body>;

export interface Controlled {
  said: string;
}

interface Aimed {
  caller: DismissSeat;
  target: DismissableOf<"agent">;
  tier: Tier;
  reason?: string;
}

interface Performed {
  key: string;
  by: string;
  tier: Tier;
  isFree?: boolean;
}

interface Act {
  reach: (aimed: Aimed) => string | undefined;
  /** Whether this caller does it on its own say, with no Touch ID. */
  isFree?: (aimed: Aimed) => boolean;
  blocked: (key: string, label: string) => string | undefined;
  run: (performed: Performed) => Promise<string>;
  record: (line: ControlLine) => void;
}

interface ControlLine {
  key: string;
  act: AgentAct;
  by: string;
}

const SEAT_NAMES: { [R in Exclude<Role, "EA">]: string } = {
  OA: "Sprout",
  DL: "Domain Lead",
  SL: "Solution Lead",
  AL: "Accountable Lead",
  IC: "Individual Contributor",
};

const REFUSED: { [K in OwnerRefusal["kind"]]: (user: string) => string } = {
  no: (user) => `${user} said no on Touch ID, so nothing changed`,
  held: (user) => `${user} said no to this same ask a few minutes ago, so no prompt was raised and nothing changed`,
  unanswered: (user) => `${user} did not answer Touch ID in time, so nothing changed`,
  busy: () => "Touch ID is already asking about another change, so nothing changed",
  unable: (user) => `Sidecar could not ask ${user} for a fingerprint, so nothing changed`,
};

const seated = ({ caller }: Aimed): string | undefined =>
  caller.who === "YOU" ? "from your own terminal only respawn runs, so press this one on Sidecar's page" : undefined;

const named = ({ model, effort }: Tier): string | undefined => {
  if (!model && !effort) return "say what it runs on with --model, --effort or both";
  return model && !Control.isModel(model) ? `${model} is not a model's id or alias` : undefined;
};

// A model change makes a conversation read everything again, while an effort change keeps its cache.
const lent = ({ caller, tier: { model, effort } }: Aimed): string | undefined => {
  if (!DismissReach.isLead(caller)) return undefined;
  if (model) return "a lead turns only the effort, so leave out --model";
  return effort && Efforts.isLendable(effort)
    ? undefined
    : `a lead turns it to low, medium or high, and ${effort} is ${SidecarConfig.user()}'s to pick`;
};

const needs =
  (presence: Presence): Act["blocked"] =>
  (key, label) => {
    const now = Presences.ofKey(key);
    return now === presence ? undefined : `${label} is ${now}`;
  };

const idle: Act["blocked"] = (key, label) =>
  TurnBus.snapshot()[key]?.doing ? `${label} is working on a turn, which a respawn would drop` : undefined;

const recorded = (line: ControlLine): void => {
  for (const slug of Channels.memberOf(line.key)) {
    ChannelStore.append(slug, { kind: "control", ...line });
    ChannelSync.changed(slug);
  }
};

// Lifecycle writes a respawn's line with who asked, since that line also moves the member to its new key.
const unrecorded = (): void => undefined;

const ACTS: { [A in AgentAct]: Act } = {
  offline: {
    reach: seated,
    blocked: needs("online"),
    run: async ({ key }) => {
      await Lifecycle.stopped(key);
      return key;
    },
    record: recorded,
  },
  stop: {
    reach: seated,
    blocked: needs("online"),
    run: async ({ key }) => {
      const sent = await Lifecycle.stop(key);
      if (!sent.delivered) throw new Refusal("its inbox refused the stop");
      return key;
    },
    record: recorded,
  },
  resume: {
    reach: seated,
    blocked: needs("offline"),
    run: async ({ key }) => (await Lifecycle.resume(key)).key,
    record: recorded,
  },
  restart: {
    reach: seated,
    blocked: needs("online"),
    run: async ({ key }) => (await ClaudeRestarts.now(key)).key,
    record: recorded,
  },
  respawn: {
    reach: ({ caller, target, reason }) =>
      DismissReach.respawnOf(caller, target) ??
      (caller.who === "YOU" || reason
        ? undefined
        : `respawning asks ${SidecarConfig.user()}, so say why with --reason "<why>"`),
    blocked: idle,
    run: async (performed) => (await Lifecycle.respawn(performed)).to,
    record: unrecorded,
  },
  tier: {
    reach: (aimed) =>
      seated(aimed) ?? DismissReach.tierOf(aimed.caller, aimed.target) ?? named(aimed.tier) ?? lent(aimed),
    isFree: ({ caller }) => DismissReach.isLead(caller),
    blocked: needs("online"),
    run: async ({ key, tier, isFree }) => {
      if (isFree && tier.effort) await Efforts.lend(key, tier.effort);
      else await Lifecycle.retier({ key, ...tier });
      return key;
    },
    record: recorded,
  },
};

// The asker's seat in words, such as "Checkout Individual Contributor".
const seatOf = (seat?: Seat): string | undefined => {
  const role = seat?.role;
  if (!role || role === "EA") return undefined;
  const domain = Domains.seatOf(seat);
  const place = Teams.inside(seat)?.title ?? Domains.all().find((one) => one.slug === domain)?.title;
  return place ? `${place} ${SEAT_NAMES[role]}` : SEAT_NAMES[role];
};

interface Approval {
  aimed: Aimed;
  act: AgentAct;
  key: string;
  by: string;
  actor: string;
}

const approve = async ({ aimed, act, key, by, actor }: Approval): Promise<void> => {
  const { caller, target, tier, reason } = aimed;
  const { label } = target;
  const user = SidecarConfig.user();
  const seat = seatOf(caller.seat);
  const asked = OwnerAsks.acted({
    actor,
    ...(seat ? { seat } : {}),
    act,
    name: label,
    ...tier,
    ...(reason ? { why: reason } : {}),
  });
  const refusal = await Owner.refusalOf({ reason: asked, held: `${by}\n${act}\n${key}` });
  if (refusal) throw new Refusal(REFUSED[refusal.kind](user), 2);
  const since = ACTS[act].blocked(key, label);
  if (since) throw new Refusal(`${user} approved it on Touch ID, but meanwhile ${since}, so nothing changed`, 2);
};

const run = async ({ session, act, target, project, reason, model, effort }: ControlAsk): Promise<Controlled> => {
  const asker = DismissTargets.askerOf(session);
  if (asker.who === "UNSEATED")
    throw createError({ statusCode: 403, statusMessage: "Only Sidecar's own page or a seated agent can do this" });
  const seated = DismissTargets.seatOf(asker);
  const within = TaskCaller.projectOf({
    caller: { who: asker.who, ...(seated.seat ? { seat: seated.seat } : {}) },
    asked: project,
  });
  const tier = { ...(model ? { model } : {}), ...(effort ? { effort } : {}) };
  const aimed = {
    caller: { ...seated, project: within },
    target: DismissTargets.resolve.agent(target, within),
    tier,
    ...(reason ? { reason } : {}),
  };
  const { reach, isFree: isFreeFor, blocked, run: perform, record } = ACTS[act];
  const refused = reach(aimed);
  if (refused) throw new Refusal(refused, 2);
  const { label } = aimed.target;
  const key = Moves.latest(aimed.target.session.key);
  if (!asker.key) {
    await perform({ key, by: "YOU", tier });
    return { said: `Sidecar ${AgentActs[act].done(label)}` };
  }
  const before = blocked(key, label);
  if (before) throw new Refusal(`${before}, so nothing was asked`, 2);
  const by = asker.key;
  const user = SidecarConfig.user();
  const actor = DismissTargets.actorOf(asker);
  const isFree = !!isFreeFor?.(aimed);
  if (!isFree) await approve({ aimed, act, key, by, actor });
  let after = key;
  const { refused: failures } = await ChannelSync.settled({
    keys: [key],
    act: async (one) => {
      after = await perform({ key: one, by, tier, isFree });
    },
    record: () => record({ key: after, act, by }),
  });
  const [failed] = failures;
  if (failed) throw new Refusal(isFree ? failed.reason : `${user} approved it on Touch ID, but ${failed.reason}`, 2);
  const done = AgentActs[act].done(label);
  console.info(`[control] ${actor} ${done}${isFree ? "" : ` on ${user}'s Touch ID`}`);
  if (isFree)
    return {
      said: `${label} works at ${tier.effort} effort until its task is ticked, unless ${user} picked a level for it`,
    };
  return { said: `${user} approved it on Touch ID, and Sidecar ${done}` };
};

export const SessionControl = { Body, run };
