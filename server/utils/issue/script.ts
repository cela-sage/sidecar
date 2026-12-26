import { SidecarConfig } from "../../../lib/config.ts";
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
  /** The project whose lead it is from, or nothing where it is from Chief of Staff. */
  project?: string;
  text: string;
  /** The answers the user presses, with the id of the card they stand on. */
  options?: string[];
  card?: string;
}

const heardOf = (text: string): string =>
  `${SidecarConfig.userAtStart()} got this message from you, which Sidecar wrote because you could not: "${text}" It is said, so do not say it again.`;

/** Texts the user in the name of Chief of Staff or a Project Lead with nobody woken for it, and has that agent hear so with its next turn. */
const say = ({ card, options, project, text }: Scripting): string => {
  const sessions = liveSessions();
  const lead = ProjectLeads.lasting(project, sessions);
  const key = ProjectLeads.chatOf(project, sessions);
  Mac.show(MacWords.ofChat({ sessions, text, ...filled({ key: lead?.key }) }));
  Seen.first(key, Date.now());
  Scripted.write({ key, text, ...(options ? { ask: { choices: options, ...filled({ id: card }) } } : {}) });
  Seen.ended(key);
  if (lead) Tells.tell(lead.id, bySidecar(heardOf(text)));
  return key;
};

export const IssueScript = { say };
