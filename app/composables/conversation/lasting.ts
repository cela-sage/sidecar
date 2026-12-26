import type { ComputedRef } from "vue";
import type { Started } from "~~/shared/types/conversation/spawn";
import type { LiveSession } from "~~/shared/types/conversation/status";

export interface LastingChat {
  isBegun: (at: string) => boolean;
  isIts: (at: string) => boolean;
  key: ComputedRef<string | undefined>;
  start: (text: string) => Promise<Started>;
  talk: ComputedRef<string>;
}

interface StartedChat {
  key: string;
  project: string;
}

const byLatest = (a: LiveSession, b: LiveSession): number =>
  Number(b.presence === "online") - Number(a.presence === "online") || (b.lastActive ?? 0) - (a.lastActive ?? 0);

export const useLastingChat = (projectOf: () => string | undefined = () => undefined): LastingChat => {
  const sidecar = $sidecar();
  const started = ref<StartedChat>();
  const { run: startLasting } = useAction(api.conversation.startLasting);

  const project = computed(() => projectOf() ?? "");
  const session = computed(
    () =>
      sidecar.sessions
        .filter(({ seat }) => seat?.role === (project.value ? "PL" : "EA") && (seat.project ?? "") === project.value)
        .sort(byLatest)[0],
  );
  const key = computed(
    () => session.value?.key ?? (started.value?.project === project.value ? started.value.key : undefined),
  );
  const talk = computed(() => key.value ?? Unsaid.keyOf(project.value));

  const start = async (text: string): Promise<Started> => {
    const at = project.value;
    const reply = await startLasting({ text, ...filled({ project: at }) }).catch((): Started => ({
      started: false,
      reason: "Sidecar could not reach its server.",
    }));
    if (reply.started && reply.key) started.value = { key: reply.key, project: at };
    return reply;
  };

  return {
    isBegun: (at) => Unsaid.is(at) || started.value?.key === at,
    isIts: (at) => at === key.value || at === Unsaid.keyOf(project.value),
    key,
    start,
    talk,
  };
};
