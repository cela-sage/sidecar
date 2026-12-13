import type { ElementNode, Node } from "comark";
import z from "zod";
import type { Seat } from "../types/session.ts";
import { Tester, type Role } from "../types/task.ts";
import { Seated } from "./seated.ts";

type Element = ElementNode;

const AskName = ["ask", "question", "route-ask", "ticket-action"] as const;
type AskName = (typeof AskName)[number];

const TicketAct = ["create", "start", "decide", "hire", "review", "close"] as const;
type TicketAct = (typeof TicketAct)[number];

const ROWS = { route: "route-ask", action: "ticket-action" } as const;

const WRITERS: Record<AskName, readonly Role[] | "any"> = {
  ask: "any",
  question: "any",
  "route-ask": ["EA", "DL", "SL", "AL"],
  "ticket-action": "any",
};

const LEADS: readonly Role[] = ["DL", "SL", "AL"];

const Word = z.string().trim().min(1);
const Flag = z.literal(true).optional();

const Props = {
  ask: z.strictObject({ action: Word, risk: Word.optional(), danger: Flag }),
  question: z.strictObject({}),
  "route-ask": z.strictObject({ to: Word.optional(), why: Word.optional() }),
  route: z.strictObject({ ticket: Word, to: Word.optional() }),
  action: z.strictObject({
    create: Flag,
    start: Flag,
    decide: Flag,
    hire: Flag,
    review: Flag,
    close: Flag,
    in: Word.optional(),
    ticket: Word.optional(),
    testing: Word.optional(),
    thread: Word.optional(),
  }),
};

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

export interface PressWriteCheck {
  card: PressCard;
  author?: Seat;
  placeOf: (to: string) => PressPlace | undefined;
  teams: ReadonlyMap<string, string>;
}

const isAsk = (tag: string): tag is AskName => AskName.some((one) => one === tag);

const isElement = (node: Node): node is Element => typeof node !== "string" && typeof node[0] === "string";

const isNamed = (node: Node, ...tags: string[]): node is Element => isElement(node) && tags.includes(node[0]);

const boundOf = (value: unknown): unknown => {
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
};

// comark hands a bare flag as ":create": "true", and the sidecar stamps its own data-* marks beside the props.
const propsOf = (attrs: Record<string, unknown>): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(attrs).flatMap(([key, value]) => {
      if (key.startsWith("data-")) return [];
      return key.startsWith(":") ? [[key.slice(1), boundOf(value)]] : [[key, value]];
    }),
  );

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

const childrenOf = ([, , ...children]: Element): Node[] =>
  children.filter((one) => isElement(one) || (typeof one === "string" && !!one.trim()));

const rowsOf = (children: Node[], name: keyof typeof ROWS): { rows: Element[]; rest: Node[] } => ({
  rows: children.filter((one) => isNamed(one, name)),
  rest: children.filter((one) => !isNamed(one, name)),
});

const ask = (node: Element): PressAskCard | undefined => {
  const props = Props.ask.safeParse(propsOf(node[1])).data;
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

const question = (node: Element): PressQuestionCard | undefined => {
  const children = childrenOf(node);
  const [asked] = paragraphsOf(children);
  const options = itemsOf(children);
  if (!Props.question.safeParse(propsOf(node[1])).success || !asked || !options.length) return undefined;
  return { kind: "question", question: asked, options };
};

const route = (node: Element): PressRouteCard | undefined => {
  const props = Props["route-ask"].safeParse(propsOf(node[1])).data;
  const { rows, rest } = rowsOf(childrenOf(node), "route");
  if (!props || (rows.length ? rest.length || props.to : !rest.length)) return undefined;
  const parsed = rows.map((row) => Props.route.safeParse(propsOf(row[1])).data);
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

const testersOf = (given?: string): Tester[] | undefined => {
  if (!given) return undefined;
  const parsed = z.array(z.enum(Tester)).safeParse(given.split(",").map((one) => one.trim()));
  return parsed.data;
};

const actionOf = (attrs: Record<string, unknown>, children: Node[]): PressAction | undefined => {
  const props = Props.action.safeParse(propsOf(attrs)).data;
  const acts = TicketAct.filter((one) => props?.[one] === true);
  const [act] = acts;
  if (!props || !act || acts.length > 1) return undefined;
  const testing = testersOf(props.testing);
  if (props.testing && (!testing || act !== "start")) return undefined;
  if (props.thread && act !== "decide" && act !== "hire") return undefined;
  const [first, ...rest] = paragraphsOf(children);
  const words =
    act === "create" ? { title: first, sentence: rest.join(" ") } : { sentence: [first, ...rest].join(" ") };
  const action: PressAction = {
    act,
    ...(props.in ? { in: props.in } : {}),
    ...(props.ticket ? { ticket: props.ticket } : {}),
    ...(testing ? { testing } : {}),
    ...(props.thread ? { thread: props.thread } : {}),
    ...(words.title ? { title: words.title } : {}),
    ...(words.sentence ? { sentence: words.sentence } : {}),
  };
  return NEEDS[act](action) ? action : undefined;
};

const ticketAction = (node: Element): PressActionCard | undefined => {
  const { rows, rest } = rowsOf(childrenOf(node), "action");
  if (!rows.length) {
    const one = actionOf(node[1], rest);
    return one ? { kind: "ticket-action", actions: [one], isRows: false } : undefined;
  }
  if (rest.length || Object.keys(propsOf(node[1])).length) return undefined;
  const actions = rows.map((row) => actionOf(row[1], childrenOf(row)));
  if (actions.some((one) => !one)) return undefined;
  return { kind: "ticket-action", actions: actions.flatMap((one) => (one ? [one] : [])), isRows: true };
};

const CARDS: Record<AskName, (node: Element) => PressCard | undefined> = {
  ask,
  question,
  "route-ask": route,
  "ticket-action": ticketAction,
};

const cardOf = (node: Element): PressCard | undefined => {
  const [tag] = node;
  return isAsk(tag) ? CARDS[tag](node) : undefined;
};

// One walk both sides count with, so the page's nth card is the server's nth: a quote's cards draw inert and never count.
const cardsOf = (nodes: Node[]): Element[] =>
  nodes.flatMap((node): Element[] => {
    if (!isElement(node) || node[0] === "blockquote") return [];
    if (isAsk(node[0])) return [node];
    const [, , ...children] = node;
    return cardsOf(children);
  });

const mayWrite = ({ card, author, placeOf, teams }: PressWriteCheck): boolean => {
  if (card.kind !== "route-ask" || author?.role === "EA") return true;
  if (!author?.role || !LEADS.includes(author.role) || card.rows.length || !card.to) return false;
  const place = placeOf(card.to);
  const home = Seated.domainOf(author, teams)?.toLowerCase();
  return !!place && place.kind !== "domain" && place.project === author.project && place.domain?.toLowerCase() === home;
};

export const Press = { AskName, ROWS, TicketAct, WRITERS, cardOf, cardsOf, mayWrite };
