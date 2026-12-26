const HOUR_MS = 3_600_000;

/** Chief of Staff, the one of all of Sidecar and of no project. It has no row in the window: ⌘K brings it to the prompt of any place, and Settings always has it there. What was said within the hour, or not seen yet, is still there when it comes. The thread of one of its little ones opens there too, as `job`, and one that waits for the user is `isWaitedFor`, since no row says so. */
export const $chief = defineStore(() => {
  const sidecar = $sidecar();
  const settings = $settings();
  const cover = $cover();
  const task = $task();
  const ticket = $ticket();
  const helpers = $helper();
  const { isIts, key, start, talk } = useLastingChat();
  const isCalled = ref(false);
  const since = ref(Date.now() - HOUR_MS);
  const focusAsked = ref(0);
  const jobId = ref<string>();

  const face = faceOf({ name: ROLE_NAME.EA, role: "EA" });

  const place = computed(() => [sidecar.sessionKey, task.slug, ticket.project, ticket.slug, cover.isOpen]);
  const isInFront = computed(
    () => !!key.value && sidecar.sessionKey === key.value && !task.slug && !ticket.project && !cover.isOpen,
  );
  const isHearing = computed(() => isCalled.value || settings.isOpen);
  const job = computed(() => (jobId.value ? helpers.of(jobId.value) : undefined));
  const isWaitedFor = computed(() => helpers.all.some((one) => !one.project && helpers.isWaiting(one)));
  const isUnseen = computed(() => !!key.value && !!$conversation().seen.keys[key.value]);

  watch(isHearing, (now) => {
    if (now && !isUnseen.value) since.value = Date.now() - HOUR_MS;
  });

  const call = (): void => {
    jobId.value = undefined;
    if (!isHearing.value && !isInFront.value) isCalled.value = true;
    focusAsked.value += 1;
  };

  const openJob = (id: string): void => {
    call();
    jobId.value = id;
  };

  const dismiss = (): void => {
    jobId.value = undefined;
    isCalled.value = false;
  };

  watch([place, () => settings.isOpen], dismiss);

  return {
    call,
    dismiss,
    face,
    focusAsked,
    isCalled,
    isHearing,
    isIts,
    isUnseen,
    isWaitedFor,
    job,
    key,
    openJob,
    since,
    start,
    talk,
  };
});
