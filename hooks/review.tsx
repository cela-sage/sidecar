import { atom, read, update } from "claude-code";
import type { EngineInterface, Register } from "claude-code";

import type { AgentTurn } from "../types";
import { settleBlocked } from "./permission/blocked";
import { settleOwed } from "./conversation/owed";
import { settleWords } from "./conversation/words";
import { forward } from "./forward";
import { tellRunning } from "./conversation/running";
import { endLive } from "./conversation/live/register";
import { markSeen } from "./conversation/seen";
import { flushShells } from "./shell";
import { endsOnMessage } from "./message";
import { closeTurn, openTurn } from "./conversation/turn";

export interface ReviewHooks {
  api: string;
  answered: (sessionId: string, answer: string) => Promise<unknown>;
  turned: (sessionId: string, turn: AgentTurn) => Promise<unknown>;
}

interface Reviewed {
  consumed: boolean;
  tells: string[];
  toasts: string[];
}

// The server keeps the review, so an edit waits on a server that is down only this long before it runs unreviewed.
const REVIEW_WAIT_MS = 2000;

// A plugin hooks each event once, so the main loop's turn id reaches Sidecar's Stop through here, held by the host so a reload keeps it.
const runningTurn = atom({ plugin: "sidecar", key: "running" }, {});

let cwd = "";

export async function stopTurn($: EngineInterface): Promise<void> {
  const { turnId } = await read($, runningTurn);
  if (turnId) await $.turn.abort({ turnId }).catch(() => undefined);
}

// Bookkeeping must never fail the edit itself, so a broken baseline only costs the review.
const quietly = (work: Promise<unknown>): Promise<unknown> => work.catch(() => undefined);

const isTexts = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((one) => typeof one === "string");

const reviewedOf = (text?: string): Reviewed | undefined => {
  try {
    const said: unknown = JSON.parse(text ?? "");
    if (typeof said !== "object" || !said || !("consumed" in said) || !("tells" in said) || !("toasts" in said))
      return undefined;
    const { consumed, tells, toasts } = said;
    return typeof consumed === "boolean" && isTexts(tells) && isTexts(toasts) ? { consumed, tells, toasts } : undefined;
  } catch {
    return undefined;
  }
};

async function review(
  $: EngineInterface,
  { api, step }: { api: string; step: Record<string, unknown> },
): Promise<Reviewed | undefined> {
  const body = { session: await $.session.id(), cwd, step };
  const reply = reviewedOf(await forward($, { api, path: "review", body, waitMs: REVIEW_WAIT_MS }));
  for (const text of reply?.tells ?? [])
    await $.session.append({ message: { type: "user", content: [{ type: "text", text }] } });
  for (const text of reply?.toasts ?? []) $.ui.toast(text);
  return reply;
}

async function around<T>(
  $: EngineInterface,
  { api, path, run }: { api: string; path: string; run: () => Promise<T> },
): Promise<T> {
  await quietly(review($, { api, step: { event: "baseline", path } }));
  const ran = await run();
  await quietly(review($, { api, step: { event: "touched", path } }));
  return ran;
}

export const startReview = (at: string): void => {
  cwd = at;
};

// One hooks module per plugin, so register.tsx hands its `on` over, and turn.complete says how a subagent ended since the agent list already dropped it.
export const registerReview = (on: Parameters<Register>[0], { api, answered, turned }: ReviewHooks): void => {
  on("turn.start", async ($, e, next) => {
    const { agentId } = e;
    const sessionId = $.session.id();
    if (!agentId) {
      await update($, runningTurn, () => ({ turnId: e.turnId }));
      void quietly(tellRunning($, { api, turn: true }));
    } else void quietly((async () => turned(await sessionId, { id: agentId, state: "working" }))());
    if (!agentId) await quietly(openTurn($, { api, turnId: e.turnId }));
    await quietly(review($, { api, step: { event: "turn" } }));
    await quietly(markSeen($));
    return next(e);
  });

  on("turn.complete", async ($, e, next) => {
    const { agentId } = e;
    const sessionId = $.session.id();
    const state = e.reason === "aborted" ? "offline" : "idle";
    if (!agentId) {
      void quietly(tellRunning($, { api, turn: false }));
      await update($, runningTurn, () => ({}));
      await quietly(settleOwed($));
    } else void quietly((async () => turned(await sessionId, { id: agentId, state }))());
    await quietly(review($, { api, step: { event: "recheck" } }));
    const isSaid = !agentId && endsOnMessage();
    if (!agentId && !isSaid && e.reason === "answer" && e.answer.trim())
      void quietly((async () => answered(await sessionId, e.answer))());
    const done = await next(e);
    if (!agentId) void quietly(endLive($, api));
    void quietly(closeTurn($, { api, turnId: e.turnId, agentId: e.agentId }));
    if (!agentId) void quietly(flushShells($, api));
    if (!agentId) void quietly(settleBlocked($, api));
    if (!agentId) void quietly(settleWords($));
    return done;
  });

  on("tool.call", { tool: "Edit" }, ($, e, next) => around($, { api, path: e.file_path, run: () => next(e) })).catch(
    ($, e, next) => next(e),
  );

  on("tool.call", { tool: "Write" }, ($, e, next) => around($, { api, path: e.file_path, run: () => next(e) })).catch(
    ($, e, next) => next(e),
  );

  on("tool.call", { tool: "NotebookEdit" }, ($, e, next) =>
    around($, { api, path: e.notebook_path, run: () => next(e) }),
  ).catch(($, e, next) => next(e));

  on("tool.call", { tool: "Bash" }, async ($, e, next) => {
    const ran = await next(e);
    const files = ran.isError || ran.deny ? undefined : ran.result?.bashEditDiff?.files;
    if (!files?.length) return ran;
    const step = { event: "patch", files: files.map((file) => ({ path: file.filePath, hunks: file.hunks })) };
    await quietly(review($, { api, step }));
    return ran;
  }).catch(($, e, next) => next(e));
};

// Sidecar's Review buttons arrive as relayed messages; running them here keeps them out of the conversation.
export async function receiveReview(
  $: EngineInterface,
  { api, text }: { api: string; text: string },
): Promise<boolean> {
  const body = text.trim();
  if (!body.startsWith("{")) return false;
  let action: unknown;
  try {
    action = JSON.parse(body);
  } catch {
    return false;
  }
  const reply = await review($, { api, step: { event: "act", action } }).catch(() => undefined);
  return !!reply?.consumed;
}
