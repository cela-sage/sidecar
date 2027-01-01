import type { EngineInterface, Register } from "claude-code";

import { isAgent, isAgentOnceHeard } from "./agent";
import { tellBroken } from "./broken";
import { openPoll, registerAsks } from "./question/register";
import { offerChannel, registerChannel } from "./channel";
import { Commands } from "./command/list";
import { tellRules } from "./copy-note";
import { registerDelivery } from "./conversation/delivery";
import { beginLive, registerLive } from "./conversation/live/register";
import { registerEffort } from "./model/effort";
import { offerMessage, registerMessage, TYPED } from "./message";
import { forward } from "./forward";
import { registerLogin } from "./account";
import { learnLoad, registerLoad } from "./load";
import { registerAllow } from "./permission/allow";
import { registerPick } from "./pick";
import { owe } from "./conversation/owed";
import { registerPlan } from "./conversation/plan";
import { registerUsage, tellUsage } from "./usage";
import { registerReview, startReview } from "./review";
import { tellRunning } from "./conversation/running";
import { registerSubagents } from "./conversation/subagents";
import { offerTools, registerTools } from "./tool";
import { SignedRelay } from "../shared/utils/conversation/relay";
import type { AgentTurn } from "../types";

// Each call takes the live session id, since a /clear moves the process to a new one without a session.start.
interface Sidecar {
  point: (id: string) => Promise<void>;
  hear: (heard: { kind: "turn" | "message"; text: string; sessionId: string }) => Promise<unknown>;
  turned: (turn: AgentTurn, id: string) => Promise<void>;
}

// A burst of keys points once, and a keystroke never waits on the network.
const POINT_EVERY_MS = 2000;
const REPORT_AGAIN_MS = 15_000;
const HEARD_WAIT_MS = 30_000;

let sidecar: Sidecar | undefined;
let pointed = 0;

// The server delivers to a process only once its mod has reported, so a first report the server missed while down goes again.
const reportUntilHeard = async ($: EngineInterface, api: string): Promise<void> => {
  const id = await $.session.id();
  const body = JSON.stringify(Commands.describe(await $.command.list()));
  const send = () =>
    $.http
      .fetch(`${api}/api/sessions/${id.slice(0, 8)}/commands`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body,
      })
      .catch(() => undefined);
  while (!(await send())) await $.clock.sleep(REPORT_AGAIN_MS);
};

interface Begin {
  api: string;
  cwd: string;
  isInteractive: boolean;
}

async function begin($: EngineInterface, { api, cwd, isInteractive }: Begin): Promise<void> {
  sidecar = {
    point: async (id) => {
      await $.http
        .fetch(`${api}/api/follow`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ key: id.slice(0, 8) }),
        })
        .catch(() => undefined);
    },
    hear: ({ kind, text, sessionId }) =>
      forward($, { api, path: "lane/heard", body: { session: sessionId, kind, text }, waitMs: HEARD_WAIT_MS }),
    turned: async (turn, id) => {
      await $.http
        .fetch(`${api}/api/sessions/${id.slice(0, 8)}/agents`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(turn),
        })
        .catch(() => undefined);
    },
  };
  void beginLive($, api).catch(() => undefined);
  openPoll($, api);
  startReview(cwd);
  if (!isInteractive) return;
  await learnLoad($, api).catch(() => undefined);
  await offerMessage($).catch(() => undefined);
  await offerChannel($).catch(() => undefined);
  await offerTools($, api).catch(() => undefined);
  void tellRunning($, { api, turn: false, compact: false }).catch(() => undefined);
  void reportUntilHeard($, api).catch(() => undefined);
  void tellUsage($, { api }).catch(() => undefined);
}

async function beginOnceHeard($: EngineInterface, asked: Begin): Promise<void> {
  if (await isAgentOnceHeard($, asked.api)) await begin($, asked);
}

// Chrome reads the named *.localhost; the mod's own calls take bare localhost, the loopback host it is known to reach.
const loopbackOf = (url: string): string => url.replace(/^(https?:\/\/)[^/:]+\.localhost\b/, "$1localhost");

// A handover starts a conversation as its first prompt, which reads as typed here, so its signature says it is not the user's.
export const register: Register = (on, options) => {
  const api = loopbackOf(String(options.url ?? "http://sidecar.localhost:4747").replace(/\/$/, ""));
  registerReview(on, {
    api,
    answered: async (id, answer) => sidecar?.hear({ kind: "turn", text: answer, sessionId: id }),
    turned: async (id, turn) => sidecar?.turned(turn, id),
  });
  registerLogin(on, api);

  on("session.start", async ($, e, next) => {
    const begun = { api, cwd: e.cwd, isInteractive: e.isInteractive };
    if (await isAgent($, api)) await begin($, begun);
    else void beginOnceHeard($, begun).catch(() => undefined);
    return next(e);
  }).catch(($, _e, next) => tellBroken($, { api, hook: "session.start", next }));

  registerUsage(on, api);

  on("session.end", async ($, e, next) => {
    if (e.reason === "clear" && (await isAgent($, api)))
      await $.http
        .fetch(`${api}/api/sessions/${e.sessionId.slice(0, 8)}/clearing`, { method: "POST" })
        .catch(() => undefined);
    return next(e);
  }).catch(($, _e, next) => tellBroken($, { api, hook: "session.end", next }));

  registerPick(on, api);
  registerDelivery(on, api);

  on("prompt.submit", async ($, e, next) => {
    await tellRules($, api).catch(() => undefined);
    const isTyped = e.origin.kind === "composer" || e.origin.kind === "bridge";
    if (isTyped && SignedRelay.parse(e.text)) {
      await owe($, { api, text: e.text, isNote: false, isHandover: true }).catch(() => undefined);
      return next(e);
    }
    if (sidecar && isTyped && !e.command && !e.isMeta && e.text.trim()) {
      const { hear } = sidecar;
      void hear({ kind: "message", text: e.text, sessionId: await $.session.id() });
      return next({ ...e, context: [...(e.context ?? []), TYPED] });
    }
    return next(e);
  }).catch(($, _e, next) => tellBroken($, { api, hook: "prompt.submit", next }));

  registerAsks(on, api);
  registerPlan(on, api);
  registerAllow(on, api);
  registerMessage(on, api);
  registerChannel(on, api);
  registerTools(on, api);
  registerLoad(on, api);
  registerEffort(on, api);
  registerSubagents(on, api);
  registerLive(on, api);

  on("prompt.edit", async ($, e, next) => {
    const now = await $.clock.now();
    if (sidecar && now - pointed >= POINT_EVERY_MS) {
      pointed = now;
      const { point } = sidecar;
      void point(await $.session.id());
    }
    return next(e);
  }).catch(($, _e, next) => tellBroken($, { api, hook: "prompt.edit", next }));
};
