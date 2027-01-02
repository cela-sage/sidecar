import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Pace } from "../../../lib/pace.ts";
import { type Layer, type LayerLevel, Layers } from "../../../lib/rule/layers.ts";
import { Sidecar } from "../../../lib/sidecar/paths.ts";
import type { Seat } from "../../../shared/types/conversation/status.ts";
import type { Role } from "../../../shared/types/workstream/state.ts";
import { Moves } from "../conversation/list/move.ts";
import { Scripted } from "../conversation/row/scripted.ts";
import { LastTexts } from "../conversation/compact/last-texts.ts";
import { Choices } from "../person/choices.ts";
import { PersonLayer } from "../person/layer.ts";
import { Profile } from "../person/profile.ts";
import { Personality } from "../personality/index.ts";
import { OwnAgents } from "../team/own.ts";
import { SeatFiles } from "../team/seat-file.ts";
import { AboveRules } from "./above.ts";
import { CommandRules } from "./commands.ts";
import { Copies, type CopySeen, RuleKind } from "./copy.ts";
import { HouseRule } from "./house.ts";
import { type RulePage, RulePages, type RuleText } from "./page.ts";
import { ToolRules } from "./tools.ts";

export interface StartAsk {
  key: string;
  source: string;
}

export interface StartPageAsk extends StartAsk {
  page: number;
  pages: number;
}

// The CLI gives up at 25 s, so a spawn's first session waits at most 20 s of it for the draft.
const DRAFT_MS = 20_000;
const TEXTED: readonly Role[] = ["EA", "PL"];
const REPLAYS = new Set(["resume", "fork"]);
const CHANGING: Partial<Record<LayerLevel, string>> = {
  domain: "The rule of your domain",
  team: "The rule of your team",
};
// Claude Code runs the hook of every page at once, and the first one marked as read would change what the others hold.
const starts = Pace.kept<Promise<RulePage[]>>(10_000);

const layers = async ({ key, source, seat }: StartAsk & { seat: Seat }): Promise<Layer[]> => {
  await Personality.awaitOf(key, source === "startup" ? DRAFT_MS : 0);
  const ruled = await Layers.onPath(seat);
  const above = await AboveRules.layer(key, seat);
  return [...ruled, PersonLayer.of({ key, seat }), Profile.layer(), above].filter((one) => !!one);
};

const hashOf = (text: string): string => createHash("sha256").update(text).digest("hex");

const told = (kind: RuleKind, text: string): RuleText => ({ kind, hash: hashOf(text), text });

const toldIf = (kind: RuleKind, text?: string): RuleText[] => (text ? [told(kind, text)] : []);

const toldWithin = (kind: RuleKind, textIn: (chars?: number) => string | undefined): RuleText[] =>
  toldIf(kind, textIn()).map((one) => ({ ...one, within: textIn }));

const ruleOf = (layer: Layer): RuleText => told(`layer-${layer.level}`, Layers.blockOf(layer));

const roles = (): RuleText => told("roles", readFileSync(join(Sidecar.root(), "rules", "roles.md"), "utf8"));

const commands = (seat: Seat): RuleText => told("command-page", CommandRules.pageFor(seat));

const choices = (seat: Seat): RuleText[] => toldWithin("choices", (chars) => Choices.textOf(seat, chars));

const saidBefore = ({ key, source }: StartAsk): RuleText[] =>
  source === "startup" ? toldIf("said-before", Scripted.before(key)) : [];

// A summary tells what was said in other words, and the user goes on from their own.
const lastTexts = ({ key, source }: StartAsk, { role }: Seat): RuleText[] =>
  source === "compact" && TEXTED.includes(role) ? toldWithin("last-texts", (chars) => LastTexts.of(key, chars)) : [];

// A resume and a fork replay the copies the conversation holds, so they take only what it lacks or what changed since.
const isHeld = (key: string, { kind, hash }: CopySeen): boolean =>
  Moves.before(key).some((one) => (kind === HouseRule.KIND ? HouseRule.isHeld(one) : Copies.held(kind, one) === hash));

const of = async (ask: StartAsk): Promise<RuleText[]> => {
  const seat = await OwnAgents.seatOf(ask.key);
  const own = seat
    ? [commands(seat), ...(await layers({ ...ask, seat })).map(ruleOf), ...choices(seat), ...lastTexts(ask, seat)]
    : [];
  const rules = [HouseRule.current(), roles(), ...own, ...saidBefore(ask)];
  return REPLAYS.has(ask.source) ? rules.filter((one) => !isHeld(ask.key, one)) : rules;
};

// Only a conversation that holds an older copy hears of it, since a new one gets every rule at its start.
const changed = async (key: string): Promise<RuleText[]> => {
  const seat = await OwnAgents.seatOf(key);
  if (!seat) return [];
  const copies = Moves.before(key);
  const renewedOf = (name: string, { hash, kind, text }: RuleText): RuleText[] => {
    const held = copies.flatMap((one) => Copies.held(kind, one) ?? []);
    return held.length && !held.includes(hash) ? [{ hash, kind, text: Copies.renewed(name, text) }] : [];
  };
  const layered = (await Layers.onPath(seat)).flatMap((layer) => {
    const name = CHANGING[layer.level];
    return name ? renewedOf(name, ruleOf(layer)) : [];
  });
  const newOrRenewedOf = (name: string, rule: RuleText): RuleText[] =>
    copies.some((one) => Copies.held(rule.kind, one)) ? renewedOf(name, rule) : [rule];
  const above = await AboveRules.layer(key, seat);
  return [
    ...renewedOf("Sidecar's rule on who does what", roles()),
    ...newOrRenewedOf("The page of your commands", commands(seat)),
    ...layered,
    ...(above ? newOrRenewedOf("What the CLAUDE.md files above your project say", ruleOf(above)) : []),
  ];
};

/** Counts what a summary just filed as told, because the summary says it beside the copy from before. */
const summed = (key: string, seat: Seat): void => {
  for (const { hash, kind } of [ruleOf(PersonLayer.of({ key, seat })), ...choices(seat)])
    Copies.keep({ hash, key, kind });
};

const begin = async (ask: StartAsk): Promise<void> => {
  if (!REPLAYS.has(ask.source)) await ToolRules.keep(ask.key);
  SeatFiles.begin(ask);
};

const page = async ({ page: at, pages, ...ask }: StartPageAsk): Promise<RulePage | undefined> => {
  const all = await starts.of(`${ask.key} ${ask.source}`, async () => RulePages.pack(await of(ask), pages));
  return all[at - 1];
};

const late = async (key: string): Promise<RuleText[]> => {
  if (RuleKind.some((kind) => Copies.held(kind, key))) return [];
  return of({ key, source: HouseRule.isHeld(key) ? "resume" : "clear" });
};

export const StartRules = { begin, changed, late, page, summed };
