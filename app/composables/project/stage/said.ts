import type { ComputedRef } from "vue";
import type { StageLine } from "~/stores/project/talk/lines";

export interface StageSaid {
  said: ComputedRef<StageLine[]>;
  scene: ComputedRef<string>;
}

export const useStageSaid = (): StageSaid => {
  const { ask, editor, flow, lines, rules, voices } = $project();
  const { status } = $setup();
  const due = ref(new Set<string>());
  let since = performance.now();
  let timers: ReturnType<typeof setTimeout>[] = [];

  const scene = computed(() => [flow.step, rules.open, voices.open, flow.step === "setup" && status.scene].join());

  const stop = (): void => {
    for (const timer of timers) clearTimeout(timer);
  };
  const say = (list: StageLine[]): void => {
    stop();
    const passed = performance.now() - since;
    const add = (now: StageLine[]): void => {
      const fresh = now.filter(({ text }) => !due.value.has(text));
      due.value = new Set([...due.value, ...fresh.map(({ text }) => text)]);
      if (ask.isBusy) return;
      for (const { isTalk, text } of fresh)
        if (isTalk) editor.draft.talk = DraftTalk.once(editor.draft.talk, { isMine: false, step: flow.step, text });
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
