import { createEventHook } from "@vueuse/core";

export type GitChip = "work" | "against" | "log" | "worktrees" | "compare";

/** The repository the conversation works in, and the one way anything here is done to it. */
export const $git = defineStore(() => {
  const sidecar = $sidecar();
  const {
    clear,
    data: view,
    refresh: read,
  } = useApi(() => (sidecar.sessionKey ? api.git.view(sidecar.sessionKey) : undefined), { immediate: false });
  const { isPending: isFetching, run: fetchRemote } = useAction(api.git.fetch);
  const { on: onRead, trigger: tellRead } = createEventHook<[]>();
  const chip = ref<GitChip>("work");
  const failure = ref<string>();

  const repo = computed(() => (view.value?.kind === "repo" ? view.value : undefined));
  const stagedCount = computed(() => repo.value?.work.filter((one) => one.box !== "off").length ?? 0);
  const isRunning = computed(() => repo.value?.landing?.phase === "running");

  const refresh = async (): Promise<void> => {
    await read();
    await tellRead();
  };

  /** Waits for git, and keeps the line that says why it refused. */
  const tried = <T>(asked: Promise<T>): Promise<T | undefined> => {
    failure.value = undefined;
    return asked.catch((error: unknown) => {
      failure.value = failLine(error, "Sidecar could not reach its server. Try again once Sidecar is back.");
      return undefined;
    });
  };

  /** Runs something git does here, says why when it refuses, and reads the repo again. */
  const act = async (ask: (key: string) => Promise<unknown>): Promise<void> => {
    const key = sidecar.sessionKey;
    if (!key) return;
    await tried(ask(key));
    await refresh();
  };

  const heard = (key: string): void => {
    if (key === sidecar.sessionKey) void refresh();
  };

  const fetchOrigin = async (): Promise<void> => {
    if (!isFetching.value) await act(fetchRemote);
  };

  watch(
    () => sidecar.sessionKey,
    () => {
      clear();
      chip.value = "work";
      void refresh();
    },
    { immediate: true },
  );

  return {
    act,
    chip,
    failure,
    fetchOrigin,
    heard,
    isFetching,
    isRunning,
    onRead,
    refresh,
    repo,
    stagedCount,
    tried,
    view,
  };
});
