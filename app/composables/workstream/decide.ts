import { omit } from "es-toolkit";
import type { ReviewThread } from "~~/shared/types/artifact";
import type { Decision } from "~/composables/api/workstream";

export interface TaskDecide {
  decide: (thread: ReviewThread, answer: Decision) => Promise<void>;
  failures: Ref<Record<string, string>>;
  isSending: Ref<boolean>;
}

export const useTaskDecide = (): TaskDecide => {
  const task = $task();
  const chrome = useChrome();
  const isSending = ref(false);
  const failures = ref<Record<string, string>>({});

  const decide = async (thread: ReviewThread, answer: Decision): Promise<void> => {
    isSending.value = true;
    failures.value = omit(failures.value, [thread.id]);
    const decided = await task.decide(thread.id, answer).catch((error: unknown) => {
      failures.value = { ...failures.value, [thread.id]: failLine(error, "The decision didn't save.") };
      return undefined;
    });
    if (decided && !decided.told) chrome.toast("Decided. Whoever asked isn't running, so they read it in the history");
    isSending.value = false;
  };

  return { decide, failures, isSending };
};
