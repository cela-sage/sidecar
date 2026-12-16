import type { AskSeedOf, AskSettled } from "../../../../shared/types/asks.ts";
import type { DeskAsk } from "../../../../shared/types/desk.ts";
import type { TaskFile } from "../../../../shared/types/workstream/state.ts";
import { Notices } from "../../../../shared/utils/notice.ts";
import { Workstreams } from "../../../../shared/utils/workstream/name.ts";
import { Threads } from "../../comment/thread.ts";
import { Desk } from "../../desk/index.ts";
import { TaskLane } from "../../workstream/lane.ts";
import type { AskSource } from "./source.ts";

const seedOf = (ask: DeskAsk): AskSeedOf<"escalation" | "hire"> => ({
  id: Notices.askId(ask.slug, ask.thread),
  kind: ask.kind,
  ...(ask.from ? { from: ask.from } : {}),
  slug: ask.slug,
  source: ask.thread,
  what: ask.kind === "hire" ? `Hire: ${ask.question}` : ask.question,
  detail: ask,
  options: ask.options.map((label) => ({ label })),
  at: ask.at,
});

const decidedOf = (file: TaskFile): AskSettled[] =>
  TaskLane.asksOf(Threads.read(file.path).threads).flatMap((one): AskSettled[] => {
    const { decision } = one.ask;
    if (!decision) return [];
    const question = String(one.body ?? "");
    const ask: DeskAsk = {
      slug: file.slug,
      title: file.title,
      ...(file.task.project ? { project: file.task.project } : {}),
      thread: String(one.id),
      kind: one.ask.kind,
      question,
      options: one.ask.options,
      ...(one.ask.from ? { from: one.ask.from } : {}),
      at: String(one.at),
    };
    return [{ seed: seedOf(ask), outcome: { how: "decided", at: decision.at, text: question } }];
  });

export const EscalationSource: AskSource = {
  kinds: ["escalation", "hire"],
  bySlug: true,
  read: (tasks) => {
    const files = tasks();
    return {
      open: Desk.asks(files.filter(({ task }) => !Workstreams.isArchived(task.state))).map(seedOf),
      settled: files.flatMap(decidedOf),
    };
  },
};
