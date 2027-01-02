import { SidecarConfig } from "../../../lib/config.ts";
import type { MessageAsk } from "../../../shared/types/conversation/turn/message.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { liveSessions } from "../conversation/list/index.ts";
import { Seen } from "../conversation/list/seen.ts";
import { bySidecar } from "../conversation/reach/marker.ts";
import { Scripted } from "../conversation/row/scripted.ts";
import { Mac } from "../notice/mac.ts";
import { MacWords } from "../notice/words.ts";
import { ProjectLeads } from "../project/lead.ts";
import { Tells } from "../review/keep/tell.ts";

export interface Scripting {
  project?: string;
  text: string;
  options?: string[];
  card?: string;
  isGuarded?: boolean;
  told?: string;
  at?: number;
}

export interface ScriptSaid {
  at: number;
  chat: string;
}

interface Rung extends Pick<Scripting, "isGuarded" | "options" | "text"> {
  key: string;
}

export type ScriptRewording = Pick<Scripting, "options" | "text"> & { card: string; chat: string };

const heardOf = ({ text, told }: Pick<Scripting, "text" | "told">): string =>
  [
    `${SidecarConfig.userAtStart()} got this message from you, which Sidecar wrote: "${text}" It is said, so do not say it again.`,
    ...(told ? [told] : []),
  ].join(" ");

const askOf = ({ card, options }: Pick<Scripting, "card" | "options">): { ask?: MessageAsk } =>
  options ? { ask: { choices: options.map((label) => ({ label })), ...filled({ id: card }) } } : {};

// Each message Sidecar writes is about something else, so one that waits for an answer never takes the place of another.
const ring = (turn: string, { isGuarded = false, key, options = [], text }: Rung): void => {
  const sessions = liveSessions();
  const asked = { card: 0, isGuarded, options: options.map((label) => ({ label })), question: text, turn, words: "" };
  const notice = options.length
    ? { ...MacWords.ofQuestion({ asked, key, sessions }), asker: turn }
    : MacWords.ofChat({ key, sessions, text, turn });
  void Mac.show(notice).catch((error: unknown) => console.error("[notice] could not tell the Mac", error));
};

const say = ({ at = Date.now(), card, isGuarded, options, project, text, told }: Scripting): string => {
  const sessions = liveSessions();
  const lead = ProjectLeads.lasting(project, sessions);
  const key = ProjectLeads.chatOf(project, sessions);
  Seen.first(key, at);
  const turn = Scripted.write({ key, text, ...filled({ card }), ...askOf({ card, options }) });
  Seen.ended(key, at);
  ring(turn, { key, text, ...filled({ isGuarded, options }) });
  if (lead) Tells.tell(lead.id, bySidecar(heardOf({ text, told })));
  return key;
};

/** A message the user has not read yet leaves no dot and no notification behind, unless something else is new there. */
const unsay = ({ at, chat }: ScriptSaid): void => {
  if (Seen.isAlone(chat, at)) Seen.see(chat, at);
};

const reword = ({ card, chat, options, text }: ScriptRewording): void =>
  Scripted.reword({ key: chat, card, text, ...askOf({ card, options }) });

export const IssueScript = { reword, say, unsay };
