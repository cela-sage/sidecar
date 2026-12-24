import type { EngineInterface, Register } from "claude-code";

import { writtenStep } from "../conversation/live/register";
import { countedStep } from "../conversation/turn";

type On = Parameters<Register>[0];

const LEVEL = /^(low|medium|high|xhigh|max)$/;

export type EffortLevel = "low" | "medium" | "high" | "xhigh" | "max";

const isLevel = (value: unknown): value is EffortLevel => typeof value === "string" && LEVEL.test(value);

const keyOf = (id: string): string => `effort:${id}`;

// Function declarations, because the mod validator follows $ past an import into nothing else.
async function heldLevel($: EngineInterface): Promise<EffortLevel | undefined> {
  const held = await $.store.get(keyOf(await $.session.id()));
  return isLevel(held) ? held : undefined;
}

// A bare /effort in the terminal draws Claude Code's own dialog, whose pick a held level would silently override.
async function letGoOfLevel($: EngineInterface): Promise<void> {
  await $.store.delete(keyOf(await $.session.id()));
}

// /effort asks first on a model without per-message effort and saves a default, so a level is held here and turn.step sends it.
export async function answerEffort($: EngineInterface, args: string): Promise<string | undefined> {
  if (isLevel(args)) {
    await $.store.set(keyOf(await $.session.id()), args);
    return `Effort set to ${args} for this session only`;
  }
  if (args === "auto") {
    await letGoOfLevel($);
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
  });

  on("command.run", { command: "effort" }, async ($, e, next) => {
    const said = await answerEffort($, e.args);
    if (said) return { text: said };
    if (!e.args) await letGoOfLevel($);
    return next(e);
  });
};
