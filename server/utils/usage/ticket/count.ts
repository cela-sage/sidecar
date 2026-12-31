import type { LiveSession } from "../../../../shared/types/conversation/status.ts";
import type { TaskFile, TaskState } from "../../../../shared/types/workstream/state.ts";
import { Seated } from "../../../../shared/utils/seated.ts";
import { Workstreams } from "../../../../shared/utils/workstream/name.ts";
import { liveSessions } from "../../conversation/list/index.ts";
import { Moves } from "../../conversation/list/move.ts";
import { transcriptOf } from "../../conversation/list/transcripts.ts";
import { Worked } from "../../conversation/worked/turns.ts";
import { EventSweep } from "../../event/index.ts";
import { CatalogueNews } from "../../event/news/catalogue.ts";
import { TaskFiles } from "../../workstream/file.ts";
import { TaskHistory } from "../../workstream/history.ts";
import { CostBook, type CostTurn } from "./book.ts";

interface Span {
  file: TaskFile;
  from: number;
  until: number;
}

const HANDOVER_MS = 60_000;
const SIGNED_OFF_MS = 60 * 60_000;
const ENDS: TaskState[] = ["archived", "backlog", "finished", "todo", "unassigned"];

const spansOf = (file: TaskFile): Span[] => {
  const spans: Span[] = [];
  for (const entry of TaskHistory.read(file.slug)) {
    if (!("move" in entry) || !entry.move) continue;
    const at = Date.parse(entry.at);
    const last = spans.at(-1);
    const isOpen = last?.until === Infinity;
    if (entry.move.now === "running" && !isOpen) spans.push({ file, from: at, until: Infinity });
    if (last && isOpen && ENDS.includes(entry.move.now)) last.until = at;
  }
  return spans;
};

const isCounted = ({ slug, task }: TaskFile): boolean => {
  if (!Workstreams.isTicket(task)) return false;
  if (!Workstreams.isArchived(task.state)) return true;
  return Date.now() - Date.parse(TaskHistory.movedAt(slug, "archived") ?? "") < SIGNED_OFF_MS;
};

// The brief lands a moment before its ticket starts, and an agent can also start a ticket halfway through a turn.
const spanAt = (spans: Span[], { at, until }: CostTurn): Span | undefined => {
  const near = spans.filter((span) => span.from <= until && at < span.until);
  return near.findLast(({ from }) => from <= at + HANDOVER_MS) ?? near[0];
};

const turnsOf = ({ key }: LiveSession, since: number): Map<string, CostTurn[]> =>
  new Map(
    Moves.before(key)
      .filter((one) => (transcriptOf(one)?.mtimeMs ?? 0) >= since)
      .map((one) => [one, Worked.of(one).map(({ at, until, usd }) => ({ at, until, usd }))]),
  );

const countOne = (session: LiveSession, tickets: TaskFile[]): boolean => {
  const { seat } = session;
  const name = Seated.nameOf(session);
  const tested = tickets.find(({ slug }) => slug === Seated.testsOf(seat));
  const spans = tickets
    .filter(({ task }) => !!task.team && task.team === seat.team)
    .flatMap(spansOf)
    .toSorted((a, b) => a.from - b.from);
  if (!tested && !spans.length) return false;
  let isNews = false;
  for (const [key, turns] of turnsOf(session, spans[0]?.from ?? 0)) {
    const shares = Map.groupBy(turns, (turn) => tested ?? spanAt(spans, turn)?.file);
    for (const [file, own] of shares)
      if (file) isNews = CostBook.keep({ ticket: file.task, key, name, turns: own }) || isNews;
  }
  return isNews;
};

const countAll = async (): Promise<void> => {
  const tickets = TaskFiles.all().filter(isCounted);
  if (!tickets.length) return;
  let isNews = false;
  for (const session of liveSessions())
    if (Seated.isTeamRole(session.seat)) isNews = countOne(session, tickets) || isNews;
  if (isNews) CatalogueNews.sweep.soon();
};

const sweep = EventSweep.of({
  topics: ["task.changed", "conversation.changed"],
  run: countAll,
  failure: "[costs] could not count what the tickets cost",
});

export const TicketCosts = { sweep };
