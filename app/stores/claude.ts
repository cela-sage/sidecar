import { useTimeoutFn } from "@vueuse/core";
import type { ClaudeState, ClaudeUpdated } from "~~/shared/types/claude";

const EMPTY: ClaudeState = { isAutomatic: false, isNew: false, isUpdating: false };
const THANKS_MS = 4000;

export const $claude = defineStore(() => {
  const settings = $settings();
  const sidecar = $sidecar();
  const toasts = $toasts();
  const { presence } = $conversation();
  const { data: state, refresh: load } = useApi(api.claude.state, { default: () => EMPTY, immediate: false });
  const { run: lookForNewer } = useAction(api.claude.check);
  const { run: startUpdate } = useAction(api.claude.update);
  const { run: startAgain } = useAction(api.conversation.restart);
  const { run: startAllAgain } = useAction(api.claude.restart);
  const restarting = ref<string[]>([]);
  const refused = ref<string>();
  const { isPending: isAnswered, start: thank } = useTimeoutFn(() => undefined, THANKS_MS, { immediate: false });

  const asked = computed(() => ClaudeVersion.asked(state.value));
  const isAgreed = computed(() => !!state.value.agreed && state.value.agreed === state.value.installed?.version);
  const offer = computed((): ClaudeOffer | undefined => {
    const names = state.value.failed?.map(presence.called);
    const said = ClaudeWords.offerOf(state.value, names) ?? (isAnswered.value ? ClaudeWords.AGREED : undefined);
    return said && refused.value ? { ...said, ask: refused.value } : said;
  });
  const installedOn = computed(() => {
    const at = state.value.installed?.installedAt;
    return at ? When.day(at) : undefined;
  });

  /** What a chat says while its agent runs an older version than is installed. */
  const lineOf = (key: string): string | undefined => {
    const version = sidecar.sessionOf(key)?.restartsOn;
    const hasFailed = !!state.value.failed?.includes(key);
    return version && ClaudeWords.lineOf({ version, isAgreed: isAgreed.value, hasFailed });
  };

  const heard = (next: ClaudeState): void => {
    state.value = next;
    refused.value = undefined;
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

  // One that went in by itself says nothing here, and Settings shows how it went beside its button.
  const updated = ({ isAsked, isOk, words }: ClaudeUpdated): void => {
    if (!isAsked || settings.isOpen) return;
    if (isOk) toasts.show(words, "success");
    else toasts.show(withNextStep(words, "Run claude update in a terminal to read the whole error."), "destructive");
  };

  const restartAll = async (): Promise<void> => {
    refused.value = await failureOf(
      async () => heard(await startAllAgain()),
      (error) => withNextStep(failLine(error, "Could not restart them"), "Press it again in a moment."),
    );
    if (!refused.value) thank();
  };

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

  return {
    asked,
    check,
    heard,
    installedOn,
    isRestarting,
    lineOf,
    load,
    offer,
    restart,
    restartAll,
    state,
    update,
    updated,
  };
});
