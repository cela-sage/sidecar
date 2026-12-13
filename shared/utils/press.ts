import type { ElementNode, Node } from "comark";
import z from "zod";
import type { Seat } from "../types/session.ts";
import { Tester, type Role } from "../types/task.ts";
import { ASKS, type TICKET_ACTS } from "./markdown/asks.ts";
import { MarkdownTree } from "./markdown/tree.ts";
import { Seated } from "./seated.ts";

type TicketAct = (typeof TICKET_ACTS)[number];

const AskName = ["ask", "question", "route-ask", "ticket-action"] as const;
type AskName = (typeof AskName)[number];

const LEADS: readonly Role[] = ["DL", "SL", "AL"];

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
  question: string;
  options: string[];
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

export type PressCard = PressAskCard | PressQuestionCard | PressRouteCard | PressActionCard;

export interface PressPlace {
  kind: "agent" | "team" | "domain";
  project?: string;
  domain?: string;
}

export interface PressSeats {
  author?: Seat;
  placeOf: (to: string) => PressPlace | undefined;
  teams: ReadonlyMap<string, string>;
}

export interface PressWriteCheck extends PressSeats {
  card: PressCard;
}

export interface PressRouteCheck extends PressSeats {
  to?: string;
  hasRows: boolean;
}

export interface PressStamp {
  name: string;
  card: PressCard;
  n?: number;
  isInert?: true;
}

type ActionProps = z.output<(typeof ASKS)["action"]["props"]>;

const isAsk = (tag: string): tag is AskName => AskName.some((one) => one === tag);

const isElement = (node: Node): node is ElementNode => typeof node !== "string" && typeof node[0] === "string";

const isNamed = (node: Node, ...tags: string[]): node is ElementNode => isElement(node) && tags.includes(node[0]);

const textOf = (node: Node): string => {
  if (typeof node === "string") return node;
  if (!isElement(node)) return "";
  const [, , ...children] = node;
  return children.map(textOf).join("");
};

const paragraphsOf = (children: Node[]): string[] => {
  if (!children.some((one) => isNamed(one, "p", "ul", "ol")))
    return [children.map(textOf).join("").trim()].filter(Boolean);
  return children.flatMap((one) => (isNamed(one, "p") ? [textOf(one).trim()] : []));
};

const itemsOf = (children: Node[]): string[] =>
  children.flatMap((one) => {
    if (!isNamed(one, "ul", "ol")) return [];
    const [, , ...items] = one;
    return items.map((item) => textOf(item).trim()).filter(Boolean);
  });

const linesOf = (nodes: Node[]): string[] =>
  nodes.flatMap((one) => {
    if (isNamed(one, "ul", "ol")) return itemsOf([one]).map((item) => `- ${item}`);
    const text = textOf(one).trim();
    return text ? [text] : [];
  });

const childrenOf = ([, , ...children]: ElementNode): Node[] =>
  children.filter((one) => isElement(one) || (typeof one === "string" && !!one.trim()));

const rowsOf = (children: Node[], name: "route" | "action"): { rows: ElementNode[]; rest: Node[] } => ({
  rows: children.filter((one) => isNamed(one, name)),
  rest: children.filter((one) => !isNamed(one, name)),
});

const ask = (node: ElementNode): PressAskCard | undefined => {
  const props = ASKS.ask.props.safeParse(node[1]).data;
  const [title, ...rest] = paragraphsOf(childrenOf(node));
  if (!props || !title) return undefined;
  const reason = rest.join(" ");
  return {
    kind: "ask",
    title,
    action: props.action,
    isDanger: !!props.danger,
    ...(reason ? { reason } : {}),
    ...(props.risk ? { risk: props.risk } : {}),
  };
};

const question = (node: ElementNode): PressQuestionCard | undefined => {
  const children = childrenOf(node);
  const [asked] = paragraphsOf(children);
  const options = itemsOf(children);
  if (!ASKS.question.props.safeParse(node[1]).success || !asked || !options.length) return undefined;
  return { kind: "question", question: asked, options };
};

const route = (node: ElementNode): PressRouteCard | undefined => {
  const props = ASKS["route-ask"].props.safeParse(node[1]).data;
  const { rows, rest } = rowsOf(childrenOf(node), "route");
  if (!props || (rows.length ? rest.length || props.to : !rest.length)) return undefined;
  const parsed = rows.map((row) => ASKS.route.props.safeParse(row[1]).data);
  if (parsed.some((one) => !one)) return undefined;
  return {
    kind: "route-ask",
    handover: rest,
    rows: parsed.flatMap((one) => (one ? [{ ticket: one.ticket, ...(one.to ? { to: one.to } : {}) }] : [])),
    ...(props.to ? { to: props.to } : {}),
    ...(props.why ? { why: props.why } : {}),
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
    ...(props.in ? { in: props.in } : {}),
    ...(props.ticket ? { ticket: props.ticket } : {}),
    ...(testing ? { testing } : {}),
    ...(thread ? { thread } : {}),
    ...(words.title ? { title: words.title } : {}),
    ...(words.sentence ? { sentence: words.sentence } : {}),
  };
  return NEEDS[act](action) ? action : undefined;
};

