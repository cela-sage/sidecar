import type { PresenceChange } from "~~/shared/types/conversation/status";
import { Seated } from "~~/shared/utils/seated";

export const $presence = defineStore(() => {
  const sidecar = $sidecar();
  const toasts = $toasts();
  const resuming = ref<string[]>([]);
  const { run: sleep } = useAction(api.conversation.sleep);
  const { run: wake } = useAction(api.conversation.wake);
  const { run: readReach } = useAction(api.agent.online);
  const { run: sendStopAll } = useAction(api.agent.stopAll);

  const front = computed(() => isOffline(sidecar.sessions, sidecar.sessionKey ?? ""));
  const isResuming = computed(() => resuming.value.includes(sidecar.sessionKey ?? ""));
  const resumeFailures = ref<Partial<Record<string, string>>>({});
  const resumeFailure = computed(() => resumeFailures.value[sidecar.sessionKey ?? ""]);

  const heard = ({ key, presence }: PresenceChange): void => {
    sidecar.sessions = sidecar.sessions.map((one) =>
      one.key === key && one.presence !== presence ? { ...one, presence } : one,
    );
  };

  const called = (key: string): string => {
    const session = sidecar.sessionOf(key);
    return session ? Seated.nameOf(session) : key;
  };

  const SAID = {
    kill: {
      send: sleep,
      failed: "take offline",
      done: (name: string) => `${name} is asleep. Its transcript stays, and Wake up brings it back.`,
    },
    resume: { send: wake, failed: "resume", done: (name: string) => `${name} is awake again` },
  };

  // A change names what failed and shows nothing, so each caller places the sentence where its thing is.
  const change = (key: string, verb: keyof typeof SAID): Promise<string | undefined> => {
    const { done, failed, send } = SAID[verb];
    return failureOf(
      async () => {
        const changed = await send(key);
        heard(changed);
        const name = called(key);
        if (changed.stopping) toasts.show(`${name} is still stopping, and goes to sleep when it ends.`, "warning");
        else toasts.show(done(name), "success");
      },
      (error) => failSentence(`Could not ${failed} ${called(key)}`, failReason(error) ?? "Sidecar refused it."),
    );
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
    const reach = await readReach().catch(() => undefined);
    return reach?.keys.length ?? 0;
  };

  const stopAll = async (): Promise<void> => {
    toasts.show("Stopping every agent…");
    const done = await sendStopAll().catch((error: unknown) => {
      toasts.show(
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
      return toasts.show(
        withNextStep(
          `${stopped}, and ${plural(done.still.length, "agent")} did not stop.`,
          "Put each one to sleep from its own menu.",
        ),
        "destructive",
      );
    toasts.show(`${stopped}. An @ or Wake up brings one back.`, "success");
  };

  return {
    agentsOnline,
    called,
    heard,
    isOffline: front,
    isResuming,
    resume,
    resumeFailure,
    stopAll,
    takeOffline,
  };
});
