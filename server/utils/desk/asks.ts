import { Threads } from "../comment/thread.ts";
import type { DeskAsk } from "../../../shared/types/desk.ts";
import type { AskThread, TaskFile } from "../../../shared/types/workstream/state.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Ask } from "../workstream/ask.ts";
import { DeskHandoff } from "./handoff.ts";

const climbedAtOf = ({ ask: { verdict } }: AskThread): string | undefined =>
  verdict?.who === "DL" ? verdict.at : undefined;

const askOf = ({ slug, task, title }: TaskFile, thread: AskThread): DeskAsk => ({
  slug,
  title,
  ...filled({ project: task.project }),
  thread: String(thread.id),
  kind: thread.ask.kind,
  question: Ask.questionOf(thread),
  options: thread.ask.options,
  ...filled({ from: thread.ask.from }),
  at: String(thread.at),
  ...filled({ climbedAt: climbedAtOf(thread) }),
});

const asks = (files: TaskFile[]): DeskAsk[] =>
  files.flatMap((file) =>
    Ask.of(Threads.read(file.path))
      .filter((one) => one.status !== "resolved")
      .map((one) => askOf(file, one)),
  );

export const Desk = {
  askOf,
  asks,
  cancelHandoff: DeskHandoff.cancel,
  cancelLead: DeskHandoff.cancelLead,
  handOff: DeskHandoff.schedule,
  lead: DeskHandoff.lead,
};
