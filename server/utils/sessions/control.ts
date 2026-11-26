import { createError } from "h3";
import z from "zod";
import { SidecarConfig } from "../../../lib/sidecar/config.ts";
import { Refusal } from "../../../lib/sidecar/refusal.ts";
import { AgentAct, type Presence } from "../../../shared/types/session.ts";
import type { Role } from "../../../shared/types/task.ts";
import { AgentActs } from "../../../shared/utils/agent-acts.ts";
import { OwnerAsks } from "../../../shared/utils/owner-asks.ts";
import { Titles } from "../../../shared/utils/titles.ts";
import { Channels } from "../channels/index.ts";
import { ChannelStore } from "../channels/store.ts";
import { ChannelSync } from "../channels/sync.ts";
import { ClaudeRestarts } from "../claude/restart.ts";
import { Owner, type OwnerRefusal } from "../owner.ts";
import { TaskCaller } from "../tasks/caller.ts";
import { DismissReach, type DismissSeat, type DismissableOf } from "../tasks/dismissal/reach.ts";
import { DismissTargets } from "../tasks/dismissal/targets.ts";
import { Domains } from "../tasks/domains.ts";
import { Teams } from "../tasks/teams.ts";
import { TurnBus } from "./busy.ts";
import { Lifecycle } from "./lifecycle.ts";
import { Moves } from "./moves.ts";
import { Presences } from "./presence.ts";

const Body = z.object({
  session: z.string().default(""),
  act: z.enum(AgentAct),
  target: z.string().trim().min(1),
  project: z.string().optional(),
});

export type ControlAsk = z.infer<typeof Body>;

export interface Controlled {
  said: string;
}

interface Aimed {
  caller: DismissSeat;
  target: DismissableOf<"agent">;
}

interface Act {
  reach: (aimed: Aimed) => string | undefined;
  blocked: (key: string, label: string) => string | undefined;
  run: (key: string) => Promise<string>;
}

interface ControlLine {
  key: string;
  act: AgentAct;
  by: string;
}

const SEAT_NAMES: { [R in Exclude<Role, "EA">]: string } = {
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
  unable: (user) => `the sidecar could not ask ${user} for a fingerprint, so nothing changed`,
};

const seated = ({ caller }: Aimed): string | undefined =>
  caller.who === "YOU"
    ? "from your own terminal only respawn runs, so press this one on the sidecar's page"
    : undefined;

const needs =
  (presence: Presence): Act["blocked"] =>
  (key, label) => {
    const now = Presences.ofKey(key);
    return now === presence ? undefined : `${label} is ${now}`;
  };

const idle: Act["blocked"] = (key, label) =>
  TurnBus.snapshot()[key]?.doing ? `${label} is working on a turn, which a respawn would drop` : undefined;

const ACTS: { [A in AgentAct]: Act } = {
  offline: {
    reach: seated,
    blocked: needs("online"),
    run: async (key) => {
      await Lifecycle.stopped(key);
      return key;
    },
  },
  stop: {
    reach: seated,
    blocked: needs("online"),
    run: async (key) => {
      const sent = await Lifecycle.stop(key);
      if (!sent.delivered) throw new Refusal("its inbox refused the stop");
      return key;
    },
  },
  resume: { reach: seated, blocked: needs("offline"), run: async (key) => (await Lifecycle.resume(key)).key },
  restart: { reach: seated, blocked: needs("online"), run: async (key) => (await ClaudeRestarts.now(key)).key },
  respawn: {
    reach: ({ caller, target }) => DismissReach.respawnOf(caller, target),
    blocked: idle,
    run: async (key) => (await Lifecycle.respawn(key)).to,
  },
};

const seatOf = (from = ""): string | undefined => {
  const role = Titles.parse(from)?.role;
  if (!role || role === "EA") return undefined;
  const domain = Domains.seatOf(from);
  const place = Teams.inside(from)?.title ?? Domains.all().find((one) => one.slug === domain)?.title;
  return place ? `${place} ${SEAT_NAMES[role]}` : SEAT_NAMES[role];
};

const recorded = (line: ControlLine): void => {
  for (const slug of Channels.memberOf(line.key)) {
    ChannelStore.append(slug, { kind: "control", ...line });
    ChannelSync.changed(slug);
  }
};

// A model types this command, so a conversation with no role is refused and only no session reads as the user.
const run = async ({ session, act, target, project }: ControlAsk): Promise<Controlled> => {
  const asker = DismissTargets.askerOf(session);
  if (session && (!asker.key || asker.who === "YOU"))
    throw createError({ statusCode: 403, statusMessage: "Only the sidecar's own page or a seated agent can do this" });
  const within = TaskCaller.projectOf({ caller: { who: asker.who, from: asker.title }, asked: project });
  const aimed = {
    caller: { ...DismissTargets.seatOf(asker), project: within },
    target: DismissTargets.resolve.agent(target, within),
  };
  const { reach, blocked, run: perform } = ACTS[act];
  const refused = reach(aimed);
  if (refused) throw new Refusal(refused, 2);
  const { label } = aimed.target;
  const key = Moves.latest(aimed.target.session.key);
  if (!asker.key) {
    await perform(key);
    return { said: `the sidecar ${AgentActs[act].done(label)}` };
  }
  const before = blocked(key, label);
  if (before) throw new Refusal(`${before}, so nothing was asked`, 2);
  const by = asker.key;
  const user = SidecarConfig.user();
  const actor = DismissTargets.actorOf(asker);
  const seat = seatOf(asker.title);
  const reason = OwnerAsks.acted({ actor, ...(seat ? { seat } : {}), act, name: label });
  const refusal = await Owner.refusalOf({ reason, by });
  if (refusal) throw new Refusal(REFUSED[refusal.kind](user), 2);
  const since = blocked(key, label);
  if (since) throw new Refusal(`${user} approved it on Touch ID, but meanwhile ${since}, so nothing changed`, 2);
  let after = key;
  const { refused: failures } = await ChannelSync.settled({
    keys: [key],
    act: async (one) => {
      after = await perform(one);
    },
    record: () => recorded({ key: after, act, by }),
  });
  const [failed] = failures;
  if (failed) throw new Refusal(`${user} approved it on Touch ID, but ${failed.reason}`, 2);
  const done = AgentActs[act].done(label);
  console.info(`[control] ${actor} ${done} on ${user}'s Touch ID`);
  return { said: `${user} approved it on Touch ID, and the sidecar ${done}` };
};

export const SessionControl = { Body, run };
