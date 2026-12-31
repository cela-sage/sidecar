import { upperFirst } from "es-toolkit";
import type { HistoryEntry, HistoryKind, MentionWhere, SaidBy } from "../../types/workstream/history.ts";
import type { Role, Tester, TicketLabel, Who } from "../../types/workstream/state.ts";
import { Workstreams } from "./name.ts";
import { andList } from "../text.ts";
import { Count } from "../count.ts";

export interface HistoryLine {
  lead: string;
  text: string;
  isDecision: boolean;
}

type Line = Omit<HistoryLine, "isDecision">;
type EntryOf = { [E in HistoryEntry as E["kind"]]: E };

const ROLE_NAME: Record<Role, string> = {
  EA: "Chief of Staff",
  PL: "the Project Lead",
  OA: "Sprout",
  DL: "the Domain Lead",
  AL: "the Accountable Lead",
  IC: "the Individual Contributor",
};

const BY_NAME: Record<SaidBy, string> = { assistant: "The board assistant ", sidecar: "Sidecar " };
const LABEL_NAME: Record<TicketLabel, string> = { draft: "draft", refine: "to refine", refined: "refined" };
const REVIEWED: Record<Tester, string> = { qa: "QA passed it.", you: "Accepted it.", pr: "Merged it." };

const toldWhom = (to: string, role?: Role): string => (role ? ROLE_NAME[role] : to);

const mentioner = (who: Who): string => {
  if (who === "YOU") return "You";
  return upperFirst(ROLE_NAME[who]);
};

const placed = (where: MentionWhere): string => {
  if (where.kind === "channel") return `in #${where.slug}`;
  if (where.kind === "ticket") return `in the assistant chat of ${where.slug}`;
  return "in a conversation";
};

const deciderLead = (who: string): string => (who === "YOU" ? "You decided: " : "Settled it: ");

const isMark = ({ move, who }: EntryOf["state"]): boolean => who === "YOU" && Workstreams.isArchived(move.now);

const testedBy = (testing: Tester[]): string =>
  testing.length ? `Tested by ${andList(testing.map((one) => Workstreams.TESTER_NAME[one]))}.` : "With no review.";

const movedTo = (entry: EntryOf["state"]): string => {
  const { move, testing } = entry;
  if (move.now === "running" && move.was === "waiting") return "Picked it back up.";
  if (move.now === "review") return `Handed it off for review.${testing ? ` ${testedBy(testing)}` : ""}`;
  if (move.now === "finished") return "Finished it, and it waits on your mark.";
  if (Workstreams.isArchived(move.now)) return isMark(entry) ? "You archived it." : "Archived it.";
  return testing ? `Moved it to ${move.now}. ${testedBy(testing)}` : `Moved it to ${move.now}.`;
};

const stated = (entry: EntryOf["state"]): string => {
  const { move, on, reason } = entry;
  if (move.now === "waiting") return `Waiting${on ? ` on ${on}` : ""}${reason ? `: ${reason}` : "."}`;
  return reason ? `${movedTo(entry)} ${reason}` : movedTo(entry);
};

const ticketed = ({ bug, label, priority, team }: EntryOf["ticket"]): string => {
  const marked = bug ? "marked it a bug" : "took its bug mark away";
  const parts = [
    ...(label ? [`labelled it ${LABEL_NAME[label]}`] : []),
    ...(priority ? [`set its priority to ${priority}`] : []),
    ...(typeof bug === "boolean" ? [marked] : []),
    ...(team ? [`gave it to #${team}`] : []),
  ];
  return `${upperFirst(andList(parts))}.`;
};

const askedLead = ({ again, ask }: EntryOf["ask"]): string => {
  if (again) return "Changed the question: ";
  return ask === "hire" ? "Proposed a hire: " : "Escalated: ";
};

