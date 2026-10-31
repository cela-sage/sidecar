import type { PresenceChange } from "~~/shared/types/session";

export const $presence = defineStore(() => {
  const sc = useSidecar();
  const chrome = useChrome();
  const resuming = ref<string[]>([]);

  const front = computed(() => isOffline(sc.sessions.value, sc.sessionKey.value ?? ""));
  const isResuming = computed(() => resuming.value.includes(sc.sessionKey.value ?? ""));

  const heard = ({ key, presence }: PresenceChange): void => {
    sc.sessions.value = sc.sessions.value.map((one) =>
      one.key === key && one.presence !== presence ? { ...one, presence } : one,
    );
  };

  const called = (key: string): string => {
    const session = sc.sessions.value.find((one) => one.key === key);
    return session ? nameOf(session) : key;
  };

  const SAID = {
    kill: {
      failed: "take offline",
      done: (name: string) => `${name} is offline. Its transcript stays, and Resume brings it back.`,
    },
    resume: { failed: "resume", done: (name: string) => `${name} is back online` },
  };

  const change = async (key: string, verb: keyof typeof SAID): Promise<void> => {
    const url = `/api/sessions/${encodeURIComponent(key)}/${verb}`;
    const done = await $fetch<PresenceChange>(url, { method: "POST" }).catch((error: unknown) => {
      chrome.toast(
        `Could not ${SAID[verb].failed} ${called(key)}. ${failReason(error) ?? "The sidecar refused it."}`,
        "destructive",
      );
      return undefined;
    });
    if (!done) return;
    heard(done);
    chrome.toast(SAID[verb].done(called(key)), "success");
  };

  const takeOffline = (key: string): Promise<void> => change(key, "kill");

  const resume = async (key: string): Promise<void> => {
    resuming.value = [...resuming.value, key];
    await change(key, "resume");
    resuming.value = resuming.value.filter((one) => one !== key);
  };

  return { heard, isOffline: front, isResuming, resume, takeOffline };
});
