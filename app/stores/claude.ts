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

  const check = async (): Promise<void> => {
    const next = await $fetch<ClaudeState>("/api/claude/check", { method: "POST" }).catch((error: unknown) => {
      chrome.toast(
        withNextStep(
          failLine(error, "Could not look for a newer Claude Code"),
          "Check again from the same menu in a moment.",
        ),
        "destructive",
      );
    });
    if (!next) return;
    heard(next);
    if (!ClaudeVersion.pending(next)) chrome.toast("Claude Code is up to date", "neutral");
  };

  const update = async (): Promise<void> => {
    const next = await $fetch<ClaudeState>("/api/claude/update", { method: "POST" }).catch((error: unknown) => {
      chrome.toast(
        withNextStep(
          failLine(error, "Could not start the update"),
          "Start it again from the same menu, or run claude update in a terminal.",
        ),
        "destructive",
      );
    });
    if (next) heard(next);
  };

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
