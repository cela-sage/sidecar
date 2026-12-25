import { createHash } from "node:crypto";
import { type Layer, Layers } from "../../../lib/rule/layers.ts";
import type { Seat } from "../../../shared/types/conversation/status.ts";
import type { CompactionRule } from "../../../shared/types/usage.ts";
import { Moves } from "../conversation/list/move.ts";
import { Roles } from "../conversation/process/role.ts";
import { CompactionRules } from "../team/compaction-rule.ts";
import { PersonLayer } from "../person/layer.ts";
import { Profile } from "../person/profile.ts";
import { Personality } from "../personality/index.ts";
import { Seating } from "../team/seating.ts";
import { Copies, type CopySeen } from "./copy.ts";
import { HouseRule } from "./house.ts";

export interface StartAsk {
  key: string;
  cwd: string;
  source: string;
}

export interface StartRules extends CompactionRule {
  texts: string[];
  seen: CopySeen[];
}

interface Rule extends CopySeen {
  text: string;
}

// The mod gives up at 30 s, so a spawn's first session waits at most 20 s of it for the draft.
const DRAFT_MS = 20_000;
const REPLAYS = new Set(["resume", "fork"]);

const seatOf = async (key: string): Promise<Seat | undefined> => {
  const known = Seating.of(key);
  if (known) return known;
  await Roles.started();
  return Seating.of(key);
};

const layers = async ({ key, cwd, source }: StartAsk): Promise<Layer[]> => {
  const seat = await seatOf(key);
  await Personality.awaitOf(key, source === "startup" ? DRAFT_MS : 0);
  return [...Layers.onPath({ seat, cwd }), PersonLayer.of({ key, seat }), Profile.layer({ seat })].filter(
    (one) => !!one,
  );
};

const ruleOf = (layer: Layer): Rule => {
  const text = Layers.blockOf(layer);
  return { kind: `layer-${layer.level}`, hash: createHash("sha256").update(text).digest("hex"), text };
};

// A resume and a fork replay the copies the conversation holds, so they take only what it lacks or what changed since.
const isHeld = (key: string, { kind, hash }: Rule): boolean =>
  Moves.before(key).some((one) => (kind === HouseRule.KIND ? HouseRule.isHeld(one) : Copies.held(kind, one) === hash));

const of = async (ask: StartAsk): Promise<StartRules> => {
  const rules = [HouseRule.current(), ...(await layers(ask)).map(ruleOf)];
  const given = REPLAYS.has(ask.source) ? rules.filter((one) => !isHeld(ask.key, one)) : rules;
  return {
    texts: given.map(({ text }) => text),
    seen: given.map(({ kind, hash }) => ({ kind, hash })),
    ...CompactionRules.of(ask.key),
  };
};

/** What a conversation is told as it starts: Sidecar's own rule, then the rules on its path, its agent and the profile. */
export const StartRules = { of };
