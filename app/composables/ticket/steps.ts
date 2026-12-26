import type { ComputedRef } from "vue";
import { TicketBoard } from "~/utils/ticket/board";
import type { TaskMeta } from "~/utils/workstream/look";

export type TicketStepState = "done" | "now" | "next";

/** A ticket of its own that the open one was split into. */
export interface TicketStep {
  name: string;
  slug: string;
  state: TicketStepState;
  who?: string;
}

export interface TicketSteps {
  /** What is being done, or how much of it is, and nothing where there are no steps. */
  line: ComputedRef<string>;
  steps: ComputedRef<TicketStep[]>;
}

const stateOf = (one: TaskMeta): TicketStepState => {
  const at = TicketBoard.columnOf(one.task);
  if (at === "done") return "done";
  return at === "next" ? "next" : "now";
};

export const useTicketSteps = (metaOf: () => TaskMeta): TicketSteps => {
  const sidecar = $sidecar();
  const { talk } = $board();

  const steps = computed((): TicketStep[] =>
    TicketBoard.childrenOf(sidecar.catalogue, metaOf().slug).map((one) => ({
      name: one.title,
      slug: one.slug,
      state: stateOf(one),
      ...(one.task.team ? { who: `# ${Tasks.nameOf(sidecar.catalogue, one.task.team).name}` } : {}),
    })),
  );

  const line = computed(() => {
    if (talk.isWriting) return "Writing it up";
    if (!steps.value.length) return "";
    return `${steps.value.filter((one) => one.state === "done").length} of ${steps.value.length} done`;
  });

  return { line, steps };
};
