// A conversation's clear, respawn and rewind, each handing its failure back as a sentence for the place that pressed it.
export const $contextReset = defineStore(() => {
  const chrome = useChrome();
  const desk = $desk();
  const clearing = ref<string[]>([]);
  const { run: clear } = useAction(api.conversation.clear);
  const { run: respawn } = useAction(api.conversation.respawn);
  const { run: rewind } = useAction(api.conversation.rewind);
  const { run: unclear } = useAction(api.conversation.unclear);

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
        respawn(key).catch((error: unknown) => {
          failure = failLine(error, `Could not respawn ${name}`);
          return undefined;
        }),
      ),
    );
    if (moved) chrome.toast(`Respawned ${name}. It keeps its name, its row and its channels.`, "success");
    return failure;
  };

  const rewindConversation = ({ key, id }: { key: string; id: string }): Promise<string | undefined> => {
    return failureOf(
      () => notified("Rewinding the conversation.", () => busy(key, () => rewind(key, id))),
      (error) => failLine(error, "Could not rewind the conversation"),
    );
  };

  const clearConversation = async ({ key, name }: { key: string; name: string }): Promise<string | undefined> => {
    let failure: string | undefined;
    const moved = await notified(`${name} starts fresh once they are free.`, () =>
      busy(key, () =>
        clear(key).catch((error: unknown) => {
          failure = failLine(error, `${name} could not start fresh`);
          return undefined;
        }),
      ),
    );
    if (!moved) return failure;
    desk.offer(`${name} started fresh.`, () =>
      unclear(moved.to, moved.from).catch((error: unknown) =>
        chrome.toast(failLine(error, `Could not bring back what ${name} knew`), "destructive"),
      ),
    );
    return undefined;
  };

  return { clearConversation, clearing, respawnConversation, rewindConversation };
});
