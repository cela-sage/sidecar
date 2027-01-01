import { Refusal } from "../../../lib/refusal.ts";
import type { PressRequest, PressRecord } from "../../../shared/types/press.ts";
import { PressSays, type PressAction, type PressActionCard } from "../../../shared/utils/press/index.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Desk } from "../desk/index.ts";
import { OwnPage } from "../artifact/own-page.ts";
import { TaskCaller, type Caller } from "../workstream/caller.ts";
import { TaskFiles } from "../workstream/file.ts";
import { TaskAsks } from "../workstream/asks.ts";
import { TaskLane } from "../workstream/lane.ts";
import { Reviews } from "../ticket/review.ts";
import { PressFixes } from "./fix.ts";
import { PressPlaces, type TicketHome } from "./places.ts";
import { PressSettle, type PressContext, type PressMade } from "./settle.ts";
import { PressStore } from "./store.ts";
import { PressTell } from "./tell.ts";

type Context = PressContext<PressActionCard>;
type TicketAct = PressAction["act"];
type Run = () => Promise<PressMade>;

interface ActInput {
  action: PressAction;
  author: Caller;
  caller: Caller;
  ask: PressRequest;
}

interface ActWay {
  go: (input: ActInput) => Run;
  no?: (input: ActInput) => Run;
}

const ticketOf = ({ ticket }: PressAction): string => TaskFiles.open(ticket ?? "").slug;

const backlogOf = ({ domain, team }: TicketHome): string =>
  team ? `for ${team.title} in ${domain.title}'s backlog` : `in ${domain.title}'s backlog`;

const create =
  ({ action, caller }: ActInput): Run =>
  async () => {
    const home = PressPlaces.homeOf(action.in ?? "");
    const filed = TaskLane.create({
      title: action.title ?? "",
      kind: "temporary",
      caller,
      ...filled({ description: action.sentence }),
    });
    const placed = PressPlaces.fileIn({ given: filed.slug, caller, home });
    return { line: `${placed.task.id ?? placed.slug}, ${backlogOf(home)}`, ticket: placed.slug };
  };

const moved =
  ({ action, caller }: ActInput, state: "todo" | "archived"): Run =>
  async () => {
    const given = ticketOf(action);
    const testing = state === "todo" && action.testing ? { testing: action.testing } : {};
    const next = await TaskLane.state({ given, caller, state, ...testing });
    return { line: state === "todo" ? "Moved to todo" : "Closed", ticket: next.slug };
  };

const decided = async ({ action, author, caller }: ActInput, answer: string): Promise<string> => {
  const thread = action.thread ? { thread: action.thread } : {};
  const settled = TaskAsks.decide({ given: ticketOf(action), caller, answer, ...thread });
  const { from } = settled.ask;
  const isAuthors = !!from && TaskCaller.anyKeyByTitle(from) === author.key;
  if (!isAuthors) await TaskAsks.tell(settled, { fromPlugin: OwnPage.ORIGIN, isAnswer: true });
  return settled.text;
};

const decide = (input: ActInput): Run => {
  const { action, ask } = input;
  if (!ask.pick && !ask.text?.trim()) throw new Refusal("a decision takes one of its options or your own words", 2);
  return async () => {
    const file = TaskFiles.open(action.ticket ?? "");
    const open = Desk.asks([file]).find((one) => !action.thread || one.thread === action.thread);
    const option = ask.pick && open ? open.options.findIndex(({ label }) => label === ask.pick) + 1 : 0;
    const answer = option ? String(option) : ask.text?.trim();
    if (!answer) throw new Refusal(`${file.task.id ?? file.slug} has no open escalation with "${ask.pick}"`, 2);
    return { line: `Decided: ${await decided(input, answer)}`, ticket: file.slug };
  };
};

const hired =
  (input: ActInput, isApproved: boolean): Run =>
  async () => {
    await decided(input, isApproved ? "1" : "2");
    return { line: isApproved ? "Approved" : "Refused", ticket: ticketOf(input.action) };
  };

