import type { HistoryEntry, HistoryKind, MentionWhere, Move, SaidBy } from "../types/history.ts";
import type { Role, Tester, TicketLabel, Who } from "../types/task.ts";
import { Workstreams } from "./workstream.ts";

export interface HistoryLine {
  lead: string;
  text: string;
  chips: string[];
  isDecision: boolean;
}

type Line = Omit<HistoryLine, "isDecision">;
type EntryOf = { [E in HistoryEntry as E["kind"]]: E };

const ROLE_NAME: Record<Role, string> = {
  EA: "the Chief of Staff",
  DL: "the Domain Lead",
  SL: "the Solution Lead",
  AL: "the Accountable Lead",
  IC: "the Individual Contributor",
};

const BY_NAME: Record<SaidBy, string> = { assistant: "The board assistant ", sidecar: "The sidecar " };
const LABEL_NAME: Record<TicketLabel, string> = { draft: "draft", refine: "to refine", refined: "refined" };
const REVIEWED: Record<Tester, string> = { qa: "QA passed it.", you: "Accepted it.", pr: "Merged it." };

const moved = (move?: Move): string[] => (move ? [`${move.was} to ${move.now}`] : []);

const listed = (parts: string[]): string =>
  parts.length < 2 ? (parts[0] ?? "") : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;

const toldWhom = (to: string, role?: Role): string => (role ? ROLE_NAME[role] : to);

const mentioner = (who: Who): string => {
  if (who === "YOU") return "You";
  if (who === "UNSEATED") return "A conversation with no seat";
  const name = ROLE_NAME[who];
  return `${name.charAt(0).toUpperCase()}${name.slice(1)}`;
};

const placed = (where: MentionWhere): string => {
  if (where.kind === "channel") return `in #${where.slug}`;
  if (where.kind === "ticket") return `in the assistant chat of ${where.slug}`;
  return "in a conversation";
};

const deciderLead = (who: string): string => (who === "YOU" ? "You decided: " : "Settled it: ");

const isMark = ({ move, who }: EntryOf["state"]): boolean => who === "YOU" && Workstreams.isArchived(move.now);

const testedBy = (testing: Tester[]): string =>
  testing.length ? `Tested by ${listed(testing.map((one) => Workstreams.TESTER_NAME[one]))}.` : "With no review.";

const movedTo = (entry: EntryOf["state"]): string => {
  const { move, testing } = entry;
  if (move.now === "running" && move.was === "waiting") return "Picked it back up.";
  if (move.now === "review") return "Handed it off for review.";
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
  const said = listed(parts);
  return `${said.charAt(0).toUpperCase()}${said.slice(1)}.`;
};

const LINES: { [K in HistoryKind]: (entry: EntryOf[K]) => Line } = {
  turn: ({ text }) => ({ lead: "", text, chips: ["turn"] }),
  "no-lead": ({ why }) => ({ lead: "No Domain Lead started: ", text: why, chips: ["failed"] }),
  onboard: ({ project, told }) => ({
    lead: told ? "Onboarded again on the user's word: " : "",
    text: told ?? `Onboarded ${project} again.`,
    chips: ["onboard"],
  }),
  message: ({ text, to, role }) => ({ lead: `You told ${toldWhom(to, role)}: `, text, chips: ["message"] }),
  state: (entry) => ({
    lead: "",
    text: stated(entry),
    chips: [...(isMark(entry) ? ["decision"] : []), ...moved(entry.move)],
  }),
  ticket: (entry) => ({ lead: "", text: ticketed(entry), chips: ["ticket"] }),
  review: ({ move, note, step, verdict }) => ({
    lead: verdict === "back" ? "Sent it back: " : "",
    text: verdict === "back" ? (note ?? "") : `${REVIEWED[step]}${note ? ` ${note}` : ""}`,
    chips: ["review", ...moved(move)],
  }),
  assign: ({ move, project }) => ({ lead: "", text: `Put it on ${project}.`, chips: moved(move) }),
  content: ({ by, parts }) => ({
    lead: by ? BY_NAME[by] : "",
    text: `${by ? "wrote" : "Edited"} ${parts.length ? listed(parts) : "the document"}.`,
    chips: ["content change"],
  }),
  ask: ({ ask, move, text }) => ({
    lead: ask === "hire" ? "Proposed a hire: " : "Escalated: ",
    text,
    chips: [...moved(move), "notified you"],
  }),
  judge: ({ move, pick, settled, text }) => ({
    lead: settled ? "Settled it: " : "Judged it: ",
    text,
    chips: [...(pick ? [`picked option ${pick}`] : []), ...(settled ? ["settled"] : []), ...moved(move)],
  }),
  decide: ({ move, text, who, recordedBy }) => ({
    lead: recordedBy ? `${recordedBy}, on your word: ` : deciderLead(who),
    text,
    chips: ["decision", ...moved(move)],
  }),
  rename: ({ now, was }) => ({ lead: "", text: `Renamed it ${now}, from ${was}.`, chips: ["renamed"] }),
  describe: ({ now }) => ({
    lead: now ? "Described it: " : "",
    text: now ?? "Cleared its description.",
    chips: ["described"],
  }),
  kind: ({ now }) => ({ lead: "", text: `Made it ${now}.`, chips: [now] }),
  domain: ({ now, was }) => ({
    lead: "",
    text: was ? `Moved it to ${now}, from ${was}.` : `Put it in ${now}.`,
    chips: ["domain"],
  }),
  allocate: ({ key, tokens }) => ({
    lead: "",
    text: `Gave \`${key}\` a line of ${Math.round(tokens / 1000)}k.`,
    chips: ["allocation"],
  }),
  raise: ({ key, model, effort, tokens }) => ({
    lead: "",
    text: `Raised \`${key}\` to ${model} at ${effort} effort, with a line of ${Math.round(tokens / 1000)}k.`,
    chips: ["raised"],
  }),
  hired: ({ team, text }) => ({ lead: `Hired for ${team}: `, text, chips: ["hire"] }),
  remove: ({ stopped }) => ({
    lead: "",
    text: stopped.length ? `Removed it, and stopped ${listed(stopped)}.` : "Removed it.",
    chips: ["removed"],
  }),
  offline: ({ name }) => ({ lead: "", text: `Took ${name} offline.`, chips: ["offline"] }),
  mention: ({ where, who }) => ({
    lead: "",
    text: `${mentioner(who)} mentioned it ${placed(where)}.`,
    chips: ["mention"],
  }),
  answer: ({ where, asked, text }) => ({
    lead: `You answered in #${where.slug}: `,
    text: `${text} · on "${asked}"`,
    chips: ["decision"],
  }),
  read: () => ({ lead: "", text: "Read the history.", chips: [] }),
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
