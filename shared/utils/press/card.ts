import type { ElementNode, Node } from "comark";
import z from "zod";
import { CardId, QuestionKind } from "../../types/conversation/turn/message.ts";
import type { Answer } from "../../types/question.ts";
import { Tester } from "../../types/workstream/state.ts";
import { Answers } from "../answer.ts";
import { filled } from "../filled.ts";
import { PressButtons, type PressButtonsCard } from "./button.ts";
import { PressNodes } from "./node.ts";

const { childrenOf, isElement, isNamed, itemsOf, paragraphsOf } = PressNodes;

export const TICKET_ACTS = ["create", "start", "decide", "hire", "review", "close"] as const;
type TicketAct = (typeof TICKET_ACTS)[number];

const Word = z.string().trim().min(1);

const ActionFields = {
  in: Word.optional(),
  ticket: Word.optional(),
  testing: Word.optional(),
  thread: Word.optional(),
};

export const PressProps = {
  ask: z.strictObject({
    action: Word,
    risk: Word.optional(),
    danger: z.literal(true).optional(),
    id: CardId.optional(),
  }),
  question: z.strictObject({
    about: QuestionKind.optional(),
    id: CardId.optional(),
    ideas: z.literal(true).optional(),
    link: Word.optional(),
  }),
  routeAsk: z.strictObject({ to: Word.optional(), why: Word.optional(), id: CardId.optional() }),
  route: z.strictObject({ ticket: Word, to: Word.optional() }),
  ticketAction: z.strictObject({ action: z.enum(TICKET_ACTS).optional(), id: CardId.optional(), ...ActionFields }),
  action: z.strictObject({ action: z.enum(TICKET_ACTS), ...ActionFields }),
};

const AskName = ["ask", "buttons", "question", "route-ask", "ticket-action"] as const;
export type AskName = (typeof AskName)[number];

export interface PressAskCard {
  kind: "ask";
  title: string;
  reason?: string;
  action: string;
  risk?: string;
  isDanger: boolean;
}

export interface PressQuestionCard {
  kind: "question";
  about?: string;
  isIdeas: boolean;
  link: string[];
  question?: string;
  options: Answer[];
}

export interface PressRoute {
  ticket: string;
  to?: string;
}

export interface PressRouteCard {
  kind: "route-ask";
  to?: string;
  why?: string;
  handover: Node[];
  rows: PressRoute[];
}

export interface PressAction {
  act: TicketAct;
  in?: string;
  ticket?: string;
  testing?: Tester[];
  thread?: string;
  title?: string;
  sentence?: string;
}

export interface PressActionCard {
  kind: "ticket-action";
  actions: PressAction[];
  isRows: boolean;
}

export type PressCard = PressActionCard | PressAskCard | PressButtonsCard | PressQuestionCard | PressRouteCard;

export interface PressStamp {
  name: string;
  card: PressCard;
  n?: number;
  isInert?: true;
}

type ActionProps = z.output<typeof PressProps.action>;

const isAsk = (tag: string): tag is AskName => AskName.some((one) => one === tag);

const rowsOf = (children: Node[], name: "route" | "action"): { rows: ElementNode[]; rest: Node[] } => ({
  rows: children.filter((one) => isNamed(one, name)),
  rest: children.filter((one) => !isNamed(one, name)),
});

const ask = (node: ElementNode): PressAskCard | undefined => {
  const props = PressProps.ask.safeParse(node[1]).data;
  const [title, ...rest] = paragraphsOf(childrenOf(node));
  if (!props || !title) return undefined;
  const reason = rest.join(" ");
  return {
    kind: "ask",
    title,
    action: props.action,
    isDanger: !!props.danger,
    ...filled({ reason, risk: props.risk }),
  };
};

const question = (node: ElementNode): PressQuestionCard | undefined => {
  const props = PressProps.question.safeParse(node[1]).data;
  const children = childrenOf(node);
  const [asked] = paragraphsOf(children);
  const options = itemsOf(children).map(Answers.ofItem);
  if (!props || !options.length) return undefined;
  const link = props.link?.split(/\s+/) ?? [];
  const named = filled({ about: props.about, question: asked });
  return { kind: "question", isIdeas: !!props.ideas, link, options, ...named };
};

const route = (node: ElementNode): PressRouteCard | undefined => {
  const props = PressProps.routeAsk.safeParse(node[1]).data;
  const { rows, rest } = rowsOf(childrenOf(node), "route");
  if (!props || (rows.length ? rest.length || props.to : !rest.length)) return undefined;
  const parsed = rows.map((row) => PressProps.route.safeParse(row[1]).data);
  if (parsed.some((one) => !one)) return undefined;
  return {
    kind: "route-ask",
    handover: rest,
    rows: parsed.flatMap((one) => (one ? [{ ticket: one.ticket, ...filled({ to: one.to }) }] : [])),
    ...filled({ to: props.to, why: props.why }),
  };
};

