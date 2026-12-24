import type { ClaudeState, ClaudeUpdated } from "~~/shared/types/claude";
import type { PresenceChange } from "~~/shared/types/conversation/status";

const EMPTY: ClaudeState = { isUpdating: false, output: [], isNew: false };

export const $claude = defineStore(() => {
  const sc = useSidecar();
  const chrome = useChrome();
  const presence = $presence();
  const state = ref<ClaudeState>(EMPTY);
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

  const load = async (): Promise<void> => {
    const next = await $fetch<ClaudeState>("/api/claude").catch(() => undefined);
    if (next) heard(next);
  };

  const asked = async (path: "check" | "update", failed: (error: unknown) => string): Promise<string | undefined> => {
    let failure: string | undefined;
    const next = await $fetch<ClaudeState>(`/api/claude/${path}`, { method: "POST" }).catch((error: unknown) => {
      failure = failed(error);
    });
    if (next) heard(next);
    return failure;
  };

  // Both hand their failure back, so it shows beside the button that was pressed.
  const check = (): Promise<string | undefined> =>
    asked("check", (error) =>
      withNextStep(failLine(error, "Could not look for a newer Claude Code"), "Check again in a moment."),
    );

  const update = (): Promise<string | undefined> =>
    asked("update", (error) =>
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
    const url = `/api/sessions/${encodeURIComponent(key)}/restart`;
    let failure: string | undefined;
    const done = await $fetch<PresenceChange>(url, { method: "POST" }).catch((error: unknown) => {
      failure = withNextStep(failReason(error) ?? "Could not restart it", "Press Restart again in a moment.");
    });
    restarting.value = restarting.value.filter((one) => one !== key);
    if (done) presence.heard(done);
    return failure;
  };

  const isRestarting = (key: string): boolean => restarting.value.includes(key);

  return { check, heard, installedOn, isRestarting, load, pending, restart, restartsOn, state, update, updated };
});
