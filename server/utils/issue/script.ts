import { SidecarConfig } from "../../../lib/config.ts";
import type { MessageAsk } from "../../../shared/types/conversation/turn/message.ts";
import { Unsaid } from "../../../shared/utils/conversation/unsaid.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Plain } from "../../../shared/utils/plain.ts";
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
  told?: string;
  at?: number;
}

export interface ScriptSaid {
  at: number;
  chat: string;
}

export type ScriptRewording = Pick<Scripting, "options" | "text"> & { card: string; chat: string };

const heardOf = ({ text, told }: Pick<Scripting, "text" | "told">): string =>
  [
    `${SidecarConfig.userAtStart()} got this message from you, which Sidecar wrote: "${text}" It is said, so do not say it again.`,
    ...(told ? [told] : []),
  ].join(" ");

const askOf = ({ card, options }: Pick<Scripting, "card" | "options">): { ask?: MessageAsk } =>
  options ? { ask: { choices: options.map((label) => ({ label })), ...filled({ id: card }) } } : {};

const say = ({ at = Date.now(), card, options, project, text, told }: Scripting): string => {
  const sessions = liveSessions();
  const lead = ProjectLeads.lasting(project, sessions);
  const key = ProjectLeads.chatOf(project, sessions);
  Mac.show(MacWords.ofChat({ sessions, text: Plain.of(text), ...filled({ key: lead?.key }) }));
  Seen.first(key, at);
  Scripted.write({ key, text, ...filled({ card }), ...askOf({ card, options }) });
  Seen.ended(key, at);
  if (lead) Tells.tell(lead.id, bySidecar(heardOf({ text, told })));
  return key;
};

/** A message the user has not read yet leaves no dot and no notification behind, unless something else is new there. */
const unsay = ({ at, chat }: ScriptSaid): void => {
  if (!Seen.isAlone(chat, at)) return;
  Seen.see(chat, at);
  Mac.clear(MacWords.chatId(Unsaid.is(chat) ? undefined : chat));
};

const reword = ({ card, chat, options, text }: ScriptRewording): void =>
  Scripted.reword({ key: chat, card, text, ...askOf({ card, options }) });

export const IssueScript = { reword, say, unsay };
