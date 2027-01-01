import * as Events from "../../db/events.ts";
import { Pace } from "../../../lib/pace.ts";
import { SidecarConfig } from "../../../lib/config.ts";
import { Refusal } from "../../../lib/refusal.ts";
import { errorText } from "../../../lib/text.ts";
import type { Confirmed, OfflineStates, OpenWork } from "../../../shared/types/channel.ts";
import { EventSweep } from "../event/sweep.ts";
import { ChannelNote } from "../../../shared/utils/channel/note.ts";
import { Notices } from "../../../shared/utils/notice.ts";
import { Seated } from "../../../shared/utils/seated.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Desk } from "../desk/index.ts";
import { DockTabs } from "../dock/index.ts";
import { Background } from "../conversation/process/background.ts";
import { TurnBus } from "../conversation/turn/bus.ts";
import { Compaction } from "../conversation/turn/compaction.ts";
import { Faces } from "../conversation/list/avatar.ts";
import type { ConversationTurn } from "../conversation/turn/chat.ts";
import { LiveTurns } from "../conversation/turn/live.ts";
import { deliver } from "../conversation/reach/inbox.ts";
import { jobOf } from "../conversation/list/jobs.ts";
import { Lifecycle } from "../conversation/process/lifecycle.ts";
import { OpenQuestions } from "../question/open.ts";
import { ShellRuns } from "../shell/runs.ts";
import { NoticeFeeds } from "../notice/index.ts";
import { Efforts } from "../team/efforts.ts";
import { TaskHistory } from "../workstream/history.ts";
import { RoomView } from "./view.ts";
import type { Author } from "./reach.ts";
import { ChannelStore } from "./store.ts";
import { ChannelSync, type Synced } from "./sync.ts";
import { Processes } from "../../../lib/processes.ts";

export interface ConfirmInput {
  given: string;
  author: Author;
  key: string;
}

type Leave =
  | { kind: "going" }
  | { kind: "held"; input: ConfirmInput }
  | { kind: "kept"; why: string }
  | { kind: "refused"; open: OpenWork[] };

const CAP_MS = 120_000;
const STARTS_MS = 30_000;
const POLL_MS = 250;

const book = new Map<string, Leave>();

const changed = (): void => Events.publish({ topic: "offline.changed", data: {} });

const put = (key: string, now: Leave): void => {
  book.set(key, now);
  changed();
};

const drop = (key: string): boolean => {
  const isDropped = book.delete(key);
  if (isDropped) changed();
  return isDropped;
};

const held = (): [string, ConfirmInput][] =>
  [...book].flatMap(([key, one]): [string, ConfirmInput][] => (one.kind === "held" ? [[key, one.input]] : []));

const isHeld = (key: string): boolean => book.get(key)?.kind === "held";

const states = (): OfflineStates => {
  const now: OfflineStates = { going: [], held: [], kept: {}, refused: {} };
  for (const [key, one] of book) {
    if (one.kind === "kept") now.kept[key] = one.why;
    else if (one.kind === "refused") now.refused[key] = one.open;
    else now[one.kind].push(key);
  }
  return now;
};

const nameOf = (key: string): string => (key === "YOU" ? SidecarConfig.user() : Faces.nameOf(key));

const waitFor = async (done: () => boolean, within: number): Promise<boolean> =>
  (await Pace.until(done, { every: POLL_MS, within })) || done();

