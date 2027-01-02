import type { CodeSides } from "~/utils/code";
import type { PickPress } from "~/utils/editor/code/picks";
import type { CodeShownDiff } from "~/stores/code/tabs";
import type { GitRows } from "~~/shared/types/git/change";
import type { ReviewFile } from "~~/shared/types/review";

export interface CodeTicksOptions {
  file: () => ReviewFile | undefined;
  isDirty: () => boolean;
  shown: () => CodeShownDiff;
}

export interface CodeTicksView {
  marks: ComputedRef<CodeSides | undefined>;
  point: (side: keyof GitRows, line?: number) => void;
  press: (side: keyof GitRows, press: PickPress) => void;
}

/** The boxes beside a change that is about to be committed. While it is typed in they stay away, as its lines move. */
export const useCodeTicks = ({ file, isDirty, shown }: CodeTicksOptions): CodeTicksView => {
  const { picked, place, ticks } = $code();
  const pointed = ref<Partial<GitRows>>({});

  const path = computed(() => shown().ask.path);
  const isOffered = computed(
    () =>
      place.isGitOpen &&
      picked.isWriting &&
      shown().ask.scope === "work" &&
      picked.work?.tree?.path === shown().blame.tree &&
      !isDirty(),
  );
  const ticked = computed(() => (isOffered.value ? file() : undefined));
  const marks = computed(() => {
    const now = ticked.value;
    if (!now) return undefined;
    return CodeTicks.marksOf({
      file: now,
      out: ticks.outOf(path.value, now),
      pointed: CodeTicks.blockOf(now, pointed.value),
    });
  });

  const point = (side: keyof GitRows, line?: number): void => {
    pointed.value = line ? { [side]: [line - 1] } : {};
  };

  const press = (side: keyof GitRows, { isLine, isOn, isPaired, lines }: PickPress): void => {
    const now = ticked.value;
    if (!now) return;
    const pressed = { new: [], old: [], [side]: lines.map((line) => line - 1) };
    const block = now.changes[CodeTicks.blockOf(now, pressed)];
    const one = isPaired ? CodeTicks.paired(now, pressed) : pressed;
    const rows = isLine ? one : block && CodeTicks.linesOf(block);
    if (rows) ticks.tickRows(path.value, { file: now, isOn, rows });
  };

  watch(ticked, (now) => now && ticks.follow(path.value, now));

  return { marks, point, press };
};