const ticketAction = (node: ElementNode): PressActionCard | undefined => {
  const props = ASKS["ticket-action"].props.safeParse(node[1]).data;
  const { rows, rest } = rowsOf(childrenOf(node), "action");
  if (!props) return undefined;
  if (!rows.length) {
    const one = props.action ? actionOf({ ...props, action: props.action }, rest) : undefined;
    return one ? { kind: "ticket-action", actions: [one], isRows: false } : undefined;
  }
  if (rest.length || Object.keys(props).length) return undefined;
  const actions = rows.map((row) => {
    const parsed = ASKS.action.props.safeParse(row[1]).data;
    return parsed && actionOf(parsed, childrenOf(row));
  });
  if (actions.some((one) => !one)) return undefined;
  return { kind: "ticket-action", actions: actions.flatMap((one) => (one ? [one] : [])), isRows: true };
};

const CARDS: Record<AskName, (node: ElementNode) => PressCard | undefined> = {
  ask,
  question,
  "route-ask": route,
  "ticket-action": ticketAction,
};

const cardOf = (node: ElementNode): PressCard | undefined => {
  const [tag] = node;
  return isAsk(tag) ? CARDS[tag](node) : undefined;
};

// One walk both sides count with, on the checked tree, so the page's nth card is the server's nth and a quote's never count.
const cardsOf = (nodes: Node[]): ElementNode[] =>
  nodes.flatMap((node): ElementNode[] => {
    if (!isElement(node) || node[0] === "blockquote") return [];
    if (isAsk(node[0])) return [node];
    const [, , ...children] = node;
    return cardsOf(children);
  });

const mayRoute = ({ author, to, hasRows, placeOf, teams }: PressRouteCheck): boolean => {
  if (author?.role === "EA") return true;
  if (!author?.role || !LEADS.includes(author.role) || hasRows || !to) return false;
  const place = placeOf(to);
  const home = Seated.domainOf(author, teams)?.toLowerCase();
  return !!place && place.kind !== "domain" && place.project === author.project && place.domain?.toLowerCase() === home;
};

const mayWrite = ({ card, ...seats }: PressWriteCheck): boolean =>
  card.kind !== "route-ask" || mayRoute({ ...seats, hasRows: !!card.rows.length, ...(card.to ? { to: card.to } : {}) });

// A lead's card that names a place outside its domain draws as written, so the gate runs on the raw tree that still holds the source.
const gate = (nodes: Node[], seats: PressSeats): Node[] =>
  nodes.flatMap((node): Node[] => {
    if (!isElement(node)) return [node];
    const [tag, attrs, ...children] = node;
    if (tag !== "route-ask") return [[tag, attrs, ...gate(children, seats)]];
    const to = typeof attrs.to === "string" ? attrs.to : undefined;
    const hasRows = children.some((one) => isNamed(one, "route"));
    return mayRoute({ ...seats, hasRows, ...(to ? { to } : {}) }) ? [node] : MarkdownTree.fallbackOf(node);
  });

const stamped = (node: ElementNode, stamp: Omit<PressStamp, "card" | "name">): ElementNode => {
  const card = cardOf(node);
  const [tag, attrs, ...children] = node;
  return card ? [tag, { ...attrs, press: { ...stamp, name: tag, card } }, ...children] : node;
};

interface CardWalk {
  next: { n: number };
  isQuoted: boolean;
}

const withCardsFrom = (nodes: Node[], { next, isQuoted }: CardWalk): Node[] =>
  nodes.map((node): Node => {
    if (!isElement(node)) return node;
    if (isAsk(node[0])) return isQuoted ? stamped(node, { isInert: true }) : stamped(node, { n: next.n++ });
    const [tag, attrs, ...children] = node;
    return [tag, attrs, ...withCardsFrom(children, { next, isQuoted: isQuoted || tag === "blockquote" })];
  });

const withCards = (nodes: Node[]): Node[] => withCardsFrom(nodes, { next: { n: 0 }, isQuoted: false });

export const Press = { cardOf, cardsOf, gate, linesOf, mayWrite, withCards };
