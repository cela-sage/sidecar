import { SidecarConfig } from "../../../lib/config.ts";
import { Refusal } from "../../../lib/refusal.ts";
import type { Ask, AskType } from "../../../shared/types/asks.ts";
import { PullRequests } from "../../../shared/utils/pull-request.ts";
import { shorten } from "../../../shared/utils/text.ts";
import { Faces } from "../conversation/list/avatar.ts";
import { Asks } from "./store.ts";

const SHOWN_CHARS = 80;
const DIRECT: AskType[] = ["block", "mention", "permission", "question"];

const wordsOf = (ask: Ask): string => (ask.kind === "mention" ? ask.detail.text : ask.what);

const isSame = (one: Ask, other: Ask): boolean =>
  one.id !== other.id && PullRequests.isShared(wordsOf(one), wordsOf(other));

/** A stopped call asks for the very thing a post asked for, and its button is the one that does it, so the post gives way. */
const isCovered = (ask: Ask, open: Ask[]): boolean =>
  ask.kind === "mention" && open.some((one) => one.kind === "block" && isSame(one, ask));

const shown = (open = Asks.open()): Ask[] => open.filter((ask) => !isCovered(ask, open));

const coveredBy = (id: string): string[] => {
  const open = Asks.open();
  const block = open.find((one) => one.id === id && one.kind === "block");
  return block ? open.flatMap((one) => (one.kind === "mention" && isSame(block, one) ? [one.id] : [])) : [];
};

const isTold = (ask: Ask, open: Ask[]): boolean =>
  open.some((one) => DIRECT.includes(one.kind) && one.at < ask.at && isSame(one, ask));

const refuseAgain = (text: string): void => {
  const open = Asks.open().find((one) => DIRECT.includes(one.kind) && PullRequests.isShared(wordsOf(one), text));
  if (!open) return;
  const who = open.from ? `${Faces.nameOf(open.from)}'s ask` : "an ask";
  throw new Refusal(
    `${SidecarConfig.user()} already has ${who} about this pull request to answer, "${shorten(wordsOf(open), SHOWN_CHARS)}", and one thing is asked once: wait for that answer, and say what else is new without asking`,
    2,
  );
};

export const SameAsks = { coveredBy, isTold, refuseAgain, shown };
