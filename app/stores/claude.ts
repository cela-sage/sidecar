import type { ClaudeState, ClaudeUpdated } from "~~/shared/types/claude";

const EMPTY: ClaudeState = { isUpdating: false, output: [], isNew: false };

export const $claude = defineStore(() => {
  const sc = useSidecar();
  const chrome = useChrome();
  const presence = $presence();
  const { data: state, refresh: load } = useApi(api.claude.state, { default: () => EMPTY, immediate: false });
  const { run: lookForNewer } = useAction(api.claude.check);
  const { run: startUpdate } = useAction(api.claude.update);
  const { run: startAgain } = useAction(api.conversation.restart);
  const restarting = ref<string[]>([]);

  const pending = computed(() => ClaudeVersion.pending(state.value));
  const installedOn = computed(() => {
    const at = state.value.installed?.installedAt;
    return at ? SheetTime.dayOf(at) : undefined;
  });

  const restartsOn = (key: string): string | undefined => sc.sessions.value.find((one) => one.key === key)?.restartsOn;

  const heard = (next: ClaudeState): void => {
    state.value = next;
  };

  // Both hand their failure back, so it shows beside the button that was pressed.
  const check = (): Promise<string | undefined> =>
    failureOf(
      async () => heard(await lookForNewer()),
      (error) => withNextStep(failLine(error, "Could not look for a newer Claude Code"), "Check again in a moment."),
    );

  const update = (): Promise<string | undefined> =>
    failureOf(
      async () => heard(await startUpdate()),
      (error) =>
        withNextStep(
          failLine(error, "Could not start the update"),
          "Press Update again, or run claude update in a terminal.",
        ),
    );

  const updated = ({ isOk, words }: ClaudeUpdated): void =>
    isOk
      ? chrome.toast(words, "success")
      : chrome.toast(withNextStep(words, "Run claude update in a terminal to read the whole error."), "destructive");

  // The store names what failed and its caller places it, so the restart's sentence comes back to the title.
  const restart = async (key: string): Promise<string | undefined> => {
    restarting.value = [...restarting.value, key];
    const failure = await failureOf(
      async () => presence.heard(await startAgain(key)),
      (error) => withNextStep(failReason(error) ?? "Could not restart it", "Press Restart again in a moment."),
    );
    restarting.value = restarting.value.filter((one) => one !== key);
    return failure;
  };

  const isRestarting = (key: string): boolean => restarting.value.includes(key);

  return { check, heard, installedOn, isRestarting, load, pending, restart, restartsOn, state, update, updated };
});
