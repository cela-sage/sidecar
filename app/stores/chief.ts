import type { DraftText } from "~/utils/project";

const HOUR_MS = 3_600_000;

/** In its pill beside Settings, on its way, or over the project. */
export type ChiefPlace = "home" | "moving" | "over";

/** Chief of Staff, the one of all of Sidecar and of no project. Its pill stands beside Settings, ⌘K brings it over the whole project, and Settings always has it. What was said within the hour, or not seen yet, is there when it comes, and `isRecalled` holds all that came before. The thread of one of its little ones opens there too, as `job`, and one that waits for the user is `isWaitedFor`, since no row says so. What it writes unasked its pill tells, from `textsFrom` on, until the user folds that. It `isOut` as soon as it leaves its pill, until it is back in it. */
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

  const front = computed(() => [sidecar.sessionKey, task.slug, ticket.project, ticket.slug, cover.isOpen]);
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

  const toggle = (): void => (isCalled.value ? dismiss() : call());

  const fold = (): void => {
    if (news.value) chat.foldedAt = news.value.endedAt;
  };

  const recall = (): void => {
    isRecalled.value = true;
  };

  const settle = (): void => {
    isRecalled.value = false;
  };

  const setUp = computed(() => (chat.setUp.talk.length ? DraftTalk.blocksOf(chat.setUp) : undefined));
  /** What was said while a project was set up goes on in this chat. */
  const keep = (talk: DraftText[]): void => {
    chat.setUp = { at: Date.now(), talk: talk.map(({ isMine, text }) => ({ isMine, text })) };
  };

  watch([front, () => settings.isOpen], dismiss);

  return {
    call,
    dismiss,
    face,
    focusAsked,
    fold,
    isCalled,
    isHearing,
    isIts,
    isOut,
    isRecalled,
    isTexting,
    isUnseen,
    isWaitedFor,
    job,
    keep,
    key,
    openJob,
    place,
    recall,
    settle,
    setUp,
    since: computed(() => (isRecalled.value ? 0 : hour.value)),
    start,
    talk,
    textsFrom,
    toggle,
  };
});
