import { Env } from "../../../lib/env.ts";
import { Pace } from "../../../lib/pace.ts";
import * as Events from "../../db/events.ts";
import type { Ask, AskOf } from "../../../shared/types/asks.ts";
import type { LiveSession } from "../../../shared/types/conversation/status.ts";
import type { SidecarEvent, Topic } from "../../../shared/types/events.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { SameAsks } from "../asks/same.ts";
import { Asks } from "../asks/store.ts";
import { liveSessions } from "../conversation/list/index.ts";
import { Latest, type LatestSaid } from "../conversation/list/latest.ts";
import { transcriptOf } from "../conversation/list/transcripts.ts";
import { TurnBus } from "../conversation/turn/bus.ts";
import { ProjectLeads } from "../project/lead.ts";
import { TaskFiles } from "../workstream/file.ts";
import { ChatAsked } from "./asked.ts";
import { AskedInChats } from "./card.ts";
import { KeptNotices } from "./kept.ts";
import { Mac } from "./mac.ts";
import { MacWords, type Told } from "./words.ts";

const SETTLE_MS = 1000;
const FRESH_MS = 60_000;
const CLEAR = { apartMs: 1000, settleMs: 1000 };
const TOPICS: Topic[] = ["notices.changed", "task.changed", "conversation.unseen", "press.changed"];

let known: Ask[] = [];
let awaiting = new Set<string>();

const missed = (error: unknown): void => console.error("[notice] could not tell the Mac", error);

const later = (ms: number, ring: () => Promise<void>): void => void setTimeout(() => void ring().catch(missed), ms);

const clearing = Pace.spaced(CLEAR, () => void Mac.clearOver().catch(missed));

const showAny = async (told?: Told): Promise<void> => {
  if (told) await Mac.show(told);
};

const latestOf = (key: string): LatestSaid | undefined => {
  const ref = transcriptOf(key);
  return ref && Latest.saidIn(ref);
};

const leadOver = ({ detail: { from, project } }: AskOf<"escalation" | "hire">): LiveSession | undefined => {
  const lead = project ? ProjectLeads.lasting(project) : undefined;
  return lead && ![lead.key, lead.name].includes(from) ? lead : undefined;
};

const ringUnanswered = async (id: string, lead: LiveSession): Promise<void> => {
  const open = Asks.open().find((one) => one.id === id);
  if (open?.kind !== "escalation" && open?.kind !== "hire") return;
  const heardAt = Date.parse(open.detail.climbedAt ?? open.at);
  const left = heardAt + Env.notice.leadMs - Date.now();
  if (left > 0) return later(left, () => ringUnanswered(id, lead));
  const said = latestOf(lead.key)?.line;
  const isBrought = said?.by === "agent" && said.at >= heardAt;
  if (!isBrought) await showAny(MacWords.ofAsk(open, liveSessions({ scope: "live" })));
};

const ring = async (ask: Ask, sessions: LiveSession[]): Promise<void> => {
  const lead = ask.kind === "escalation" || ask.kind === "hire" ? leadOver(ask) : undefined;
  if (lead) return later(Env.notice.leadMs, () => ringUnanswered(ask.id, lead));
  await showAny(MacWords.ofAsk(ask, sessions));
};

const isExplained = ({ from, kind }: Ask, open: Ask[]): boolean =>
  kind === "prompt" && open.some((one) => one.from === from && (one.kind === "question" || one.kind === "permission"));

const ringAsks = async (): Promise<void> => {
  const open = Asks.open();
  const ids = new Set(known.map(({ id }) => id));
  known = open;
  const fresh = open.filter(({ at, id }) => !ids.has(id) && Date.now() - Date.parse(at) < FRESH_MS);
  if (!fresh.length) return;
  const sessions = liveSessions({ scope: "live" });
  for (const ask of fresh) if (!isExplained(ask, open) && !SameAsks.isTold(ask, open)) await ring(ask, sessions);
};

const signOffOf = (slug: string): Told | undefined => {
  const file = TaskFiles.all().find((one) => one.slug === slug);
  const isAwaiting = !!file && Workstreams.awaitsYou(file.task);
  if (isAwaiting === awaiting.has(slug)) return undefined;
  if (!isAwaiting) awaiting.delete(slug);
  else awaiting.add(slug);
  return isAwaiting ? MacWords.ofTicket(file, liveSessions({ scope: "live" })) : undefined;
};

const answerOf = async (key: string): Promise<Told | undefined> => {
  const askedAt = ChatAsked.at(key);
  if (!askedAt || TurnBus.snapshot()[key]?.doing) return undefined;
  const sessions = liveSessions({ scope: "live", key });
  const title = sessions.find((one) => one.key === key)?.name;
  const isTold = Asks.open().some(
    ({ at, from }) => !!from && (from === key || from === title) && Date.parse(at) >= askedAt,
  );
  if (isTold) return undefined;
  ChatAsked.drop(key);
  const asked = await AskedInChats.newest({ key, since: askedAt });
  if (asked) return MacWords.ofQuestion({ asked, key, sessions });
  const { line, turn } = latestOf(key) ?? {};
  if (line?.by !== "agent" || line.at < askedAt) return undefined;
  const text = AskedInChats.wordsOf(turn?.text ?? "") || line.text;
  return MacWords.ofChat({ key, sessions, text, ...filled({ turn: turn?.id }) });
};

const settled = (ring: () => Promise<void>): void => later(SETTLE_MS, ring);

const heard = (event: SidecarEvent): void => {
  clearing.soon("over");
  if (event.topic === "notices.changed") return settled(ringAsks);
  if ("unseen" in event.data && event.data.unseen) {
    const { key } = event.data;
    return settled(async () => showAny(await answerOf(key)));
  }
  if (event.topic === "task.changed" && "slug" in event.data) {
    const { slug } = event.data;
    settled(() => showAny(signOffOf(slug)));
  }
};

const start = (): (() => void) => {
  KeptNotices.prune();
  clearing.soon("over");
  known = Asks.open();
  awaiting = new Set(TaskFiles.all().flatMap(({ slug, task }) => (Workstreams.awaitsYou(task) ? [slug] : [])));
  return Events.follow(TOPICS, (landed) => {
    for (const event of landed) heard(event);
  });
};

export const NoticeRing = { start };
