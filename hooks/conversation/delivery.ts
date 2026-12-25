import { atom, read, update } from "claude-code";

import type { EngineInterface, Register } from "claude-code";

import { tellBroken } from "../broken";
import type { SentAnswer } from "../../shared/types/conversation/sent";

import { answerOf } from "../command/answer";
import { retryBlocked } from "../permission/blocked";
import { Commands } from "../command/list";
import { Control } from "./control";
import { holdOwnLevel, holdSeatLevel } from "../model/effort";
import { whilePicking } from "../pick";
import { Relay } from "./relay";
import { appendLive, arriveLive } from "./live/register";
import { registerWords, spent, submitWords } from "./words";
import { sentOf } from "./sent";
import { tellUsage } from "../usage";
import { stopTurn } from "../review";
import { actOnMcp, stopTask, tellMcpTools } from "../command/sheet";
import { landShell, readyShell } from "../shell";
import { tell } from "../tell";

type On = Parameters<Register>[0];

// Held by the host rather than the module, since a reload between a delivery and its row resets module variables.
const relayed = atom({ plugin: "sidecar", key: "relayed" }, []);
const lastRelay = atom({ plugin: "sidecar", key: "lastRelay" }, { text: "", at: 0 });

const DROPPED = "Dropped a peer message";
// Claude Code drops a sender's words that repeat the ones before within half a minute, and names only the first drop of a run.
const REPEAT_MS = 30_000;
const DROP_NOTICE_MS = 50;

let drops = 0;

const tellVerdict = async ($: EngineInterface, { api, args }: { api: string; args: string }): Promise<void> => {
  const [, id, command = ""] = /^(\S+) ([\s\S]*)$/.exec(args) ?? [];
  const verdict = await $.tool.check({ tool: "Bash", input: { command } }).catch(() => undefined);
  await tell($, { api, path: "answer", body: { id, ...verdict } });
};

type ConfigSet = Parameters<EngineInterface["config"]["set"]>[0];

const isConfigSet = (value: unknown): value is ConfigSet => !!value && typeof value === "object";

const tellConfig = async (
  $: EngineInterface,
  { api, name, args }: { api: string; name: string; args: string },
): Promise<void> => {
  const [, id, body = ""] = /^(\S+) ?([\s\S]*)$/.exec(args) ?? [];
  const list = async () => ({ rows: Commands.configRows(await $.config.list()) });
  const change = (): ReturnType<EngineInterface["config"]["set"]> => {
    const parsed: unknown = JSON.parse(body);
    if (!isConfigSet(parsed)) return Promise.reject(new Error("It did not change"));
    return $.config.set(parsed);
  };
  const answer = await (name === Commands.CONFIG_LIST ? list() : change()).catch((error: unknown) => ({
    deny: error instanceof Error ? error.message : "It did not change",
  }));
  await tell($, { api, path: "answer", body: { id, ...answer } });
};

const tellCommands = async ($: EngineInterface, api: string): Promise<void> =>
  tell($, { api, path: "commands", body: Commands.describe(await $.command.list()) });

