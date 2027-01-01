import type { ComputedRef } from "vue";
import type { Speaker } from "~/utils/channel/cast";
import { Steps, type TicketStep } from "~/utils/ticket/steps";
import type { TaskMeta } from "~/utils/workstream/look";

export interface TicketSteps {
  line: ComputedRef<string>;
  steps: ComputedRef<TicketStep[]>;
}

export interface TicketStepsOptions {
  frontOf: () => Speaker;
  metaOf: () => TaskMeta;
}

export const useTicketSteps = ({ frontOf, metaOf }: TicketStepsOptions): TicketSteps => {
  const { cards, talk } = $board();
  const steps = computed(() => cards.stepsOf(metaOf(), frontOf().key));

  const line = computed(() => {
    if (talk.isWriting) return "Writing it up";
    const count = Steps.countOf(steps.value);
    return count && `${count} done`;
  });

  return { line, steps };
};
