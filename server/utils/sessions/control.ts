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
import { DismissTargets } from "../tasks/dismissal/targets.ts";
import { Domains } from "../tasks/domains.ts";
import { Teams } from "../tasks/teams.ts";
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

interface Act {
  needs?: Presence;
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

const ACTS: { [A in AgentAct]: Act } = {
  offline: {
    needs: "online",
    run: async (key) => {
      await Lifecycle.stopped(key);
      return key;
    },
  },
  stop: {
    needs: "online",
    run: async (key) => {
      const sent = await Lifecycle.stop(key);
      if (!sent.delivered) throw new Refusal("its inbox refused the stop");
      return key;
    },
  },
  resume: { needs: "offline", run: async (key) => (await Lifecycle.resume(key)).key },
  restart: { needs: "online", run: async (key) => (await ClaudeRestarts.now(key)).key },
  respawn: { run: async (key) => (await Lifecycle.respawn(key)).to },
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

// A conversation with no role reads as the user elsewhere, but a model types this command, so only a seated agent asks.
const run = async ({ session, act, target, project }: ControlAsk): Promise<Controlled> => {
  const asker = session ? DismissTargets.askerOf(session) : undefined;
  if (!asker?.key || asker.who === "YOU")
    throw createError({ statusCode: 403, statusMessage: "Only the sidecar's own page or a seated agent can do this" });
  const by = asker.key;
  const within = TaskCaller.projectOf({ caller: { who: asker.who, from: asker.title }, asked: project });
  const found = DismissTargets.agentOf(target, within);
  const label = DismissTargets.nameOf(found);
  const key = Moves.latest(found.key);
  const { needs, run: perform } = ACTS[act];
  const now = Presences.ofKey(key);
  if (needs && now !== needs) throw new Refusal(`${label} is ${now}, so nothing was asked`, 2);
  const user = SidecarConfig.user();
  const actor = DismissTargets.actorOf(asker);
  const seat = seatOf(asker.title);
  const reason = OwnerAsks.acted({ actor, ...(seat ? { seat } : {}), act, name: label });
  const refusal = await Owner.refusalOf({ reason, by });
  if (refusal) throw new Refusal(REFUSED[refusal.kind](user), 2);
  let after = key;
  const { refused } = await ChannelSync.settled({
    keys: [key],
    act: async (one) => {
      after = await perform(one);
    },
    record: () => recorded({ key: after, act, by }),
  });
  const [failed] = refused;
  if (failed) throw new Refusal(`${user} approved it on Touch ID, but ${failed.reason}`, 2);
  const done = AgentActs[act].done(label);
  console.info(`[control] ${actor} ${done} on ${user}'s Touch ID`);
  return { said: `${user} approved it on Touch ID, and the sidecar ${done}` };
};

export const SessionControl = { Body, run };
