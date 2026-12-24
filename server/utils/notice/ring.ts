import * as Events from "../../db/events.ts";
import type { Ask } from "../../../shared/types/asks.ts";
import type { SidecarEvent, Topic } from "../../../shared/types/events.ts";
import type { MacNotice } from "../../../shared/types/notice.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { Asks } from "../asks/store.ts";
import { liveSessions } from "../conversation/list/index.ts";
import { Latest } from "../conversation/list/latest.ts";
import { transcriptOf } from "../conversation/list/transcripts.ts";
import { TurnBus } from "../conversation/turn/bus.ts";
import { TaskFiles } from "../workstream/file.ts";
import { ChatAsked } from "./asked.ts";
import { Mac } from "./mac.ts";
import { MacWords } from "./words.ts";

// An ask answered at once, or a turn whose last words are still landing, settles before it rings.
const SETTLE_MS = 1000;
// A rename writes old asks under new ids, so only one asked just now rings.
const FRESH_MS = 60_000;
const TOPICS: Topic[] = ["notices.changed", "task.changed", "conversation.unseen"];

let known: Ask[] = [];
let awaiting = new Set<string>();

const has = (asks: Ask[], kind: Ask["kind"]): boolean => asks.some((one) => one.kind === kind);

// A conversation that asks also counts as waiting, and its question says more.
const isExplained = ({ from, kind }: Ask, open: Ask[]): boolean =>
  kind === "prompt" && open.some((one) => one.from === from && (one.kind === "question" || one.kind === "permission"));

// One lost login or connection stops many chats, so they ring once together while any of them waits.
const ringAsks = (): void => {
  const open = Asks.open();
  const before = known;
  const ids = new Set(before.map(({ id }) => id));
  known = open;
  const fresh = open.filter(({ at, id }) => !ids.has(id) && Date.now() - Date.parse(at) < FRESH_MS);
  if (!fresh.length) return;
  const sessions = liveSessions({ scope: "live" });
  const stopped = has(before, "stopped") ? [] : fresh.filter(({ kind }) => kind === "stopped");
  const logins = has(before, "login") ? [] : fresh.filter(({ kind }) => kind === "login").slice(0, 1);
  const alone = fresh.filter((one) => one.kind !== "stopped" && one.kind !== "login" && !isExplained(one, open));
  if (stopped.length > 1) Mac.show(MacWords.ofStopped(stopped.length, sessions));
  for (const ask of [...alone, ...logins, ...(stopped.length === 1 ? stopped : [])]) {
    const notice = MacWords.ofAsk(ask, sessions);
    if (notice) Mac.show(notice);
  }
};

const signOffOf = (slug: string): MacNotice | undefined => {
  const file = TaskFiles.all().find((one) => one.slug === slug);
  const isAwaiting = !!file && Workstreams.awaitsYou(file.task);
  if (isAwaiting === awaiting.has(slug)) return undefined;
  if (!isAwaiting) awaiting.delete(slug);
  else awaiting.add(slug);
  return isAwaiting ? MacWords.ofTicket(file, liveSessions({ scope: "live" })) : undefined;
};

// What an agent asks or reports as it stops is told by its own ask, so only a plain end of what the user asked is told here.
const answerOf = (key: string): MacNotice | undefined => {
  const askedAt = ChatAsked.at(key);
  if (!askedAt || TurnBus.snapshot()[key]?.doing) return undefined;
  const sessions = liveSessions({ scope: "live", key });
  const title = sessions.find((one) => one.key === key)?.name;
  const isTold = Asks.open().some(
    ({ at, from }) => !!from && (from === key || from === title) && Date.parse(at) >= askedAt,
  );
  if (isTold) return undefined;
  ChatAsked.drop(key);
  const ref = transcriptOf(key);
  const latest = ref && Latest.of(ref);
  return latest?.by === "agent" && latest.at >= askedAt
    ? MacWords.ofChat({ key, sessions, text: latest.text })
    : undefined;
};

const showAny = (notice?: MacNotice): void => {
  if (notice) Mac.show(notice);
};

const settled = (ring: () => void): void => {
  setTimeout(() => {
    try {
      ring();
    } catch (error) {
      console.error("[notice] could not tell the Mac", error);
    }
  }, SETTLE_MS);
};

const heard = (event: SidecarEvent): void => {
  if (event.topic === "notices.changed") return settled(ringAsks);
  if ("endedAt" in event.data && "key" in event.data) {
    const { key } = event.data;
    return settled(() => showAny(answerOf(key)));
  }
  if (event.topic === "task.changed" && "slug" in event.data) {
    const { slug } = event.data;
    settled(() => showAny(signOffOf(slug)));
  }
};

/** Rings the Mac for what is done or needs the user, from now on: what already waits as the server starts stays quiet. */
const start = (): (() => void) => {
  known = Asks.open();
  awaiting = new Set(TaskFiles.all().flatMap(({ slug, task }) => (Workstreams.awaitsYou(task) ? [slug] : [])));
  let offset = Events.end();
  return Events.subscribe(() => {
    const slice = Events.read(offset, TOPICS);
    offset = slice.offset;
    for (const event of slice.events) heard(event);
  });
};

export const NoticeRing = { start };
