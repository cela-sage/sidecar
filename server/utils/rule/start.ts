import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Pace } from "../../../lib/pace.ts";
import { type Layer, Layers } from "../../../lib/rule/layers.ts";
import { Sidecar } from "../../../lib/sidecar/paths.ts";
import type { Seat } from "../../../shared/types/conversation/status.ts";
import { Moves } from "../conversation/list/move.ts";
import { Roles } from "../conversation/process/role.ts";
import { Scripted } from "../conversation/row/scripted.ts";
import { PersonLayer } from "../person/layer.ts";
import { Profile } from "../person/profile.ts";
import { Personality } from "../personality/index.ts";
import { Seating } from "../team/seating.ts";
import { Copies, CopyKind, type CopySeen } from "./copy.ts";
import { HouseRule } from "./house.ts";
import { type RulePage, RulePages, type RuleText } from "./page.ts";

export interface StartAsk {
  key: string;
  cwd: string;
  source: string;
}

export interface StartPageAsk extends StartAsk {
  page: number;
  pages: number;
}

// The CLI gives up at 25 s, so a spawn's first session waits at most 20 s of it for the draft.
const DRAFT_MS = 20_000;
const REPLAYS = new Set(["resume", "fork"]);
const TOLD: CopyKind[] = CopyKind.filter((kind) => kind !== "seat-file");
// Claude Code runs the hook of every page at once, and the first one marked as read would change what the others hold.
const starts = Pace.kept<Promise<RulePage[]>>(10_000);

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

const hashOf = (text: string): string => createHash("sha256").update(text).digest("hex");

const ruleOf = (layer: Layer): RuleText => {
  const text = Layers.blockOf(layer);
  return { kind: `layer-${layer.level}`, hash: hashOf(text), text };
};

// The page people read on GitHub too, so an agent and the user go by one text on who does what.
const roles = (): RuleText => {
  const text = readFileSync(join(Sidecar.root(), "rules", "roles.md"), "utf8");
  return { kind: "roles", hash: hashOf(text), text };
};

const saidBefore = ({ key, source }: StartAsk): RuleText[] => {
  const text = source === "startup" ? Scripted.before(key) : undefined;
  return text ? [{ kind: "said-before", hash: hashOf(text), text }] : [];
};

// A resume and a fork replay the copies the conversation holds, so they take only what it lacks or what changed since.
const isHeld = (key: string, { kind, hash }: CopySeen): boolean =>
  Moves.before(key).some((one) => (kind === HouseRule.KIND ? HouseRule.isHeld(one) : Copies.held(kind, one) === hash));

const of = async (ask: StartAsk): Promise<RuleText[]> => {
  const own = (await layers(ask)).map(ruleOf);
  const rules = [HouseRule.current(), ...(Seating.of(ask.key)?.role ? [roles()] : []), ...own, ...saidBefore(ask)];
  return REPLAYS.has(ask.source) ? rules.filter((one) => !isHeld(ask.key, one)) : rules;
};

/** One page of what a conversation is told as it starts, or nothing where fewer pages hold it all. */
const page = async ({ page: at, pages, ...ask }: StartPageAsk): Promise<RulePage | undefined> => {
  const all = await starts.of(`${ask.key} ${ask.source}`, async () => RulePages.pack(await of(ask), pages));
  return all[at - 1];
};

/** The same for a conversation that Sidecar never answered as it started, because it was down. */
const late = async (ask: Omit<StartAsk, "source">): Promise<RuleText[]> => {
  if (TOLD.some((kind) => Copies.held(kind, ask.key))) return [];
  return of({ ...ask, source: HouseRule.isHeld(ask.key) ? "resume" : "clear" });
};

/** What a conversation is told as it starts: Sidecar's own rule, then the rules on its path, its agent and the profile, and what its chat held already. */
export const StartRules = { late, page };
