import { SidecarConfig } from "../../../lib/config.ts";
import { Refusal } from "../../../lib/refusal.ts";
import type { Ask, AskType } from "../../../shared/types/asks.ts";
import { PullRequests } from "../../../shared/utils/pull-request.ts";
import { shorten } from "../../../shared/utils/text.ts";
import { Faces } from "../conversation/list/avatar.ts";
import { BlockedCalls } from "../permission/calls.ts";
import { Asks } from "./store.ts";

const SHOWN_CHARS = 80;
const DIRECT: AskType[] = ["mention", "permission", "question"];

const wordsOf = (ask: Ask): string => (ask.kind === "mention" ? ask.detail.text : ask.what);

const isSame = (one: Ask, other: Ask): boolean =>
  one.id !== other.id && PullRequests.isShared(wordsOf(one), wordsOf(other));

/** A stopped call asks for the very thing a post asked for, and its button is the one that does it, so the post gives way. */
const isCovered = (ask: Ask): boolean => ask.kind === "mention" && !!BlockedCalls.about(wordsOf(ask));

const shown = (): Ask[] => Asks.open().filter((ask) => !isCovered(ask));

const coveredBy = (command: string): string[] =>
  Asks.open().flatMap((one) =>
    one.kind === "mention" && PullRequests.isShared(command, wordsOf(one)) ? [one.id] : [],
  );

const isTold = (ask: Ask, open: Ask[]): boolean =>
  !!BlockedCalls.about(wordsOf(ask)) ||
  open.some((one) => DIRECT.includes(one.kind) && one.at < ask.at && isSame(one, ask));

const refuse = (who: string, what: string): never => {
  throw new Refusal(
    `${SidecarConfig.user()} already has ${who} about this PR to answer, "${shorten(what, SHOWN_CHARS)}", and one thing is asked once: wait for that answer, and say what else is new without asking`,
    2,
  );
};

const refuseAgain = (text: string): void => {
  const stopped = BlockedCalls.about(text);
  if (stopped) refuse("Chief of Staff's ask", stopped.facts.shown);
  const open = Asks.open().find((one) => DIRECT.includes(one.kind) && PullRequests.isShared(wordsOf(one), text));
  if (open) refuse(open.from ? `${Faces.nameOf(open.from)}'s ask` : "an ask", wordsOf(open));
};

export const SameAsks = { coveredBy, isTold, refuseAgain, shown };
