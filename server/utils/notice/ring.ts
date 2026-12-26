import { Env } from "../../../lib/env.ts";
import * as Events from "../../db/events.ts";
import type { Ask, AskOf } from "../../../shared/types/asks.ts";
import type { LatestMessage, LiveSession } from "../../../shared/types/conversation/status.ts";
import type { SidecarEvent, Topic } from "../../../shared/types/events.ts";
import type { MacNotice } from "../../../shared/types/notice.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { Asks } from "../asks/store.ts";
import { liveSessions } from "../conversation/list/index.ts";
import { Latest } from "../conversation/list/latest.ts";
import { transcriptOf } from "../conversation/list/transcripts.ts";
import { TurnBus } from "../conversation/turn/bus.ts";
import { ProjectLeads } from "../project/lead.ts";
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

const later = (ms: number, ring: () => void): void => {
  setTimeout(() => {
    try {
      ring();
    } catch (error) {
      console.error("[notice] could not tell the Mac", error);
    }
  }, ms);
};

const showAny = (notice?: MacNotice): void => {
  if (notice) Mac.show(notice);
};

const latestOf = (key: string): LatestMessage | undefined => {
  const ref = transcriptOf(key);
  return ref && Latest.of(ref);
};

/** The lead who answers a team's question or brings it to the user, where the one who asks is not that lead. */
const leadOver = ({ detail: { from, project } }: AskOf<"escalation" | "hire">): LiveSession | undefined => {
  const lead = project ? ProjectLeads.lasting(project) : undefined;
  return lead && ![lead.key, lead.name].includes(from) ? lead : undefined;
};

// A question its lead neither answered nor brought to the user in time is told by itself, so none is lost.
const ringUnanswered = (id: string, lead: LiveSession): void => {
  const open = Asks.open().find((one) => one.id === id);
  if (open?.kind !== "escalation" && open?.kind !== "hire") return;
  const heardAt = Date.parse(open.detail.climbedAt ?? open.at);
  const left = heardAt + Env.notice.leadMs - Date.now();
  if (left > 0) return later(left, () => ringUnanswered(id, lead));
  const said = latestOf(lead.key);
  const isBrought = said?.by === "agent" && said.at >= heardAt;
  if (!isBrought) showAny(MacWords.ofAsk(open, liveSessions({ scope: "live" })));
};

const ring = (ask: Ask, sessions: LiveSession[]): void => {
  const lead = ask.kind === "escalation" || ask.kind === "hire" ? leadOver(ask) : undefined;
  if (lead) return later(Env.notice.leadMs, () => ringUnanswered(ask.id, lead));
  showAny(MacWords.ofAsk(ask, sessions));
};

// A conversation that asks also counts as waiting, and its question says more.
const isExplained = ({ from, kind }: Ask, open: Ask[]): boolean =>
  kind === "prompt" && open.some((one) => one.from === from && (one.kind === "question" || one.kind === "permission"));

// One lost connection stops many chats, so they ring once together while any of them waits.
const ringAsks = (): void => {
  const open = Asks.open();
  const before = known;
  const ids = new Set(before.map(({ id }) => id));
  known = open;
  const fresh = open.filter(({ at, id }) => !ids.has(id) && Date.now() - Date.parse(at) < FRESH_MS);
  if (!fresh.length) return;
  const sessions = liveSessions({ scope: "live" });
  const stopped = has(before, "stopped") ? [] : fresh.filter(({ kind }) => kind === "stopped");
  const alone = fresh.filter((one) => one.kind !== "stopped" && !isExplained(one, open));
  if (stopped.length > 1) Mac.show(MacWords.ofStopped(stopped.length, sessions));
  for (const ask of [...alone, ...(stopped.length === 1 ? stopped : [])]) ring(ask, sessions);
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
  const latest = latestOf(key);
  return latest?.by === "agent" && latest.at >= askedAt
    ? MacWords.ofChat({ key, sessions, text: latest.text })
    : undefined;
};

const settled = (ring: () => void): void => later(SETTLE_MS, ring);

const heard = (event: SidecarEvent): void => {
  if (event.topic === "notices.changed") return settled(ringAsks);
  if ("unseen" in event.data && event.data.unseen) {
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
  return Events.follow(TOPICS, (landed) => {
    for (const event of landed) heard(event);
  });
};

export const NoticeRing = { start };