const LINES: { [K in HistoryKind]: (entry: EntryOf[K]) => Line } = {
  turn: ({ text }) => ({ lead: "", text }),
  "no-lead": ({ why }) => ({ lead: "No Domain Lead started: ", text: why }),
  onboard: ({ project, told }) => ({
    lead: told ? "Onboarded again on the user's word: " : "",
    text: told ?? `Onboarded ${project} again.`,
  }),
  message: ({ text, to, role }) => ({ lead: `You told ${toldWhom(to, role)}: `, text }),
  state: (entry) => ({
    lead: "",
    text: stated(entry),
  }),
  ticket: (entry) => ({ lead: "", text: ticketed(entry) }),
  review: ({ note, step, verdict }) => ({
    lead: verdict === "back" ? "Sent it back: " : "",
    text: verdict === "back" ? (note ?? "") : `${REVIEWED[step]}${note ? ` ${note}` : ""}`,
  }),
  assign: ({ project }) => ({ lead: "", text: `Put it on ${project}.` }),
  content: ({ by, parts }) => ({
    lead: by ? BY_NAME[by] : "",
    text: `${by ? "wrote" : "Edited"} ${parts.length ? andList(parts) : "the document"}.`,
  }),
  ask: (entry) => ({ lead: askedLead(entry), text: entry.text }),
  withdraw: ({ ask, text }) => ({ lead: ask === "hire" ? "Withdrew the hire: " : "Withdrew the question: ", text }),
  judge: ({ settled, text }) => ({
    lead: settled ? "Settled it: " : "Judged it: ",
    text,
  }),
  decide: ({ text, who, recordedBy }) => ({
    lead: recordedBy ? `${recordedBy}, on your word: ` : deciderLead(who),
    text,
  }),
  rename: ({ now, was }) => ({ lead: "", text: `Renamed it ${now}, from ${was}.` }),
  describe: ({ now }) => ({
    lead: now ? "Described it: " : "",
    text: now ?? "Cleared its description.",
  }),
  kind: ({ now }) => ({ lead: "", text: `Made it ${now}.` }),
  domain: ({ now, was }) => ({
    lead: "",
    text: was ? `Moved it to ${now}, from ${was}.` : `Put it in ${now}.`,
  }),
  allocate: ({ key, tokens }) => ({
    lead: "",
    text: `Gave \`${key}\` a line of ${Count.whole(tokens)}.`,
  }),
  raise: ({ key, model, effort, tokens }) => ({
    lead: "",
    text: `Raised \`${key}\` to ${model} at ${effort} effort, with a line of ${Count.whole(tokens)}.`,
  }),
  hired: ({ team, text }) => ({ lead: `Hired for ${team}: `, text }),
  remove: ({ stopped }) => ({
    lead: "",
    text: stopped.length ? `Removed it, and stopped ${andList(stopped)}.` : "Removed it.",
  }),
  offline: ({ name }) => ({ lead: "", text: `Put ${name} to sleep.` }),
  mention: ({ where, who }) => ({
    lead: "",
    text: `${mentioner(who)} mentioned it ${placed(where)}.`,
  }),
  answer: ({ where, asked, text }) => ({
    lead: `You answered in #${where.slug}: `,
    text: `${text} · on "${asked}"`,
  }),
  read: () => ({ lead: "", text: "Read the history." }),
};

const lineOf = <K extends HistoryKind>(kind: K, entry: EntryOf[K]): Line => LINES[kind](entry);

const marked = (line: Line, by?: SaidBy): Line =>
  !by || line.lead
    ? line
    : { ...line, lead: BY_NAME[by], text: `${line.text.charAt(0).toLowerCase()}${line.text.slice(1)}` };

const proposed = (line: Line, proposedBy?: string): Line =>
  proposedBy ? { ...line, lead: `On ${proposedBy}'s card: ${line.lead}` } : line;

const of = (entry: HistoryEntry): HistoryLine => ({
  ...proposed(marked(lineOf(entry.kind, entry), entry.by), entry.proposedBy),
  isDecision:
    entry.kind === "answer" ||
    (entry.kind === "decide" && (entry.who === "YOU" || !!entry.recordedBy)) ||
    (entry.kind === "state" && isMark(entry)),
});

export const HistoryLines = { of };
