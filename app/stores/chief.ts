const HOUR_MS = 3_600_000;

/** Chief of Staff, the one of all of Sidecar and of no project. It has no row in the window: ⌘K brings it to the prompt of any place, and Settings always has it there. What was said within the hour, or not seen yet, is still there when it comes. */
export const $chief = defineStore(() => {
  const sidecar = $sidecar();
  const settings = $settings();
  const cover = $cover();
  const task = $task();
  const ticket = $ticket();
  const { isIts, key, start, talk } = useLastingChat();
  const isCalled = ref(false);
  const since = ref(Date.now() - HOUR_MS);
  const focusAsked = ref(0);

  const face = faceOf({ name: ROLE_NAME.EA, role: "EA" });

  const place = computed(() => [sidecar.sessionKey, task.slug, ticket.project, ticket.slug, cover.isOpen]);
  const isInFront = computed(
    () => !!key.value && sidecar.sessionKey === key.value && !task.slug && !ticket.project && !cover.isOpen,
  );
  const isHearing = computed(() => isCalled.value || settings.isOpen);
  const isUnseen = computed(() => !!key.value && !!$conversation().seen.keys[key.value]);

  watch(isHearing, (now) => {
    if (now && !isUnseen.value) since.value = Date.now() - HOUR_MS;
  });

  const call = (): void => {
    if (!isHearing.value && !isInFront.value) isCalled.value = true;
    focusAsked.value += 1;
  };

  const dismiss = (): void => {
    isCalled.value = false;
  };

  watch([place, () => settings.isOpen], dismiss);

  return { call, dismiss, face, focusAsked, isCalled, isHearing, isIts, isUnseen, key, since, start, talk };
});
