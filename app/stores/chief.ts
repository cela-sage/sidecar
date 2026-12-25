import { useLocalStorage } from "@vueuse/core";
import type { Started } from "~~/shared/types/conversation/spawn";
import type { LiveSession } from "~~/shared/types/conversation/status";
import type { FirstStatus } from "~/types/chief";

interface StartedChief {
  key: string;
  project: string;
}

const UNSAID = "chief:";

const byLatest = (a: LiveSession, b: LiveSession): number =>
  Number(b.presence === "online") - Number(a.presence === "online") || (b.lastActive ?? 0) - (a.lastActive ?? 0);

/** The front project's Chief of Staff, who has a chat like everyone else and hears the prompt of any place once called. */
export const $chief = defineStore(() => {
  const sc = useSidecar();
  const front = $frontProject();
  const cover = $cover();
  const ticket = $ticket();
  const isCalled = ref(false);
  const since = ref(Date.now());
  const focusAsked = ref(0);
  const newsAsked = ref(0);
  const started = ref<StartedChief>();
  const { run: startChief } = useAction(api.conversation.startChief);
  const firsts = useLocalStorage<Partial<Record<string, FirstStatus>>>("sc:chief-first", {});

  const project = computed(() => front.project?.key ?? "");

  const session = computed(
    () =>
      sc.sessions.value.filter(({ seat }) => seat?.role === "EA" && seat.project === project.value).sort(byLatest)[0],
  );

  const key = computed(
    () => session.value?.key ?? (started.value?.project === project.value ? started.value.key : undefined),
  );

  const talk = computed(() => key.value ?? `${UNSAID}${project.value}`);

  const firstStatus = computed(() => {
    const first = firsts.value[project.value];
    return !first?.key || first.key === key.value ? first : undefined;
  });
  const begin = (at: string, first: FirstStatus): void => {
    firsts.value = { ...firsts.value, [at]: first };
  };
  watch(key, (now) => {
    const first = firsts.value[project.value];
    if (now && first && !first.key) begin(project.value, { ...first, key: now });
  });

  // Before its first message a Chief of Staff has no conversation, so its draft is kept under its project.
  const isUnsaid = (at: string): boolean => at.startsWith(UNSAID);
  /** Its chat, also before its conversation is listed. */
  const isIts = (at: string): boolean => isUnsaid(at) || at === key.value;
  /** Its first words are in this window already, whatever is still being read. */
  const isBegun = (at: string): boolean => isUnsaid(at) || started.value?.key === at;

  const isAlone = computed(() => cover.isOpen || (!!ticket.project && !ticket.slug) || !sc.sessionKey.value);
  const isInFront = computed(
    () => !isAlone.value && !ticket.slug && !$task().slug && sc.sessionKey.value === key.value,
  );
  const isHearing = computed(() => isCalled.value || isAlone.value);

  const call = (): void => {
    if (!isHearing.value && !isInFront.value) {
      since.value = Date.now();
      isCalled.value = true;
    }
    focusAsked.value += 1;
  };

  const dismiss = (): void => {
    isCalled.value = false;
  };

  /** Opens its chat, which is the window's own home until it has said a first word. */
  const open = (): void => {
    dismiss();
    cover.close();
    newsAsked.value += 1;
    if (key.value) return $nav().go({ kind: "conversation", key: key.value });
    $task().close();
    ticket.close();
    void navigateTo("/", { replace: true });
  };

  const start = async (text: string): Promise<Started> => {
    const at = project.value;
    const reply = await startChief({ text, ...(at ? { project: at } : {}) }).catch((): Started => ({
      started: false,
      reason: "Sidecar could not reach its server.",
    }));
    if (reply.started && reply.key) started.value = { key: reply.key, project: at };
    return reply;
  };

  watch(isAlone, () => (since.value = Date.now()));
  watch(
    [() => sc.sessionKey.value, () => $task().slug, () => ticket.project, () => ticket.slug, () => cover.isOpen],
    dismiss,
  );

  return {
    begin,
    call,
    dismiss,
    firstStatus,
    focusAsked,
    isBegun,
    isCalled,
    isHearing,
    isIts,
    isUnsaid,
    key,
    newsAsked,
    open,
    since,
    start,
    talk,
  };
});
