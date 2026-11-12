import type { ReviewThread } from "~~/shared/types/artifact";
import type { Answer } from "~/stores/task";

export interface TaskDecide {
  decide: (thread: ReviewThread, answer: Answer) => Promise<void>;
  isSending: Ref<boolean>;
}

export const useTaskDecide = (): TaskDecide => {
  const task = $task();
  const chrome = useChrome();
  const isSending = ref(false);

  const decide = async (thread: ReviewThread, answer: Answer): Promise<void> => {
    isSending.value = true;
    const decided = await task.decide(thread.id, answer).catch((error: unknown) => {
      chrome.toast(failReason(error) ?? "The decision didn't save", "destructive");
      return undefined;
    });
    if (decided && !decided.told) chrome.toast("Decided. Whoever asked isn't running, so they read it in the history");
    isSending.value = false;
  };

  return { decide, isSending };
};
