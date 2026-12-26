import type { Started } from "~~/shared/types/conversation/spawn";
import type { AgentFace, LiveSession } from "~~/shared/types/conversation/status";
import type { Role } from "~~/shared/types/workstream/state";

interface StartedLead {
  key: string;
  project: string;
}

const UNSAID = "lead:";

const byLatest = (a: LiveSession, b: LiveSession): number =>
  Number(b.presence === "online") - Number(a.presence === "online") || (b.lastActive ?? 0) - (a.lastActive ?? 0);

/** Who leads the front project, or Chief of Staff while there is none. Its name and color are the project's, so it has both before its first message. It has a chat like everyone else and hears the prompt of any place once called. */
export const $lead = defineStore(() => {
  const sidecar = $sidecar();
  const front = $frontProject();
  const cover = $cover();
  const ticket = $ticket();
  const isCalled = ref(false);
  const since = ref(Date.now());
  const focusAsked = ref(0);
  const started = ref<StartedLead>();
  const { run: startLead } = useAction(api.conversation.startLead);
  const saved = $saved();

  const project = computed(() => front.project?.key ?? "");

  const role = computed((): Role => (front.project ? "PL" : "EA"));

  const look = computed((): AgentFace => {
    const { color, name = ROLE_NAME[role.value] } = front.project?.lead ?? {};
    return { name, color: faceColorOf({ name, role: role.value, ...filled({ color }) }) };
  });
  const face = computed(() => faceOf({ ...look.value, role: role.value }));

  const session = computed(
    () =>
      sidecar.sessions
        .filter(({ seat }) => seat?.role === role.value && (seat.project ?? "") === project.value)
        .sort(byLatest)[0],
  );

  const key = computed(
    () => session.value?.key ?? (started.value?.project === project.value ? started.value.key : undefined),
  );

  const talk = computed(() => key.value ?? `${UNSAID}${project.value}`);

  const firstStatus = computed(() => {
    const first = saved.chat.firsts[project.value];
    return !first?.key || first.key === key.value ? first : undefined;
  });
  const begin = (at: string, first: FirstStatus): void => {
    saved.chat.firsts = { ...saved.chat.firsts, [at]: first };
  };
  watch(key, (now) => {
    const first = saved.chat.firsts[project.value];
    if (now && first && !first.key) begin(project.value, { ...first, key: now });
  });

  // Before its first message a lead has no conversation, so its draft is kept under its project.
  const isUnsaid = (at: string): boolean => at.startsWith(UNSAID);
  /** Its chat, also before its conversation is listed. */
  const isIts = (at: string): boolean => isUnsaid(at) || at === key.value;
  /** Its first words are in this window already, whatever is still being read. */
  const isBegun = (at: string): boolean => isUnsaid(at) || started.value?.key === at;

  const isAlone = computed(() => cover.isOpen || (!!ticket.project && !ticket.slug) || !sidecar.sessionKey);
  const isInFront = computed(() => !isAlone.value && !ticket.slug && !$task().slug && sidecar.sessionKey === key.value);
  const isHearing = computed(() => isCalled.value || isAlone.value);

  const call = (): void => {
    $settings().close();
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
    if (key.value) return $nav().go({ kind: "conversation", key: key.value });
    $task().close();
    ticket.close();
    void navigateTo("/", { replace: true });
  };

  const start = async (text: string): Promise<Started> => {
    const at = project.value;
    const reply = await startLead({ text, ...filled({ project: at }) }).catch((): Started => ({
      started: false,
      reason: "Sidecar could not reach its server.",
    }));
    if (reply.started && reply.key) started.value = { key: reply.key, project: at };
    return reply;
  };

  watch(isAlone, () => (since.value = Date.now()));
  watch(
    [() => sidecar.sessionKey, () => $task().slug, () => ticket.project, () => ticket.slug, () => cover.isOpen],
    dismiss,
  );

  return {
    begin,
    call,
    dismiss,
    face,
    firstStatus,
    focusAsked,
    isBegun,
    isCalled,
    isHearing,
    isIts,
    isUnsaid,
    key,
    look,
    open,
    role,
    since,
    start,
    talk,
  };
});
