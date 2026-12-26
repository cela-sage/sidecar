import { useEventListener, useIntervalFn } from "@vueuse/core";
import type { LoginMethod } from "~~/shared/types/account";
import type { ClaudeSetup } from "~~/shared/types/claude";
import type { Download } from "~~/shared/types/download";

const READ_MS = 500;

/** What the user does in place of a press: says where Claude Code is, or installs it in a terminal. */
export type SetupAsking = "path" | "self";

/** Whether Claude Code is on this Mac and signed in, looked at again when the user is back from a terminal. */
export const $status = defineStore(() => {
  const { data: state, refresh: load } = useApi(api.claude.setup, { immediate: false });
  const { run: startInstall } = useAction(api.claude.install);
  const { run: sendPath } = useAction(api.claude.locate);
  const { run: startLogin } = useAction(api.account.login);
  const asking = ref<SetupAsking>();
  const refusal = ref<string>();
  const isNew = ref(false);
  const download = ref<Download>();

  const isNeeded = computed(() => !!state.value && state.value.kind !== "ready");
  const isGone = computed(() => ["failed", "installing", "missing"].includes(state.value?.kind ?? ""));
  const scene = computed(() => [state.value?.kind, asking.value].join());

  const heard = (next: ClaudeSetup): void => {
    state.value = next;
  };

  const press = async (run: () => Promise<unknown>): Promise<void> => {
    refusal.value = await failureOf(run, (error) => failReason(error) ?? "Sidecar didn't answer");
  };

  const install = (): Promise<void> => {
    asking.value = undefined;
    return press(async () => heard(await startInstall()));
  };

  const signIn = (method: LoginMethod): Promise<void> =>
    press(async () => {
      await startLogin(method);
      await load();
    });

  const locate = async (said: string): Promise<void> => heard(await sendPath(said));

  watch(
    () => state.value?.kind,
    (now) => {
      asking.value = undefined;
      refusal.value = undefined;
      if (isGone.value) isNew.value = true;
      else if (now === "ready") isNew.value = false;
    },
    { flush: "sync" },
  );
  const reading = useIntervalFn(load, READ_MS, { immediate: false });
  // No event tells how far a download is, so it is read again until the install is over.
  const follow = (now?: ClaudeSetup): void => {
    if (now?.kind !== "installing") return reading.pause();
    download.value = now.download;
    if (!reading.isActive.value) reading.resume();
  };
  watch(state, follow);
  useEventListener(window, "focus", () => isNeeded.value && void load());

  return { asking, download, heard, install, isGone, isNeeded, isNew, load, locate, refusal, scene, signIn, state };
});
