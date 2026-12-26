import { useNow } from "@vueuse/core";
import type { StopDone } from "~~/shared/types/conversation/background";

export interface BackgroundStop {
  /** Why a row did not do what was pressed on it, under its id, until that row is tried again. */
  failed: Ref<Partial<Record<string, string>>>;
  /** How long ago the list was read, which is how much longer whatever still runs has run by now. */
  sinceRead: ComputedRef<number>;
  stop: (id: string) => Promise<void>;
  stopping: Ref<string | undefined>;
  tried: (id: string, failure?: string) => void;
}

/** What a conversation started in the background, read again when it moves, and stopped by its id. */
export const useBackgroundStop = (conversation: () => string, load: () => Promise<unknown>): BackgroundStop => {
  const now = useNow({ interval: 1000 });
  const readAt = ref(Date.now());
  const { run } = useAction(api.background.stop);
  const stopping = ref<string>();
  const failed = ref<Partial<Record<string, string>>>({});

  const read = async (): Promise<void> => {
    if (await load()) readAt.value = Date.now();
  };

  const tried = (id: string, failure?: string): void => {
    failed.value = { ...failed.value, [id]: failure };
  };

  const stop = async (id: string): Promise<void> => {
    tried(id);
    stopping.value = id;
    const { deny } = await run({ id, key: conversation() }).catch((error: unknown): StopDone => ({
      deny: failReason(error) ?? "It did not stop",
    }));
    stopping.value = undefined;
    if (deny) tried(id, withNextStep(deny, "Press Stop again in a moment."));
    await read();
  };

  useShownReads({ key: conversation, read, topics: ["background.changed"] });

  return {
    failed,
    sinceRead: computed(() => Math.max(0, now.value.getTime() - readAt.value)),
    stop,
    stopping,
    tried,
  };
};
