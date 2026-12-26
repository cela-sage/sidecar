import type { AgentFace } from "~~/shared/types/conversation/status";

/** Who leads the front project. Its name and color are the project's, so it has both before its first message. It has a chat like everyone else, and hears the prompt of the project's places that have no chat of their own. */
export const $lead = defineStore(() => {
  const sidecar = $sidecar();
  const front = $frontProject();
  const cover = $cover();
  const ticket = $ticket();
  const since = ref(Date.now());
  const saved = $saved();

  const project = computed(() => front.project?.key ?? "");
  const { isBegun, isIts, key, start, talk } = useLastingChat(() => project.value);

  const look = computed((): AgentFace => {
    const lead = front.project?.lead;
    return { name: lead?.name ?? ROLE_NAME.PL, color: projectColorOf(lead) };
  });
  const face = computed(() => faceOf({ ...look.value, role: "PL" }));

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

  const isHearing = computed(() => cover.isOpen || (!!ticket.project && !ticket.slug) || !sidecar.sessionKey);
  watch(isHearing, () => (since.value = Date.now()));

  /** Opens its chat, which is the window's own home until it has said a first word. */
  const open = (): void => {
    $chief().dismiss();
    cover.close();
    if (key.value) return $nav().go({ kind: "conversation", key: key.value });
    $task().close();
    ticket.close();
    void navigateTo("/", { replace: true });
  };

  return { begin, face, firstStatus, isBegun, isHearing, isIts, key, look, open, since, start, talk };
});
