import type { ElementNode } from "comark";
import z from "zod";
import { CardId, CommandLine } from "../../types/conversation/turn/message.ts";
import { Figures } from "../figure.ts";
import { filled } from "../filled.ts";
import { Pulls } from "../pull/index.ts";
import { PressName } from "./control.ts";
import { PressNodes } from "./node.ts";

const PULL_ACTS = ["merge", "squash", "rebase", "close"] as const;
export type PullAct = (typeof PULL_ACTS)[number];

export type PressDeed =
  | { kind: "run"; command: string }
  | { kind: "ticket"; act: "close" | "start"; ticket: string }
  | { kind: "ticket"; act: "create"; in: string; title: string }
  | { kind: "pull"; act: PullAct; of: string }
  | { kind: "open"; to: string }
  | { kind: "show"; words: string }
  | { kind: "tell"; words: string };

type Kind = PressDeed["kind"];

export type PressValues = Record<string, string>;

export interface PressButton {
  deeds: PressDeed[];
  label: string;
  name?: string;
  title?: string;
  warn?: string;
}

export interface PressButtonsCard {
  kind: "buttons";
  buttons: PressButton[];
}

const Word = z.string().trim().min(1);

export const ButtonProps = z.strictObject({
  label: Word,
  id: CardId.optional(),
  name: PressName.optional(),
  title: Word.optional(),
  warn: Word.optional(),
});

const Body = z.object({ text: z.string().default("") });

const LINE = /^(\w+):\s*(.+)$/;
const MOVE = /^(close|start)\s+(\S+)$/;
const CREATE = /^create\s+(\S+):\s+(.+)$/;
const NAMED = /\$(?:\{([a-z][a-z0-9_]*)\}|([a-z][a-z0-9_]*))/g;
const DRAWN = /\bdata-press=["']?([\w-]+)/g;
const SERVED = new Set<Kind>(["pull", "run", "ticket"]);

const PullDeed = z.tuple([z.enum(PULL_ACTS), Pulls.Named]);

const ticket = (given: string): PressDeed | undefined => {
  const [, place, title] = CREATE.exec(given) ?? [];
  if (place && title) return { kind: "ticket", act: "create", in: place, title };
  const [, act, id] = MOVE.exec(given) ?? [];
  return id ? { kind: "ticket", act: act === "close" ? "close" : "start", ticket: id } : undefined;
};

const pull = (given: string): PressDeed | undefined => {
  const [act, of] = PullDeed.safeParse(given.split(/\s+/)).data ?? [];
  return act && of ? { kind: "pull", act, of } : undefined;
};

const run = (given: string): PressDeed | undefined => {
  const command = CommandLine.safeParse(given).data;
  return command ? { kind: "run", command } : undefined;
};

const READS: Record<Kind, (given: string) => PressDeed | undefined> = {
  open: (to) => ({ kind: "open", to }),
  pull,
  run,
  show: (words) => ({ kind: "show", words }),
  tell: (words) => ({ kind: "tell", words }),
  ticket,
};

const isKind = (word: string): word is Kind => Object.hasOwn(READS, word);

const deedOf = (item: string): PressDeed | undefined => {
  const [, kind = "", given = ""] = LINE.exec(item) ?? [];
  return isKind(kind) ? READS[kind](given.trim()) : undefined;
};

const deedsOf = (text: string): PressDeed[] | undefined => {
  const items = Figures.itemsOf(text)?.map(deedOf);
  const deeds = items?.flatMap((deed) => deed ?? []) ?? [];
  const isOnce = (kind: Kind): boolean => deeds.filter((deed) => deed.kind === kind).length < 2;
  if (!items || deeds.length < items.length) return undefined;
  return isOnce("run") && isOnce("show") && isOnce("tell") && isOnce("open") ? deeds : undefined;
};

const buttonOf = ([, attrs]: ElementNode): PressButton | undefined => {
  const { text, ...given } = attrs;
  const props = ButtonProps.safeParse(given).data;
  const deeds = deedsOf(Body.parse({ text }).text);
  if (!props || !deeds) return undefined;
  const { label, name, title, warn } = props;
  return { deeds, label, ...filled({ name, title, warn }) };
};

const cardOf = (node: ElementNode): PressButtonsCard | undefined => {
  const nodes = node[0] === "button" ? [node] : PressNodes.childrenOf(node).filter(PressNodes.isElement);
  const buttons = nodes.flatMap((one) => buttonOf(one) ?? []);
  return buttons.length && buttons.length === nodes.length ? { kind: "buttons", buttons } : undefined;
};

const fill = (text: string, values: PressValues): string =>
  text.replace(NAMED, (raw, braced?: string, bare?: string) => values[braced ?? bare ?? ""] ?? raw);

/** The names a text takes a value for, such as `note` in `$note`. */
const namesIn = (text: string): string[] =>
  [...text.matchAll(NAMED)].flatMap(([, braced, bare]) => braced ?? bare ?? []);

const rename = (text: string, nameOf: (name: string) => string): string =>
  text.replace(NAMED, (_raw, braced?: string, bare = "") => (braced ? `\${${nameOf(braced)}}` : `$${nameOf(bare)}`));

/** What a press leaves to the server, so its line in the chat has a state. */
const isServed = ({ deeds }: PressButton): boolean => deeds.some(({ kind }) => SERVED.has(kind));

const deed = <K extends Kind>({ deeds }: PressButton, kind: K): Extract<PressDeed, { kind: K }> | undefined =>
  deeds.find((one): one is Extract<PressDeed, { kind: K }> => one.kind === kind);

/** The buttons that a drawing in the message presses, by name. */
const drawnIn = (message: string): string[] => [
  ...new Set([...message.matchAll(DRAWN)].flatMap(([, name]) => name ?? [])),
];

/** Whether a drawing in the same message is what presses it, and brings the values it needs. */
const isDrawn = ({ name }: PressButton, message: string): boolean => !!name && drawnIn(message).includes(name);

const aboutOf = ({ label, title }: PressButton): string => title ?? label;

export const PressButtons = { aboutOf, buttonOf, cardOf, deed, drawnIn, fill, isDrawn, isServed, namesIn, rename };
