import { execFile } from "node:child_process";
import { SidecarConfig } from "../../../lib/sidecar/config.ts";
import { statSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import { promisify } from "node:util";
import { Refusal } from "../../../lib/sidecar/refusal.ts";
import { errorText } from "../../../lib/text.ts";
import type { Confirmed, OfflineStates, OpenWork } from "../../../shared/types/channel.ts";
import { ChannelNote } from "../../../shared/utils/channel-note.ts";
import { Notices } from "../../../shared/utils/notices.ts";
import { Titles } from "../../../shared/utils/titles.ts";
import { Desk } from "../desk/index.ts";
import { DockTabs } from "../dock/tabs.ts";
import { Background } from "../sessions/background.ts";
import { TurnBus } from "../sessions/busy.ts";
import { Faces } from "../sessions/faces.ts";
import { conversationOf, type ConversationTurn } from "../sessions/conversation.ts";
import { deliver } from "../sessions/inbox.ts";
import { jobs } from "../sessions/jobs.ts";
import { Lifecycle } from "../sessions/lifecycle.ts";
import { OpenQuestions } from "../sessions/questions.ts";
import { transcriptIndex } from "../sessions/transcripts.ts";
import { ShellRuns } from "../shell/runs.ts";
import { NoticeFeeds } from "../notices/index.ts";
import { TaskHistory } from "../tasks/history.ts";
import { Terminal } from "../terminal.ts";
import { ChannelFold } from "./fold.ts";
import type { Author } from "./reach.ts";
import { ChannelStore } from "./store.ts";
import { ChannelSync, type Synced } from "./sync.ts";

export interface ConfirmInput {
  given: string;
  author: Author;
  key: string;
}

const CAP_MS = 120_000;
const STARTS_MS = 30_000;
const POLL_MS = 250;
const WATCH_MS = 3000;
const GOES = ["IC", "SL"];

const run = promisify(execFile);

const holds = new Map<string, ConfirmInput>();
const kept = new Map<string, string>();
const going = new Set<string>();
const refusals = new Map<string, OpenWork[]>();
let watcher: ReturnType<typeof setInterval> | undefined;

const nameOf = (key: string): string => (key === "YOU" ? SidecarConfig.user() : (Faces.all().get(key)?.name ?? key));

const until = async (done: () => boolean, ms: number): Promise<boolean> => {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(POLL_MS)) if (done()) return true;
  return done();
};

const isAttached = async (key: string): Promise<boolean> => {
  if (DockTabs.list().some((tab) => tab.kind === "session" && tab.key === key)) return true;
  if (Terminal.state().held?.key === key) return true;
  const job = jobs().find((one) => one.key === key)?.job ?? key;
  const { stdout } = await run("ps", ["-axo", "command="]).catch(() => ({ stdout: "" }));
  return stdout.split("\n").some((line) => /\bclaude\b.*\battach\b/.test(line) && line.includes(job));
};

const openOf = (key: string, { file, folded, sessions }: Synced): OpenWork[] => {
  const title = sessions.find((one) => one.key === key)?.name;
  const asked = Desk.asks([file]).filter((one) => !!title && one.from === title);
  return [
    ...(TurnBus.snapshot()[key]?.doing ? [{ what: "A turn is running", opens: "chat" as const }] : []),
    ...ShellRuns.of(key)
      .filter((one) => one.state === "running" || one.state === "landing")
      .map((one) => ({ what: `\`${one.command}\` is running in its chat`, opens: "chat" as const, ref: one.id })),
    ...Background.tasksOf(key)
      .filter((one) => one.isRunning)
      .map((one) => ({
        what: `\`${one.description ?? one.command}\` is a background task that still runs`,
        opens: "tasks" as const,
        ref: one.id,
      })),
    ...Background.workflowsOf(key).live.map((one) => ({
      what: `${one.name ?? "A workflow"} is a workflow that still runs`,
      opens: "workflows" as const,
      ...(one.taskId ? { ref: one.taskId } : {}),
    })),
    ...OpenQuestions.open()
      .filter((one) => one.key === key)
      .map((one) => ({
        what: one.questions[0]?.tool ? "A permission waits for your answer" : "A question waits for your answer",
        opens: "card" as const,
        ref: one.ref,
      })),
    ...ChannelFold.raisedOf(folded).flatMap((post) => {
      const one = folded.posts.get(post);
      return one && one.by === key && !one.finished
        ? [{ what: `A raise waits for you in #${file.slug}`, opens: "post" as const, ref: post }]
        : [];
    }),
    ...asked.map((one) => ({ what: "An escalation waits for you", opens: "escalation" as const, ref: one.thread })),
  ];
};

const refusedOpen = (key: string, open: OpenWork[]): Confirmed => ({
  state: "refused",
  key,
  name: nameOf(key),
  open,
});

const lastWords = (by: string): string =>
  `${nameOf(by)} confirmed your report, so this is your last turn. Answer in one line and start nothing new. You go offline when this turn ends, and an @ wakes you later with what you know.`;

const stopped = async ({ given, author, key }: ConfirmInput): Promise<void> => {
  const { file } = ChannelSync.sync(given);
  const { done } = await ChannelSync.settled(
    [key],
    async (one) => void (await Lifecycle.kill(one)),
    (ended) => {
      ChannelStore.append(file.slug, { kind: "offline", keys: ended, by: author.by, confirmed: true });
      TaskHistory.append(file.slug, {
        at: new Date().toISOString(),
        who: author.who,
        ...(author.who === "YOU" ? {} : { from: Faces.all().get(author.by)?.name ?? author.by }),
        kind: "offline",
        name: nameOf(key),
      });
    },
  );
  if (done.length) {
    const raised = ChannelFold.raisedOf(ChannelSync.refold(file.slug)).flatMap((post) => {
      const one = ChannelSync.refold(file.slug).posts.get(post);
      return one?.by === key && one.finished ? [Notices.raiseId(post)] : [];
    });
    if (raised.length) NoticeFeeds.read(raised);
  }
  ChannelSync.changed(file.slug);
  if (!done.length) kept.set(key, "Claude Code did not accept the stop, so it stays online");
};

