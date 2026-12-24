import type { PresenceChange, StopAllReach, StoppedAll } from "~~/shared/types/conversation/status";

const STOP_ALL = "/api/sessions/stop-all";

export const $presence = defineStore(() => {
  const sc = useSidecar();
  const chrome = useChrome();
  const resuming = ref<string[]>([]);

  const front = computed(() => isOffline(sc.sessions.value, sc.sessionKey.value ?? ""));
  const isResuming = computed(() => resuming.value.includes(sc.sessionKey.value ?? ""));
  const resumeFailures = ref<Partial<Record<string, string>>>({});
  const resumeFailure = computed(() => resumeFailures.value[sc.sessionKey.value ?? ""]);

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
      done: (name: string) => `${name} is asleep. Its transcript stays, and Wake up brings it back.`,
    },
    resume: { failed: "resume", done: (name: string) => `${name} is awake again` },
  };

  // A change names what failed and shows nothing, so each caller places the sentence where its thing is.
  const change = async (key: string, verb: keyof typeof SAID): Promise<string | undefined> => {
    const url = `/api/sessions/${encodeURIComponent(key)}/${verb}`;
    let failure: string | undefined;
    const done = await $fetch<PresenceChange>(url, { method: "POST" }).catch((error: unknown) => {
      failure = failSentence(
        `Could not ${SAID[verb].failed} ${called(key)}`,
        failReason(error) ?? "Sidecar refused it.",
      );
      return undefined;
    });
    if (!done) return failure;
    heard(done);
    if (done.stopping) chrome.toast(`${called(key)} is still stopping, and goes to sleep when it ends.`, "warning");
    else chrome.toast(SAID[verb].done(called(key)), "success");
    return undefined;
  };

  const takeOffline = (key: string): Promise<string | undefined> => change(key, "kill");

  // A failed Resume stays on the offline conversation's bar, whichever Resume was pressed, until the next one starts.
  const resume = async (key: string): Promise<void> => {
    resuming.value = [...resuming.value, key];
    resumeFailures.value = { ...resumeFailures.value, [key]: undefined };
    const failure = await change(key, "resume");
    resumeFailures.value = {
      ...resumeFailures.value,
      [key]: failure && withNextStep(failure, "Wake it up again in a moment."),
    };
    resuming.value = resuming.value.filter((one) => one !== key);
  };

  const agentsOnline = async (): Promise<number> => {
    const { keys } = await $fetch<StopAllReach>(STOP_ALL).catch((): StopAllReach => ({ keys: [] }));
    return keys.length;
  };

  const stopAll = async (): Promise<void> => {
    chrome.toast("Stopping every agent…");
    const done = await $fetch<StoppedAll>(STOP_ALL, { method: "POST" }).catch((error: unknown) => {
      chrome.toast(
        withNextStep(
          failSentence("Could not stop the agents", failReason(error) ?? "Sidecar refused it."),
          "Stop them again from the same menu.",
        ),
        "destructive",
      );
      return undefined;
    });
    if (!done) return;
    for (const key of done.stopped) heard({ key, presence: "offline" });
    const stopped = `Stopped ${plural(done.stopped.length, "agent")}`;
    if (done.still.length)
      return chrome.toast(
        withNextStep(
          `${stopped}, and ${plural(done.still.length, "agent")} did not stop.`,
          "Put each one to sleep from its own menu.",
        ),
        "destructive",
      );
    chrome.toast(`${stopped}. An @ or Wake up brings one back.`, "success");
  };

  return { agentsOnline, heard, isOffline: front, isResuming, resume, resumeFailure, stopAll, takeOffline };
});
