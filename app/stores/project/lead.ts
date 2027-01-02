import type { AgentFace } from "~~/shared/types/conversation/status";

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
  const face = computed(() => projectLeadFace(front.project?.lead));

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

  const isHearing = computed(
    () => cover.isOpen || (!!ticket.project && !ticket.slug && !ticket.hasChat) || !sidecar.sessionKey,
  );
  watch(isHearing, () => (since.value = Date.now()));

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
