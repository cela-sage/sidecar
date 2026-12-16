import type { Moved } from "~~/shared/types/conversation/status";

// A conversation's clear, respawn and rewind, each handing its failure back as a sentence for the place that pressed it.
export const $contextReset = defineStore(() => {
  const chrome = useChrome();
  const desk = $desk();
  const clearing = ref<string[]>([]);

  const at = (one: string, verb: "clear" | "respawn" | "rewind" | "unclear"): string =>
    `/api/sessions/${encodeURIComponent(one)}/${verb}`;

  // A clear, a respawn or a rewind runs one at a time on a conversation, so a second press while one runs does nothing.
  const busy = async <T>(key: string, run: () => Promise<T>): Promise<T | undefined> => {
    if (clearing.value.includes(key)) return undefined;
    clearing.value = [...clearing.value, key];
    try {
      return await run();
    } finally {
      clearing.value = clearing.value.filter((one) => one !== key);
    }
  };

  const notified = async <T>(text: string, run: () => Promise<T>): Promise<T> => {
    const pending = chrome.notify({ text, stays: true });
    try {
      return await run();
    } finally {
      chrome.retract(pending);
    }
  };

  const respawnConversation = async ({ key, name }: { key: string; name: string }): Promise<string | undefined> => {
    let failure: string | undefined;
    const moved = await notified(`Respawning ${name}.`, () =>
      busy(key, () =>
        $fetch<Moved>(at(key, "respawn"), { method: "POST" }).catch((error: unknown) => {
          failure = failLine(error, `Could not respawn ${name}`);
          return undefined;
        }),
      ),
    );
    if (moved) chrome.toast(`Respawned ${name}. It keeps its name, its row and its channels.`, "success");
    return failure;
  };

  const rewindConversation = async ({ key, id }: { key: string; id: string }): Promise<string | undefined> => {
    let failure: string | undefined;
    await notified("Rewinding the conversation.", () =>
      busy(key, () =>
        $fetch(at(key, "rewind"), { method: "POST", body: { id } }).catch((error: unknown) => {
          failure = failLine(error, "Could not rewind the conversation");
        }),
      ),
    );
    return failure;
  };

  const clearConversation = async ({ key, name }: { key: string; name: string }): Promise<string | undefined> => {
    let failure: string | undefined;
    const moved = await notified(`Clearing ${name}'s context once it is free.`, () =>
      busy(key, () =>
        $fetch<Moved>(at(key, "clear"), { method: "POST" }).catch((error: unknown) => {
          failure = failLine(error, `Could not clear ${name}'s context`);
          return undefined;
        }),
      ),
    );
    if (!moved) return failure;
    desk.offer(`Cleared ${name}'s context. It keeps its name, its row and its channels.`, () =>
      $fetch<Moved>(at(moved.to, "unclear"), { method: "POST", body: { back: moved.from } }).catch((error: unknown) =>
        chrome.toast(failLine(error, `Could not bring ${name}'s context back`), "destructive"),
      ),
    );
    return undefined;
  };

  return { clearConversation, clearing, respawnConversation, rewindConversation };
});
