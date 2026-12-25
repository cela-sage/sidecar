import type { ComputedRef } from "vue";
import type { StageLine } from "~/stores/project/lines";

export interface StageSaid {
  said: ComputedRef<StageLine[]>;
  /** Changes with whoever the words are about, so the same words are a new text there. */
  scene: ComputedRef<string>;
}

/** What is said, one text after another. One that is there only later in a scene has waited already, so it is said at once. */
export const useStageSaid = (): StageSaid => {
  const flow = $projectFlow();
  const rules = $projectRule();
  const voices = $projectVoices();
  const lines = $projectLines();
  const np = $newProject();
  const ask = $projectAsk();
  const setup = $setup();
  const due = ref(new Set<string>());
  let since = performance.now();
  let timers: ReturnType<typeof setTimeout>[] = [];

  const scene = computed(() => [flow.step, rules.open, voices.open, flow.step === "setup" && setup.scene].join());

  const stop = (): void => {
    for (const timer of timers) clearTimeout(timer);
  };
  /** One that shows while an answer is on its way stays out of the talk, where the answer comes next. */
  const say = (list: StageLine[]): void => {
    stop();
    const passed = performance.now() - since;
    const add = (now: StageLine[]): void => {
      const fresh = now.filter(({ text }) => !due.value.has(text));
      due.value = new Set([...due.value, ...fresh.map(({ text }) => text)]);
      if (ask.isBusy) return;
      for (const { isTalk, text } of fresh)
        if (isTalk) np.draft.talk = DraftTalk.once(np.draft.talk, { isMine: false, step: flow.step, text });
    };
    const later = list.filter(({ at }) => at * 1000 > passed);
    add(list.filter((one) => !later.includes(one)));
    timers = later.map((one) => setTimeout(() => add([one]), one.at * 1000 - passed));
  };

  watch(
    [scene, () => lines.list],
    ([now, list], [was]) => {
      if (now !== was) {
        since = performance.now();
        due.value = new Set();
      }
      say(list);
    },
    { immediate: true },
  );
  onScopeDispose(stop);

  return { said: computed(() => lines.list.filter(({ text }) => due.value.has(text))), scene };
};