interface Mark {
  path: string;
  size: number;
}

const markOf = (key: string): Mark | undefined => {
  const ref = transcriptIndex().get(key);
  const stat = ref && statSync(ref.path, { throwIfNoEntry: false });
  return ref && stat ? { path: ref.path, size: stat.size } : undefined;
};

const letGo = async (input: ConfirmInput, mark: Mark | undefined): Promise<void> => {
  const { key } = input;
  kept.delete(key);
  if (!mark) return void kept.set(key, "It has no transcript to read, so it wasn't stopped");
  const heard = (): ConversationTurn[] => conversationOf({ key, path: mark.path, since: mark.size }).turns;
  if (!(await until(() => heard().some((turn) => turn.role === "assistant"), STARTS_MS)))
    return void kept.set(key, "It did not answer, so it wasn't stopped");
  if (!(await until(() => heard().some((turn) => turn.kind === "end"), CAP_MS)))
    return void kept.set(key, "It is still answering after 2 minutes, so it wasn't stopped");
  await until(() => !TurnBus.snapshot()[key]?.doing, STARTS_MS);
  const [open] = openOf(key, ChannelSync.sync(input.given));
  if (open) return void kept.set(key, `${open.what}, so it wasn't stopped`);
  await stopped(input);
};

const goes = (input: ConfirmInput, mark: Mark | undefined): void => {
  going.add(input.key);
  void letGo(input, mark)
    .catch((error: unknown) =>
      kept.set(input.key, `${errorText(error)}, so it wasn't stopped`),
    )
    .finally(() => going.delete(input.key));
};

const send = async (input: ConfirmInput): Promise<Mark | undefined | false> => {
  const { given, author, key } = input;
  const mark = markOf(key);
  const sent = await deliver({
    key,
    text: lastWords(author.by),
    slug: given,
    ...(author.by === "YOU" ? {} : { from: author.by }),
    isRelay: false,
    fromPlugin: ChannelNote.ORIGIN,
    canWake: false,
  });
  return sent.delivered ? mark : false;
};

const watch = (): void => {
  watcher ??= setInterval(() => {
    void (async () => {
      for (const [key, input] of holds) {
        if (await isAttached(key)) continue;
        holds.delete(key);
        const open = openOf(key, ChannelSync.sync(input.given));
        if (open.length) kept.set(key, `${open[0]?.what}, so it wasn't stopped`);
        else {
          const mark = await send(input);
          if (mark === false) kept.set(key, "Its inbox refused the confirmation");
          else goes(input, mark);
        }
      }
      if (!holds.size && watcher) {
        clearInterval(watcher);
        watcher = undefined;
      }
    })();
  }, WATCH_MS);
  watcher.unref();
};

const confirm = async (input: ConfirmInput): Promise<Confirmed> => {
  const { given, author, key } = input;
  const synced = ChannelSync.sync(given);
  const { file, folded, sessions } = synced;
  const target = sessions.find((one) => one.key === key);
  const name = nameOf(key);
  const role = target?.name ? Titles.parse(target.name)?.role : undefined;
  if (!target || !folded.joined.has(key)) throw new Refusal(`${name} is not a member of #${file.slug}`, 2);
  if (!role || !GOES.includes(role))
    throw new Refusal(
      `${name} stays online, because only an Individual Contributor or a Solution Lead goes offline this way`,
      2,
    );
  const lead = sessions.find((one) => one.key === author.by);
  const token = (title: string | undefined): string | undefined => (title ? Titles.parse(title)?.token : undefined);
  const leadTitle = lead?.name ? Titles.parse(lead.name) : undefined;
  const mayConfirm =
    author.who === "YOU" ||
    author.who === "EA" ||
    (author.who === "DL" && !!token(lead?.name) && token(lead?.name) === token(target.name)) ||
    (author.who === "AL" && !!leadTitle && Titles.belongsTo(leadTitle, file.slug));
  if (!mayConfirm)
    throw new Refusal(
      `only ${name}'s own Accountable Lead or Domain Lead, ${SidecarConfig.user()} or the Assistant confirms it, and you are none of them`,
      2,
    );
  if (target.presence !== "online") throw new Refusal(`${name} is already offline`, 2);
  const last = [...folded.posts.values()].findLast((one) => one.by === key);
  if (!last?.finished) throw new Refusal(`${name}'s last post in #${file.slug} is not a finished report`, 2);
  const open = openOf(key, synced);
  refusals.delete(key);
  if (open.length) {
    refusals.set(key, open);
    return refusedOpen(key, open);
  }
  if (await isAttached(key)) {
    holds.set(key, input);
    watch();
    return { state: "held", key, name };
  }
  kept.delete(key);
  const mark = await send(input);
  if (mark === false) throw new Refusal(`${name}'s inbox refused the confirmation, so nothing changed`, 2);
  goes(input, mark);
  return { state: "going", key, name };
};

const keep = (key: string): boolean => holds.delete(key);

const refuse = (key: string, reason: string): void => void kept.set(key, reason);

const states = (): OfflineStates => ({
  going: [...going],
  held: [...holds.keys()],
  kept: Object.fromEntries(kept),
  refused: Object.fromEntries(refusals),
});

export const ChannelOffline = { confirm, keep, refuse, states };
