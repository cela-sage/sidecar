const HOUR_MS = 3_600_000;

export type ChiefPlace = "home" | "moving" | "over";

export const $chief = defineStore(() => {
  const sidecar = $sidecar();
  const settings = $settings();
  const cover = $cover();
  const task = $task();
  const ticket = $ticket();
  const helpers = $helper();
  const { chat } = $saved();
  const { isIts, key, start, talk } = useLastingChat();
  const isCalled = ref(false);
  const place = ref<ChiefPlace>("home");
  const isOut = computed(() => place.value !== "home");
  const isTexting = ref(false);
  const isRecalled = ref(false);
  const hour = ref(Date.now() - HOUR_MS);
  const focusAsked = ref(0);
  const jobId = ref<string>();

  const face = faceOf({ name: ROLE_NAME.EA, role: "EA" });

  const front = computed(() => [
    sidecar.sessionKey,
    task.slug,
    ticket.project,
    ticket.isComing,
    ticket.slug,
    cover.isOpen,
  ]);
  const isInFront = computed(
    () => !!key.value && sidecar.sessionKey === key.value && !task.slug && !ticket.project && !cover.isOpen,
  );
  const isHearing = computed(() => isCalled.value || settings.isOpen);
  const job = computed(() => (jobId.value ? helpers.of(jobId.value) : undefined));
  const isWaitedFor = computed(() => helpers.all.some((one) => !one.project && helpers.isWaiting(one)));
  const news = computed(() => $conversation().seen.keys[talk.value]);
  const isUnseen = computed(() => !!news.value);
  const textsFrom = computed(() => {
    if (!news.value || isHearing.value || isInFront.value) return undefined;
    return news.value.endedAt > chat.foldedAt ? news.value.firstAt : undefined;
  });

  watch(isHearing, (now) => {
    if (now && !isUnseen.value) hour.value = Date.now() - HOUR_MS;
  });

  const focus = (): void => {
    focusAsked.value += 1;
  };

  const call = (): void => {
    jobId.value = undefined;
    if (!isHearing.value && !isInFront.value) isCalled.value = true;
    focus();
  };

  const openJob = (id: string): void => {
    call();
    jobId.value = id;
  };

  const dismiss = (): void => {
    jobId.value = undefined;
    isCalled.value = false;
  };

  const { cross, crossing, leave } = useChiefSpace({ dismiss, focus, isInFront: () => isInFront.value });

  const enter = (): void => {
    if (key.value) $nav().go({ kind: "conversation", key: key.value });
    else dismiss();
  };

  const toggle = (): void => (isCalled.value ? enter() : call());

  const fold = (): void => {
    if (news.value) chat.foldedAt = news.value.endedAt;
  };

  const recall = (): void => {
    isRecalled.value = true;
  };

  const settle = (): void => {
    isRecalled.value = false;
  };

  watch([front, () => settings.isOpen], dismiss);

  return {
    call,
    cross,
    crossing,
    dismiss,
    enter,
    face,
    focusAsked,
    fold,
    isCalled,
    isHearing,
    isInFront,
    isIts,
    isOut,
    isRecalled,
    isTexting,
    isUnseen,
    isWaitedFor,
    job,
    key,
    leave,
    openJob,
    place,
    recall,
    settle,
    since: computed(() => (isRecalled.value ? 0 : hour.value)),
    start,
    talk,
    textsFrom,
    toggle,
  };
});
