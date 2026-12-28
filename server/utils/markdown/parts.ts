import type { ElementNode, Node } from "comark";
import { textContent } from "comark/utils";
import type { Waited } from "../../../shared/types/wait.ts";
import { InkRegistry, MarkdownTree } from "../../../shared/utils/markdown/index.ts";
import { PressButtons, PressControls, PressNodes } from "../../../shared/utils/press/index.ts";
import { Pulls } from "../../../shared/utils/pull/index.ts";
import { Waiting } from "../../../shared/utils/wait.ts";

export interface PressPartsRead {
  isKnown: (of: string) => boolean;
  nodes: Node[];
  text: string;
}

const NAME = /^\s*:{2,}([\w-]+)/;

const elementsOf = (nodes: Node[]): ElementNode[] =>
  nodes.filter(PressNodes.isElement).flatMap((node) => [node, ...elementsOf(PressNodes.childrenOf(node))]);

const unreadOf = (node: ElementNode): string => {
  const [, name = ""] = NAME.exec(textContent(node)) ?? [];
  const entry = InkRegistry.of(name);
  if (!entry) return `There is no component called ${name}.`;
  return `The ${name} does not read. It is ${entry.summary}, such as:\n${entry.example ?? ""}\n`;
};

const controlsWrong = (nodes: Node[], hasButton: boolean): string[] => {
  const names = PressControls.of(nodes).map(({ name }) => name);
  if (names.length && !hasButton)
    return [`Nothing reads what they set in ${names.join(", ")}, so the message needs a button too.`];
  return names.filter((name, at) => names.indexOf(name) < at).map((name) => `Two controls are called ${name}.`);
};

const followedWrong = (elements: ElementNode[], isKnown: PressPartsRead["isKnown"]): string[] =>
  elements.flatMap(([tag, { of }]) => {
    if (tag !== "status" || typeof of !== "string" || Pulls.Named.safeParse(of).success || isKnown(of)) return [];
    return `A status follows a pull request, a ticket or an agent, and ${of} is none of them.`;
  });

/** What an agent wrote that the user would see as raw text, or could press with nothing behind it. */
const wrongIn = ({ isKnown, nodes, text }: PressPartsRead): string[] => {
  const elements = elementsOf(nodes);
  const unread = elements.filter(([tag]) => tag === MarkdownTree.WRITTEN).map(unreadOf);
  if (unread.length) return unread;
  const buttons = elements.flatMap((node) => (node[0] === "button" ? (PressButtons.buttonOf(node) ?? []) : []));
  const missing = PressButtons.drawnIn(text).filter((drawn) => !buttons.some(({ name }) => name === drawn));
  return [
    ...controlsWrong(nodes, buttons.length > 0),
    ...missing.map((name) => `The drawing presses ${name}, and no button in the message has that name.`),
    ...followedWrong(elements, isKnown),
  ];
};

/** Whether it holds a button, which asks for an answer as much as a question does. */
const isAsking = (nodes: Node[]): boolean => elementsOf(nodes).some(([tag]) => tag === "button");

/** What a message waits for, which its agent hears of once it happens. */
const waitsOf = (nodes: Node[]): Waited[] =>
  elementsOf(nodes).flatMap((node) => {
    const { event, of } = (node[0] === "when" && Waiting.partOf(node)) || {};
    return event && of ? { event, of } : [];
  });

export const PressParts = { isAsking, waitsOf, wrongIn };
