import type { EngineInterface, Register } from "claude-code";

import { tellBroken } from "../broken";
import { Control, type EffortLevel } from "../conversation/control";
import { writtenStep } from "../conversation/live/register";
import { countedStep } from "../conversation/turn";

type On = Parameters<Register>[0];

interface Levels {
  own?: EffortLevel;
  seat?: EffortLevel;
}

const ownKey = (id: string): string => `effort:${id}`;
const seatKey = (id: string): string => `seat-effort:${id}`;

interface Cleared {
  from: string;
  levels: Levels;
}

let cleared: Cleared | undefined;

// Function declarations, because the mod validator follows $ past an import into nothing else.
async function levelsOf($: EngineInterface, id: string): Promise<Levels> {
  const [own, seat] = await Promise.all([$.store.get(ownKey(id)), $.store.get(seatKey(id))]);
  return { ...(Control.isLevel(own) ? { own } : {}), ...(Control.isLevel(seat) ? { seat } : {}) };
}

// A clear goes on under a new id that no event names, so the first to ask under it takes the levels along.
async function heldId($: EngineInterface): Promise<string> {
  const id = await $.session.id();
  if (!cleared || cleared.from === id) return id;
  const { own, seat } = cleared.levels;
  if (own) await $.store.set(ownKey(id), own);
  if (seat) await $.store.set(seatKey(id), seat);
  cleared = undefined;
  return id;
}

// The user's own pick wins over what a lead or a raise set.
async function heldLevel($: EngineInterface): Promise<EffortLevel | undefined> {
  const { own, seat } = await levelsOf($, await heldId($));
  return own ?? seat;
}

// A bare /effort in the terminal draws Claude Code's own dialog, whose pick a held level would silently override.
async function letGoOfLevels($: EngineInterface): Promise<void> {
  const id = await heldId($);
  await $.store.delete(ownKey(id));
  await $.store.delete(seatKey(id));
}

/** The level a lead or a raise sets, which the user's own pick wins over. */
export async function holdSeatLevel($: EngineInterface, level: EffortLevel | "auto"): Promise<void> {
  const key = seatKey(await heldId($));
  await (level === "auto" ? $.store.delete(key) : $.store.set(key, level));
}

/** The level the user picked for this conversation, in Sidecar's menu or with /effort. */
export async function holdOwnLevel($: EngineInterface, level: EffortLevel | "auto"): Promise<void> {
  if (level === "auto") await letGoOfLevels($);
  else await $.store.set(ownKey(await heldId($)), level);
}

// /effort asks first on a model without per-message effort and saves a default, so a level is held here and turn.step sends it.
export async function answerEffort($: EngineInterface, args: string): Promise<string | undefined> {
  if (Control.isLevel(args)) {
    await holdOwnLevel($, args);
    return `Effort set to ${args} for this session only`;
  }
  if (args === "auto") {
    await holdOwnLevel($, args);
    return "Effort back to your default for this session";
  }
  const held = args === "status" ? await heldLevel($) : undefined;
  return held ? `Effort level: ${held}, for this session only` : undefined;
}

// A subagent keeps its own level, and a model without effort carries none to rewrite.
export const registerEffort = (on: On, api: string): void => {
  on("turn.step", async function* ($, e, next) {
    const level = e.effort && !e.agentId ? await heldLevel($) : undefined;
    const step = level ? { ...e, effort: level } : e;
    yield* countedStep($, {
      api,
      turnId: e.turnId,
      agentId: e.agentId,
      chunks: writtenStep($, { api, step, chunks: next(step) }),
    });
  }).catch(async function* ($, e, next) {
    void tellBroken($, { api, hook: "turn.step", next });
    yield* next(e);
  });

  on("command.run", { command: "effort" }, async ($, e, next) => {
    const said = await answerEffort($, e.args);
    if (said) return { text: said };
    if (!e.args) await letGoOfLevels($);
    return next(e);
  }).catch(($, _e, next) => tellBroken($, { api, hook: "command.run", next }));

  on("session.end", { reason: "clear" }, async ($, e, next) => {
    cleared = { from: e.sessionId, levels: await levelsOf($, e.sessionId) };
    return next(e);
  }).catch(($, _e, next) => tellBroken($, { api, hook: "session.end", next }));
};