const reviewed = ({ action, caller, ask }: ActInput, isPassed: boolean): Run => {
  const note = ask.text?.trim();
  if (!isPassed && !note) throw new Refusal("a send back takes your note on what is wrong", 2);
  return async () => {
    const next = Reviews.judge({
      given: ticketOf(action),
      caller,
      verdict: isPassed ? "pass" : "back",
      ...filled({ note }),
    });
    return { line: isPassed ? "Passed" : "Sent back", ticket: next.slug };
  };
};

const WAYS: Record<TicketAct, ActWay> = {
  create: { go: create },
  start: { go: (input) => moved(input, "todo") },
  decide: { go: decide },
  hire: { go: (input) => hired(input, true), no: (input) => hired(input, false) },
  review: { go: (input) => reviewed(input, true), no: (input) => reviewed(input, false) },
  close: { go: (input) => moved(input, "archived") },
};

const saidOf = ({ act }: PressAction, { act: pressed, pick, text }: PressRequest): string => {
  const said = PressSays.TICKET[act][pressed];
  if (act === "decide" && pressed === "go") return pick ?? text ?? said;
  return act === "review" && pressed === "no" && text ? `${said}: ${text}` : said;
};

const nameOf = ({ ticket, title }: PressAction): string => title ?? ticket ?? "";

const single = async (context: Context): Promise<PressRecord> => {
  const { author, card, ask, spot } = context;
  const [action] = card.actions;
  if (!action) throw new Refusal("this card names no action", 2);
  const way = ask.act === "go" ? WAYS[action.act].go : WAYS[action.act].no;
  if (!way) return PressSettle.declined(spot);
  const run = way({ action, author, caller: PressSettle.proposer(context), ask });
  const said = saidOf(action, ask);
  return PressSettle.settle(spot, { slot: "card", said, run, failed: PressFixes.of(context, { action }) });
};

const row = (context: Context, at: number): Promise<PressRecord> => {
  const { author, ask, card, spot } = context;
  const action = card.actions[at];
  if (!action) throw new Refusal("this card has no such row", 2);
  const run = WAYS[action.act].go({ action, author, caller: PressSettle.proposer(context), ask });
  const said = PressSays.TICKET[action.act].go;
  return PressSettle.settle(spot, { slot: at, said, run, failed: PressFixes.of(context, { action, row: at }) });
};

const rest = async (context: Context): Promise<PressRecord> => {
  const { actions } = context.card;
  const isLeft = (at: number): boolean =>
    actions[at]?.act !== "decide" && PressSettle.isOpen(PressStore.of(context.spot), at);
  const left = [...actions.keys()].filter(isLeft);
  for (const at of left) await row(context, at);
  const said = PressSays.allOf({ acts: actions.map(({ act }) => act), left: left.length });
  return PressSettle.all(context.spot, { rows: actions.length, said });
};

const pressed = (context: Context): Promise<PressRecord> => {
  const { card, ask, spot } = context;
  if (!card.isRows) return single(context);
  if (ask.act === "no") return PressSettle.declined(spot);
  if (typeof ask.row === "number") return row(context, ask.row);
  if (!ask.isAll) throw new Refusal("a card of rows takes one row or all of them", 2);
  return rest(context);
};

const act = async (context: Context): Promise<PressRecord> => {
  const was = PressStore.of(context.spot);
  const record = await pressed(context);
  PressTell.done(context, { names: context.card.actions.map(nameOf), record, was });
  return record;
};

/** The same thing as a card of its own, done as one step of a button. */
const carry = ({ ask, author, ...context }: PressContext<unknown>, action: PressAction): Promise<PressMade> =>
  WAYS[action.act].go({ action, ask, author, caller: PressSettle.proposer(context) })();

export const PressTickets = { act, carry };
