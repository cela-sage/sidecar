import { Refusal } from "../../../lib/refusal.ts";
import type { PressRequest, PressRecord } from "../../../shared/types/press.ts";
import type { PressAction, PressActionCard } from "../../../shared/utils/press/index.ts";
import { Desk } from "../desk/index.ts";
import { OwnPage } from "../artifact/own-page.ts";
import type { Caller } from "../workstream/caller.ts";
import { TaskFiles } from "../workstream/file.ts";
import { TaskLane } from "../workstream/lane.ts";
import { Reviews } from "../ticket/review.ts";
import { PressPlaces, type TicketHome } from "./places.ts";
import { PressSettle, type PressContext, type PressMade } from "./settle.ts";
import { PressStore } from "./store.ts";

type Context = PressContext<PressActionCard>;
type TicketAct = PressAction["act"];

interface ActInput {
  action: PressAction;
  caller: Caller;
  ask: PressRequest;
}

interface ActWay {
  go: (input: ActInput) => Promise<PressMade>;
  no?: (input: ActInput) => Promise<PressMade>;
}

const ticketOf = ({ ticket }: PressAction): string => TaskFiles.open(ticket ?? "").slug;

const backlogOf = ({ domain, team }: TicketHome): string =>
  team ? `for ${team.title} in ${domain.title}'s backlog` : `in ${domain.title}'s backlog`;

const create = async ({ action, caller }: ActInput): Promise<PressMade> => {
  const home = PressPlaces.homeOf(action.in ?? "");
  const filed = TaskLane.create({
    title: action.title ?? "",
    kind: "temporary",
    caller,
    ...(action.sentence ? { description: action.sentence } : {}),
  });
  const placed = PressPlaces.fileIn({ given: filed.slug, caller, home });
  return { line: `${placed.task.id ?? placed.slug}, ${backlogOf(home)}`, ticket: placed.slug };
};

const moved = async ({ action, caller }: ActInput, state: "todo" | "archived"): Promise<PressMade> => {
  const given = ticketOf(action);
  const testing = state === "todo" && action.testing ? { testing: action.testing } : {};
  const next = await TaskLane.state({ given, caller, state, ...testing });
  return { line: state === "todo" ? "Moved to todo" : "Closed", ticket: next.slug };
};

const decided = async ({ action, caller }: ActInput, answer: string): Promise<string> => {
  const thread = action.thread ? { thread: action.thread } : {};
  const settled = TaskLane.decide({ given: ticketOf(action), caller, answer, ...thread });
  await TaskLane.tell(settled, { fromPlugin: OwnPage.ORIGIN });
  return settled.text;
};

const decide = async (input: ActInput): Promise<PressMade> => {
  const { action, ask } = input;
  const file = TaskFiles.open(action.ticket ?? "");
  const open = Desk.asks([file]).find((one) => !action.thread || one.thread === action.thread);
  const option = ask.pick && open ? open.options.indexOf(ask.pick) + 1 : 0;
  const answer = option ? String(option) : ask.text?.trim();
  if (!answer) throw new Refusal("a decision takes one of its options or your own words", 2);
  return { line: `Decided: ${await decided(input, answer)}`, ticket: file.slug };
};

const hired = async (input: ActInput, isApproved: boolean): Promise<PressMade> => {
  await decided(input, isApproved ? "1" : "2");
  return { line: isApproved ? "Approved" : "Refused", ticket: ticketOf(input.action) };
};

const reviewed = async ({ action, caller, ask }: ActInput, isPassed: boolean): Promise<PressMade> => {
  const note = ask.text?.trim();
  if (!isPassed && !note) throw new Refusal("a send back takes your note on what is wrong", 2);
  const next = Reviews.judge({
    given: ticketOf(action),
    caller,
    verdict: isPassed ? "pass" : "back",
    ...(note ? { note } : {}),
  });
  return { line: isPassed ? "Passed" : "Sent back", ticket: next.slug };
};

const WAYS: Record<TicketAct, ActWay> = {
  create: { go: create },
  start: { go: (input) => moved(input, "todo") },
  decide: { go: decide },
  hire: { go: (input) => hired(input, true), no: (input) => hired(input, false) },
  review: { go: (input) => reviewed(input, true), no: (input) => reviewed(input, false) },
  close: { go: (input) => moved(input, "archived") },
};

const single = (context: Context): Promise<PressRecord> => {
  const { card, ask, spot } = context;
  const [action] = card.actions;
  if (!action) throw new Refusal("this card names no action", 2);
  const run = ask.act === "go" ? WAYS[action.act].go : WAYS[action.act].no;
  if (!run) return PressSettle.declined(spot);
  const caller = PressSettle.proposer(context);
  return PressSettle.settle(spot, { slot: "card", run: () => run({ action, caller, ask }) });
};

const row = (context: Context, at: number): Promise<PressRecord> => {
  const action = context.card.actions[at];
  if (!action) throw new Refusal("this card has no such row", 2);
  const caller = PressSettle.proposer(context);
  const run = (): Promise<PressMade> => WAYS[action.act].go({ action, caller, ask: context.ask });
  return PressSettle.settle(context.spot, { slot: at, run });
};

// A decision needs its own pick, so the card's one press for the rest leaves a decide row waiting.
const rest = async (context: Context): Promise<PressRecord> => {
  let record = PressStore.of(context.spot);
  for (const [at, action] of context.card.actions.entries()) {
    if (action.act === "decide" || !PressSettle.isOpen(record, at)) continue;
    record = await row(context, at);
  }
  return record;
};

const act = (context: Context): Promise<PressRecord> => {
  const { card, ask, spot } = context;
  if (!card.isRows) return single(context);
  if (ask.act === "no") return PressSettle.declined(spot);
  if (typeof ask.row === "number") return row(context, ask.row);
  if (!ask.isAll) throw new Refusal("a card of rows takes one row or all of them", 2);
  return rest(context);
};

export const PressTickets = { act };