const isAttached = async (key: string): Promise<boolean> => {
  if (DockTabs.list().some((tab) => tab.kind === "session" && tab.key === key)) return true;
  const job = jobOf(key);
  return (await Processes.list()).some(
    ({ command }) => /\bclaude\b.*\battach\b/.test(command) && command.includes(job),
  );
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
      ...filled({ ref: one.taskId }),
    })),
    ...OpenQuestions.open()
      .filter((one) => one.key === key)
      .map((one) => ({
        what: one.questions[0]?.tool ? "A permission waits for your answer" : "A question waits for your answer",
        opens: "card" as const,
        ref: one.ref,
      })),
    ...RoomView.raisedOf(folded).flatMap((post) => {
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
  `${nameOf(by)} confirmed your report, so this is your last turn. First keep what lasts with your \`remember\` tool, then close in one line here and start nothing new. Sidecar takes you offline when this turn ends, and an @ wakes you later with a summary of this conversation and what you kept.`;

const stopped = async ({ given, author, key }: ConfirmInput): Promise<string | undefined> => {
  const { file } = ChannelSync.sync(given);
  await Compaction.shorten(key);
  const { done } = await ChannelSync.settled({
    keys: [key],
    act: async (one) => void (await Lifecycle.kill(one)),
    record: (ended) => {
      ChannelStore.append(file.slug, { kind: "offline", keys: ended, by: author.by, confirmed: true });
      TaskHistory.append(file.slug, {
        at: new Date().toISOString(),
        who: author.who,
        ...(author.who === "YOU" ? {} : { from: Faces.nameOf(author.by) }),
        kind: "offline",
        name: nameOf(key),
      });
    },
  });
  if (done.length) {
    Efforts.end(key);
    const raised = RoomView.raisedOf(ChannelSync.refold(file.slug)).flatMap((post) => {
      const one = ChannelSync.refold(file.slug).posts.get(post);
      return one?.by === key && one.finished ? [Notices.raiseId(post)] : [];
    });
    if (raised.length) NoticeFeeds.settle(raised, "read");
  }
  ChannelSync.changed(file.slug);
  return done.length ? undefined : "Claude Code did not accept the stop, so it stays awake";
};

const letGo = async (input: ConfirmInput, from: string): Promise<string | undefined> => {
  const { key } = input;
  const heard = (): ConversationTurn[] => LiveTurns.after(key, from) ?? LiveTurns.recent(key);
  if (!(await waitFor(() => heard().some((turn) => turn.role === "assistant"), STARTS_MS)))
    return "It did not answer, so it wasn't stopped";
  if (!(await waitFor(() => heard().some((turn) => turn.kind === "end"), CAP_MS)))
    return "It is still answering after 2 minutes, so it wasn't stopped";
  await waitFor(() => !TurnBus.snapshot()[key]?.doing, STARTS_MS);
  const [open] = openOf(key, ChannelSync.sync(input.given));
  return open ? `${open.what}, so it wasn't stopped` : stopped(input);
};

const goes = async (input: ConfirmInput, from: string): Promise<void> => {
  const { key } = input;
  put(key, { kind: "going" });
  const why = await letGo(input, from).catch((error: unknown) => `${errorText(error)}, so it wasn't stopped`);
  if (why) put(key, { kind: "kept", why });
  else drop(key);
};

const send = async (input: ConfirmInput): Promise<string | undefined> => {
  const { given, author, key } = input;
  const from = LiveTurns.cursor();
  const sent = await deliver({
    key,
    text: lastWords(author.by),
    slug: given,
    ...(author.by === "YOU" ? {} : { from: author.by }),
    fromPlugin: ChannelNote.ORIGIN,
    canWake: false,
  });
  return sent.delivered ? from : undefined;
};

const release = async (): Promise<void> => {
  for (const [key, input] of held()) {
    if ((await isAttached(key)) || !isHeld(key)) continue;
    const [open] = openOf(key, ChannelSync.sync(input.given));
    const from = open ? undefined : await send(input);
    if (from) void goes(input, from);
    else
      put(key, {
        kind: "kept",
        why: open ? `${open.what}, so it wasn't stopped` : "Its inbox refused the confirmation",
      });
  }
};

const sweep = EventSweep.of({
  topics: ["dock.changed"],
  run: release,
  failure: "[offline] could not look whose terminal closed",
  isAnyRoot: true,
});

const confirm = async (input: ConfirmInput): Promise<Confirmed> => {
  const { given, author, key } = input;
  const synced = ChannelSync.sync(given);
  const { file, folded, sessions } = synced;
  const target = sessions.find((one) => one.key === key);
  const name = nameOf(key);
  const role = target?.seat?.role;
  if (!target || !folded.joined.has(key)) throw new Refusal(`${name} is not a member of #${file.slug}`, 2);
  if (role !== "IC")
    throw new Refusal(`${name} stays awake, because only an Individual Contributor goes to sleep this way`, 2);
  const lead = sessions.find((one) => one.key === author.by);
  const project = lead?.seat?.project;
  const mayConfirm =
    author.who === "YOU" ||
    author.who === "PL" ||
    (author.who === "DL" && !!project && project === target.seat.project) ||
    (author.who === "AL" && Seated.worksOn(lead?.seat, file));
  if (!mayConfirm)
    throw new Refusal(
      `only ${name}'s own Accountable Lead or Domain Lead, ${SidecarConfig.user()} or a Project Lead confirms it, and you are none of them`,
      2,
    );
  if (target.presence !== "online") throw new Refusal(`${name} is already asleep`, 2);
  const last = [...folded.posts.values()].findLast((one) => one.by === key);
  if (!last?.finished) throw new Refusal(`${name}'s last post in #${file.slug} is not a finished report`, 2);
  const open = openOf(key, synced);
  if (open.length) {
    put(key, { kind: "refused", open });
    return refusedOpen(key, open);
  }
  if (await isAttached(key)) {
    put(key, { kind: "held", input });
    return { state: "held", key, name };
  }
  drop(key);
  const from = await send(input);
  if (!from) throw new Refusal(`${name}'s inbox refused the confirmation, so nothing changed`, 2);
  void goes(input, from);
  return { state: "going", key, name };
};

const keep = (key: string): boolean => isHeld(key) && drop(key);

const refuse = (key: string, why: string): void => put(key, { kind: "kept", why });

export const ChannelOffline = { confirm, keep, refuse, states, sweep };
