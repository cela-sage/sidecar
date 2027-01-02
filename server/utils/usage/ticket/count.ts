import type { LiveSession } from "../../../../shared/types/conversation/status.ts";
import type { TaskFile } from "../../../../shared/types/workstream/state.ts";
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
import { TicketSpans } from "./spans.ts";

const SIGNED_OFF_MS = 60 * 60_000;

const isCounted = ({ slug, task }: TaskFile): boolean => {
  if (!Workstreams.isTicket(task)) return false;
  if (!Workstreams.isArchived(task.state)) return true;
  return Date.now() - Date.parse(TaskHistory.movedAt(slug, "archived") ?? "") < SIGNED_OFF_MS;
};

const turnsOf = ({ key }: LiveSession, since: number): Map<string, CostTurn[]> =>
  new Map(
    Moves.before(key)
      .filter((one) => (transcriptOf(one)?.mtimeMs ?? 0) >= since)
      .map((one) => [one, Worked.of(one).map(({ at, until, usd }) => ({ at, until, usd }))]),
  );

const countOne = (session: LiveSession, tickets: TaskFile[]): boolean => {
  const { team } = session.seat;
  const name = Seated.nameOf(session);
  const spans = team ? TicketSpans.ofTeam(team, tickets) : [];
  const [first] = spans;
  if (!first) return false;
  let isNews = false;
  for (const [key, turns] of turnsOf(session, first.from)) {
    const shares = Map.groupBy(turns, (turn) => TicketSpans.at(spans, turn)?.file);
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
