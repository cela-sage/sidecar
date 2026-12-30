import type { ElementNode } from "comark";
import z from "zod";
import { FollowedEvent, WaitEvent, type Waited, type WaitVerdict } from "../types/wait.ts";
import { Figures } from "./figure.ts";
import { filled } from "./filled.ts";

const Of = z.string().trim().min(1);
const Asked = z.object({ event: z.enum(WaitEvent), of: Of, about: Of.optional() });
const Props = z.strictObject({ event: z.enum(FollowedEvent), of: Of });
const Part = z.object({ ...Props.shape, text: z.string().default("") });

const SHOW = /^show:\s*(.+)$/;
const HEARD = "What you waited for";

export interface WaitPart extends Waited {
  shows?: string;
}

export interface WaitTold extends WaitVerdict {
  about?: string;
  isInherited?: boolean;
}

/** What a `::when` waits for, and the words that stand there once it happened. */
const partOf = ([, attrs]: ElementNode): WaitPart | undefined => {
  const { event, of, text = "" } = Part.safeParse(attrs).data ?? {};
  const [, shows] = SHOW.exec(Figures.itemsOf(text)?.[0] ?? "") ?? [];
  if (!event || !of || (text.trim() && !shows)) return undefined;
  return { event, of, ...filled({ shows }) };
};

const isSame = (one: Waited, other: Waited): boolean =>
  one.event === other.event && one.of.toLowerCase() === other.of.toLowerCase();

const textOf = ({ about, isInherited, isMet, line }: WaitTold): string => {
  const heard = `${isMet ? "happened" : "can't happen any more"}: ${line}.`;
  const [waited, wrote] = isInherited
    ? ["What an agent who has left waited for", "It is yours now. They"]
    : [HEARD, "You"];
  return `${waited} ${heard}${about ? ` ${wrote} wrote down: ${about}` : ""}`;
};

const ranOf = (told: string): string => `${HEARD} is over. ${told}`;

const isTold = (words: string): boolean => words.startsWith(HEARD);

export const Waiting = { Asked, Props, isSame, isTold, partOf, ranOf, textOf };