const NEEDS: Record<TicketAct, (action: PressAction) => boolean> = {
  create: (one) => !!one.in && !!one.title && !one.ticket,
  start: (one) => !!one.ticket,
  decide: (one) => !!one.ticket,
  hire: (one) => !!one.ticket,
  review: (one) => !!one.ticket,
  close: (one) => !!one.ticket,
};

const testersOf = (given?: string): Tester[] | undefined =>
  given ? z.array(z.enum(Tester)).safeParse(given.split(",").map((one) => one.trim())).data : undefined;

const actionOf = (props: ActionProps, children: Node[]): PressAction | undefined => {
  const { action: act, testing: given, thread } = props;
  const testing = testersOf(given);
  if ((given && (!testing || act !== "start")) || (thread && act !== "decide" && act !== "hire")) return undefined;
  const [first, ...rest] = paragraphsOf(children);
  const words =
    act === "create" ? { title: first, sentence: rest.join(" ") } : { sentence: [first, ...rest].join(" ") };
  const action: PressAction = {
    act,
    ...filled({ in: props.in, ticket: props.ticket, testing, thread, title: words.title, sentence: words.sentence }),
  };
  return NEEDS[act](action) ? action : undefined;
};

const ticketAction = (node: ElementNode): PressActionCard | undefined => {
  const props = PressProps.ticketAction.safeParse(node[1]).data;
  const { rows, rest } = rowsOf(childrenOf(node), "action");
  if (!props) return undefined;
  if (!rows.length) {
    const one = props.action ? actionOf({ ...props, action: props.action }, rest) : undefined;
    return one ? { kind: "ticket-action", actions: [one], isRows: false } : undefined;
  }
  if (rest.length || Object.keys(props).some((key) => key !== "id")) return undefined;
  const actions = rows.map((row) => {
    const parsed = PressProps.action.safeParse(row[1]).data;
    return parsed && actionOf(parsed, childrenOf(row));
  });
  if (actions.some((one) => !one)) return undefined;
  return { kind: "ticket-action", actions: actions.flatMap((one) => (one ? [one] : [])), isRows: true };
};

const CARDS: Record<AskName, (node: ElementNode) => PressCard | undefined> = {
  ask,
  buttons: PressButtons.cardOf,
  question,
  "route-ask": route,
  "ticket-action": ticketAction,
};

const aboutOf = ({ options, question: asked }: PressQuestionCard): string =>
  asked ?? options.map(({ label }) => label).join(" or ");

const idOf = ([, attrs]: ElementNode): string | undefined => CardId.safeParse(attrs.id).data;

const cardOf = (node: ElementNode): PressCard | undefined => {
  const [tag] = node;
  return isAsk(tag) ? CARDS[tag](node) : undefined;
};

const idIn = ([, attrs]: ElementNode): unknown => attrs.id;

// Buttons written one after the other are answers to choose from, so they stand on one card.
const joined = (nodes: Node[]): Node[] => {
  const out: Node[] = [];
  let buttons: ElementNode | undefined;
  for (const node of nodes) {
    if (typeof node === "string" && !node.trim() && buttons) continue;
    if (!isNamed(node, "button")) {
      buttons = undefined;
      out.push(node);
      continue;
    }
    if (buttons) buttons.push(node);
    else out.push((buttons = ["buttons", filled({ id: idIn(node) }), node]));
  }
  return out;
};

// One walk both sides count with, on the checked tree, so the page's nth card is the server's nth and a quote's never count.
const cardsOf = (nodes: Node[]): ElementNode[] =>
  joined(nodes).flatMap((node): ElementNode[] => {
    if (!isElement(node) || node[0] === "blockquote") return [];
    if (isAsk(node[0])) return [node];
    const [, , ...children] = node;
    return cardsOf(children);
  });

const stamped = (node: ElementNode, stamp: Omit<PressStamp, "card" | "name">): ElementNode => {
  const card = cardOf(node);
  const [tag, attrs, ...children] = node;
  return card ? [tag, { ...attrs, press: { ...stamp, name: tag, card } }, ...children] : node;
};

interface CardWalk {
  next: { n: number };
  isInert: boolean;
}

export interface CardsOptions {
  above?: number;
  isSeated: boolean;
}

const withCardsFrom = (nodes: Node[], { next, isInert }: CardWalk): Node[] =>
  joined(nodes).map((node): Node => {
    if (!isElement(node)) return node;
    if (isAsk(node[0])) return isInert ? stamped(node, { isInert: true }) : stamped(node, { n: next.n++ });
    const [tag, attrs, ...children] = node;
    return [tag, attrs, ...withCardsFrom(children, { next, isInert: isInert || tag === "blockquote" })];
  });

// Until the seats load a route ask the server counts can still read as text, so no card acts on a count it would not share.
const withCards = (nodes: Node[], { above = 0, isSeated }: CardsOptions): Node[] =>
  withCardsFrom(nodes, { next: { n: above }, isInert: !isSeated });

export const PressCards = { aboutOf, cardOf, cardsOf, idOf, isAsk, withCards };
