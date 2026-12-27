import type { EngineInterface, Register, Timer } from "claude-code";

import { isAgent } from "./agent";
import { tellBroken } from "./broken";

type On = Parameters<Register>[0];

const CHECK_EVERY_MS = 3000;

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

// Claude Code never reruns a message that failed for want of a login and hands that turn no text, so the last ask waits here.
export const registerLogin = (on: On, api: string): void => {
  let asked: string | undefined;
  let failed: string | undefined;
  let waiting: Timer | undefined;

  const settle = (): boolean => {
    const was = !!waiting;
    waiting?.cancel();
    waiting = undefined;
    failed = undefined;
    return was;
  };

  on("prompt.submit", { text: /\S/ }, async ($, e, next) => {
    if (!e.command && !e.isMeta) asked = e.text;
    return next(e);
  }).catch(($, _e, next) => tellBroken($, { api, hook: "prompt.submit", next }));

  on("turn.complete", { reason: "error" }, async ($, e, next) => {
    if (e.agentId || !asked || (await isSignedIn($)) || !(await isAgent($, api))) return next(e);
    failed = asked;
    void tell($, { api, method: "POST" });
    waiting ??= $.clock.every(CHECK_EVERY_MS, () => {
      void (async () => {
        const isIn = await isSignedIn($);
        const ask = failed;
        if (!waiting) return;
        if (!isIn) return tell($, { api, method: "POST" });
        settle();
        void tell($, { api, method: "DELETE" });
        if (ask) await $.prompt.submit({ text: ask, asUser: true });
      })();
    });
    return next(e);
  }).catch(($, _e, next) => tellBroken($, { api, hook: "turn.complete", next }));

  on("turn.complete", { reason: "answer" }, async ($, e, next) => {
    if (!e.agentId && settle()) void tell($, { api, method: "DELETE" });
    return next(e);
  }).catch(($, _e, next) => tellBroken($, { api, hook: "turn.complete", next }));
};