// A delivery from Sidecar lands as the user's own words, or runs here as Stop, a model or a Review button Claude never sees.
export const registerDelivery = (on: On, api: string): void => {
  registerWords(on, api);
  on("session.receive", async ($, e, next) => {
    const body = Relay.unwrap(e.text);
    if (!body) {
      arriveLive({ at: await $.clock.now(), text: e.text });
      return next(e);
    }
    const sent = await sentOf($, { api, text: body }).catch((): SentAnswer => ({ isSent: false }));
    const control = Control.parse(body);
    if (!sent.isSent)
      return control ? { consumed: "sidecar control Sidecar did not send" } : next({ ...e, text: body });
    if (control?.do === "stop") {
      await stopTurn($);
      return { consumed: "sidecar stop" };
    }
    if (control?.do === "model") {
      void whilePicking($, { api, run: () => $.command.run({ command: "model", args: control.model }) }).catch(() =>
        $.ui.toast(`Sidecar could not switch to ${control.model}`),
      );
      return { consumed: "sidecar model" };
    }
    if (control?.do === "effort") {
      if (control.isOwn) await holdOwnLevel($, control.level);
      else await holdSeatLevel($, control.level);
      return { consumed: "sidecar effort" };
    }
    if (control?.do === "command") {
      const { name, args } = control;
      if (name === Commands.RULE_CHECK) {
        void tellVerdict($, { api, args }).catch(() => undefined);
        return { consumed: "sidecar rule check" };
      }
      if (name === Commands.CONFIG_LIST || name === Commands.CONFIG_SET) {
        void tellConfig($, { api, name, args }).catch(() => undefined);
        return { consumed: "sidecar config" };
      }
      if (name === Commands.MCP_TOOLS || name === Commands.MCP_ACT) {
        void (name === Commands.MCP_TOOLS ? tellMcpTools($, { api, args }) : actOnMcp($, { api, args })).catch(
          () => undefined,
        );
        return { consumed: "sidecar mcp" };
      }
      if (name === Commands.TASK_STOP) {
        void stopTask($, { api, args }).catch(() => undefined);
        return { consumed: "sidecar task stop" };
      }
      if (name === Commands.BLOCKED_RETRY) {
        void retryBlocked($, { api, words: args }).catch(() => undefined);
        return { consumed: "sidecar blocked retry" };
      }
      if (name === Commands.SHELL_READY || name === Commands.SHELL_LAND) {
        void (name === Commands.SHELL_READY ? readyShell($, { api, args }) : landShell($, { api, args })).catch(
          () => undefined,
        );
        return { consumed: "sidecar shell" };
      }
      const print = async (rows: string[]): Promise<void> => {
        for (const text of rows) await appendLive($, { api, text });
      };
      const run = async (): Promise<unknown> => {
        const said = await answerOf($, { api, name, args });
        return said ? print(Commands.printed({ name, args, text: said })) : $.command.run({ command: name, args });
      };
      void (Commands.isPick(name, args) ? whilePicking($, { api, run }) : run())
        .catch((error: unknown) => print(Commands.notRun({ name, args, error })))
        .catch(() => $.ui.toast(`Sidecar could not run /${name}`));
      return { consumed: "sidecar command" };
    }
    if (control?.do === "tell") {
      await $.session.append({ message: { type: "user", content: [{ type: "text", text: control.text }] } });
      return { consumed: "sidecar tell" };
    }
    if (control?.do === "commands") {
      await tellCommands($, api);
      return { consumed: "sidecar commands" };
    }
    if (control?.do === "breakdown") {
      await tellUsage($, { api, breakdown: true, summary: control.summary });
      return { consumed: "sidecar breakdown" };
    }
    const plugin = e.origin.kind === "peer" ? e.origin.plugin : undefined;
    const landed = { text: body, ...(plugin ? { plugin } : {}) };
    if (sent.isHis) void tell($, { api, path: "landed", body: landed }).catch(() => undefined);
    if (sent.isHis && (await submitWords($, { api, text: body, isNote: sent.isNote })))
      return { consumed: "sidecar words of the user" };
    const last = await read($, lastRelay);
    const at = await $.clock.now();
    const isRepeat = last.text === body && at - last.at < REPEAT_MS;
    const dropsBefore = drops;
    if (!isRepeat) await update($, lastRelay, () => ({ text: body, at }));
    await update($, relayed, (list) => [...list, body]);
    if (!isRepeat) arriveLive({ at, text: body });
    const queued = await next({ ...e, text: body });
    $.clock.after(DROP_NOTICE_MS, () => {
      const isDropped = isRepeat || drops > dropsBefore;
      if (isDropped) void update($, relayed, spent(body));
      if (!sent.isHis) void tell($, { api, path: "landed", body: { ...landed, isDropped } }).catch(() => undefined);
    });
    return queued;
  }).catch(($, _e, next) => tellBroken($, { api, hook: "session.receive", next }));

  on("session.append", { door: "notice" }, async ($, e, next) => {
    const [block] = e.message.content;
    if (typeof block?.text === "string" && block.text.startsWith(DROPPED)) drops += 1;
    return next(e);
  }).catch(($, _e, next) => tellBroken($, { api, hook: "session.append", next }));

  on("session.append", { door: "prompt", origin: { kind: "peer" } }, async ($, e, next) => {
    const [block, ...rest] = e.message.content;
    const text = block?.type === "text" && !rest.length ? block.text : undefined;
    const body = typeof text === "string" ? Relay.unframe(text) : undefined;
    if (!body || !(await read($, relayed)).includes(body)) return next(e);
    await update($, relayed, spent(body));
    return next({ ...e, message: { ...e.message, content: [{ type: "text", text: body }] } });
  }).catch(($, _e, next) => tellBroken($, { api, hook: "session.append", next }));

  on("session.append", { door: "delivery", origin: { kind: "peer" } }, async ($, e, next) => {
    const [block, ...rest] = e.message.content;
    const text = block?.type === "text" && !rest.length ? block.text : undefined;
    const words = typeof text === "string" ? Relay.unframeMidTurn(text) : undefined;
    const kept = words ? (await read($, relayed)).find((one) => Relay.asFramed(one) === words) : undefined;
    if (kept) await update($, relayed, spent(kept));
    return next(e);
  }).catch(($, _e, next) => tellBroken($, { api, hook: "session.append", next }));
};
