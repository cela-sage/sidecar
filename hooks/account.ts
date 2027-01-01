import type { EngineInterface, PromptOrigin, Register, Timer } from "claude-code";

import { isAgent } from "./agent";
import { tellBroken } from "./broken";
import { SignedRelay } from "../shared/utils/conversation/relay";

type On = Parameters<Register>[0];

const CHECK_EVERY_MS = 3000;
const KEPT = 20;

// Nothing in it is the user's, so it lets the agent go on and approves nothing.
const AGAIN = SignedRelay.format({
  by: SignedRelay.SIDECAR,
  words:
    "The login is back. The turn before this note stopped because there was none, so go on from where it stopped. The message it was about is still from whoever wrote it, and what you did already stays done, so do nothing twice.",
});

interface Asked {
  text: string;
  isHis: boolean;
}

interface Turn {
  asked?: Asked;
  hasRun: boolean;
}

let heard: Asked[] = [];
let turn: Turn | undefined;
let again: string | undefined;
let waiting: Timer | undefined;

/** The turn that starts, which the message with these words began. */
export const beginAsked = (text: string): void => {
  const at = heard.findLastIndex((one) => one.text === text);
  turn = { asked: heard[at], hasRun: false };
  heard = heard.slice(at + 1);
};

/** Something the agent did in this turn, which the same words sent again would do a second time. */
export const ranInTurn = (): void => {
  if (turn) turn.hasRun = true;
};

const isHis = (origin: PromptOrigin): boolean => {
  if (origin.kind === "plugin") return origin.name === "sidecar" && !!origin.asUser;
  return origin.kind === "composer" || origin.kind === "bridge";
};

const isSignedIn = async ($: EngineInterface): Promise<boolean> => {
  try {
    return Boolean(await $.session.authorize());
  } catch {
    return true;
  }
};

const tell = async ($: EngineInterface, { api, method }: { api: string; method: "POST" | "DELETE" }): Promise<void> => {
  let key: string | undefined;
  try {
    key = (await $.session.id()).slice(0, 8);
  } catch {
    key = undefined;
  }
  if (key) await $.http.fetch(`${api}/api/logins/${key}`, { method }).catch(() => undefined);
};

async function settle($: EngineInterface, api: string): Promise<void> {
  if (!waiting) return;
  waiting.cancel();
  waiting = undefined;
  again = undefined;
  await tell($, { api, method: "DELETE" });
}

async function goOn($: EngineInterface, api: string): Promise<void> {
  if (!(await isSignedIn($))) return tell($, { api, method: "POST" });
  if (!waiting || turn) return;
  const text = again;
  void settle($, api);
  await $.prompt.submit(text ? { text, asUser: true } : { text: AGAIN });
}

// Claude Code never goes on with a turn that failed for want of a login, so what it needs for that waits here.
export const registerLogin = (on: On, api: string): void => {
  on("prompt.submit", { text: /\S/ }, async ($, e, next) => {
    heard = [...heard, { text: e.text, isHis: isHis(e.origin) && !e.command && !e.isMeta }].slice(-KEPT);
    return next(e);
  }).catch(($, _e, next) => tellBroken($, { api, hook: "prompt.submit", next }));

  on("turn.complete", { reason: "error" }, async ($, e, next) => {
    if (e.agentId) return next(e);
    const { asked, hasRun } = turn ?? { hasRun: false };
    turn = undefined;
    if (await isSignedIn($)) void settle($, api);
    else if (await isAgent($, api)) {
      if (asked?.isHis) again = hasRun ? undefined : asked.text;
      void tell($, { api, method: "POST" });
      waiting ??= $.clock.every(
        CHECK_EVERY_MS,
        () => void goOn($, api).catch(() => $.ui.toast("Sidecar could not go on after the login, so write again")),
      );
    }
    return next(e);
  }).catch(($, _e, next) => tellBroken($, { api, hook: "turn.complete", next }));

  on("turn.complete", { reason: /answer|aborted|refusal/ }, async ($, e, next) => {
    if (!e.agentId) {
      turn = undefined;
      void settle($, api);
    }
    return next(e);
  }).catch(($, _e, next) => tellBroken($, { api, hook: "turn.complete", next }));
};
