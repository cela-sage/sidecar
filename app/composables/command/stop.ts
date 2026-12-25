import { useIntervalFn } from "@vueuse/core";
import type { StopDone } from "~~/shared/types/conversation/background";

export interface BackgroundStop {
  /** Why a row did not do what was pressed on it, under its id, until that row is tried again. */
  failed: Ref<Partial<Record<string, string>>>;
  stop: (id: string) => Promise<void>;
  stopping: Ref<string | undefined>;
  tried: (id: string, failure?: string) => void;
}

const POLL_MS = 2000;

/** What a conversation started in the background, read again while it is on screen, and stopped by its id. */
export const useBackgroundStop = (conversation: () => string, load: () => Promise<unknown>): BackgroundStop => {
  const { run } = useAction(api.background.stop);
  const stopping = ref<string>();
  const failed = ref<Partial<Record<string, string>>>({});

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
    await load();
  };

  useIntervalFn(load, POLL_MS);

  return { failed, stop, stopping, tried };
};
