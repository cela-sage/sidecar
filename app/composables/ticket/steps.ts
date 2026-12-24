import type { ComputedRef } from "vue";
import { TicketBoard } from "~/utils/ticket/board";
import type { TaskMeta } from "~/utils/workstream/look";

export type TicketStepState = "done" | "now" | "next";

export interface TicketStep {
  key: string;
  name: string;
  state: TicketStepState;
  who?: string;
  /** The ticket of its own this step is. */
  slug?: string;
}

export interface TicketSteps {
  isLive: ComputedRef<boolean>;
  /** What is being done, or how much of it is, and nothing where there are no steps. */
  line: ComputedRef<string>;
  steps: ComputedRef<TicketStep[]>;
}

const STATE_OF = { completed: "done", in_progress: "now", pending: "next" } as const;

const stateOf = (one: TaskMeta): TicketStepState => {
  const at = TicketBoard.columnOf(one.task);
  if (at === "done") return "done";
  return at === "next" ? "next" : "now";
};

export const useTicketSteps = (metaOf: () => TaskMeta): TicketSteps => {
  const sc = useSidecar();
  const boards = $boards();
  const talk = $ticketTalk();

  const nameBy = (key?: string): string | undefined => {
    const session = sc.sessions.value.find((one) => one.key === key);
    return session && (session.agent?.name ?? nameOf(session));
  };

  const tasks = computed(() => (metaOf().task.state === "running" ? TicketBoard.subtasksOf(boards.all, metaOf()) : []));
  const steps = computed((): TicketStep[] => [
    ...TicketBoard.childrenOf(sc.catalogue.value, metaOf().slug).map((one) => ({
      key: one.slug,
      name: one.title,
      slug: one.slug,
      state: stateOf(one),
      ...(one.task.team ? { who: `# ${Tasks.nameOf(sc.catalogue.value, one.task.team).name}` } : {}),
    })),
    ...tasks.value.map(({ id, owner: key, status, subject }) => {
      const who = nameBy(key);
      return { key: id, name: subject, state: STATE_OF[status], ...(who ? { who } : {}) };
    }),
  ]);

  const doing = computed(() => tasks.value.find((one) => one.status === "in_progress"));
  const line = computed(() => {
    if (talk.isWriting) return "Writing it up";
    if (doing.value) return doing.value.doing ?? doing.value.subject;
    if (!steps.value.length) return "";
    return `${steps.value.filter((one) => one.state === "done").length} of ${steps.value.length} done`;
  });
  const isLive = computed(() => talk.isWriting || !!doing.value);

  return { isLive, line, steps };
};
