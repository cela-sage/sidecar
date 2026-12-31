import { SidecarConfig } from "../../../../lib/config.ts";
import type { TicketCard, TicketComment } from "../../../../shared/types/ticket.ts";
import type { HistoryEntry } from "../../../../shared/types/workstream/history.ts";
import type { LaneShown } from "../../../../shared/types/workstream/lane.ts";
import type { AskThread, TaskFile } from "../../../../shared/types/workstream/state.ts";
import { Answers } from "../../../../shared/utils/answer.ts";
import { clip } from "../../../../shared/utils/text.ts";
import { When } from "../../../../shared/utils/when.ts";
import { HistoryLines } from "../../../../shared/utils/workstream/history.ts";
import { Workstreams } from "../../../../shared/utils/workstream/name.ts";
import { Faces } from "../../conversation/list/avatar.ts";
import { TicketTasks } from "../../ticket/card/tasks.ts";
import { TaskTesting } from "./testing.ts";

const LINE = 110;
const LAST = 20;

const entry = (one: HistoryEntry): string => {
  const { lead, text } = HistoryLines.of(one);
  const [said = ""] = `${lead}${text}`.split("\n");
  return `  ${When.stamp(one.at).padEnd(15)} ${one.who.padEnd(4)} ${clip(said, LINE)}`;
};

const question = ({ ask, body, n }: AskThread): string[] => {
  const { from, kind, options, verdict } = ask;
  const judge = Workstreams.SETTLER_NAME[Workstreams.settlerOf(verdict?.who)];
  return [
    `  #${String(n)} ${kind}${from ? ` from ${from}` : ""}: ${String(body)}`,
    ...(verdict ? [`     ${judge}: ${verdict.text}`] : []),
    ...options.map(
      (one, i) => `     ${i + 1}. ${Answers.lineOf(one)}${verdict?.pick === i + 1 ? `  (${judge}'s pick)` : ""}`,
    ),
  ];
};

const ticket = ({ task }: TaskFile): string[] => {
  if (!Workstreams.isTicket(task)) return [];
  const { bug, domain, parent, priority, team } = task;
  const told = [
    bug ? "bug" : Workstreams.labelOf(task),
    ...(priority ? [`${priority} priority`] : []),
    ...(domain ? [`domain ${domain}`] : []),
    ...(team ? [`with #${team}`] : []),
    ...(parent ? [`part of ${parent}`] : []),
    ...TaskTesting.told(task),
  ];
  return [told.join(" · ")];
};

const tasks = ({ tasks: all }: TicketCard): string[] =>
  all.map(({ name, state, who }) => `  ${state.padEnd(4)}  ${name}${who ? ` (${Faces.nameOf(who)})` : ""}`);

const cardOf = ({ slug }: TaskFile): string[] => {
  const card = TicketTasks.of(slug);
  return card.tasks.length ? ["", "Its tasks", ...tasks(card)] : [];
};

const lane = ({ file, entries, asks, place }: LaneShown): string => {
  const { kind, lead, project, state } = file.task;
  const open = asks.filter(({ status }) => status !== "resolved");
  const decisions = entries.filter((one) => HistoryLines.of(one).isDecision);
  const shown = entries.filter((one) => one.kind !== "read");
  const where = [
    project ?? "inbox",
    state,
    ...(kind ? [kind] : []),
    ...(lead ? [`lead ${lead}`] : []),
    ...(place?.domain ? [`domain ${place.domain}`] : []),
    ...(place?.seats ?? []).map(({ seat, held, cap }) => `${held} of ${cap} ${seat}`),
  ].join(" · ");
  return [
    `${file.title}  ${where}`,
    ...ticket(file),
    ...(file.description ? [file.description] : []),
    `Its page: ${file.path}`,
    ...cardOf(file),
    ...(open.length ? ["", "Waits on a decision", ...open.flatMap(question)] : []),
    ...(decisions.length ? ["", `${SidecarConfig.userAtStart()}'s decisions`, ...decisions.map(entry)] : []),
    "",
    shown.length ? `History, newest first, ${shown.length} entries` : "No history yet.",
    ...shown.slice(-LAST).reverse().map(entry),
  ].join("\n");
};

const comment = ({ at, who, from, kind, text, attachments = [] }: TicketComment): string =>
  [
    [When.stamp(at), from ? `${from} (${who})` : who, ...(kind ? [`[${kind}]`] : [])].join(" · "),
    ...(text ? [text] : []),
    ...attachments.map(({ name, path }) => `  attachment: ${name} (${path})`),
  ].join("\n");

const comments = (all: TicketComment[]): string => all.map(comment).join("\n\n") || "No comments yet.";

export const TaskShown = { comments, entry, lane, tasks };
