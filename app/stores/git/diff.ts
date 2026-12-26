import { clamp, isEqual } from "es-toolkit";
import type { GitDiff } from "~~/shared/types/git/change";
import { $branches } from "./branches.ts";
import { $list } from "./list.ts";
import { $log } from "./log.ts";
import { $tab } from "./tab.ts";

/** The picked file's two sides. A write anywhere in the repo reads the diff again, so an equal one keeps the old and draws nothing. */
export const $diff = defineStore(() => {
  const sidecar = $sidecar();
  const tab = $tab();
  const log = $log();
  const branches = $branches();
  const list = $list();
  const hunkAt = ref(0);
  const linesOf = ref<number>();
  const {
    clear,
    data,
    refresh: load,
  } = useApi(
    () => {
      if (!sidecar.sessionKey || !list.current) return undefined;
      const { from, path, scope } = list.current;
      return api.git.diff(sidecar.sessionKey, { from, path, scope, ...list.revs });
    },
    {
      immediate: false,
      watch: [() => tab.chip, () => log.card?.sha, () => branches.compare?.rightSha, () => list.picked],
    },
  );

  const view = computed<GitDiff | undefined>((last) => (isEqual(last, data.value) ? last : data.value));
  const file = computed(() => (view.value && "file" in view.value ? view.value.file : undefined));
  const pick = computed(() => (view.value && "pick" in view.value ? view.value.pick : undefined));
  const canPickHunks = computed(() => !!pick.value && !pick.value.isWhole);

  const moveHunk = (by: number): void => {
    const count = file.value?.changes.length ?? 0;
    if (count) hunkAt.value = clamp(hunkAt.value + by, 0, count - 1);
  };

  const enter = (): void => {
    if (file.value?.changes.length && canPickHunks.value) list.zone = "diff";
  };

  const toggleLines = (change: number): void => {
    linesOf.value = linesOf.value === change ? undefined : change;
  };

  tab.onRead(load);

  watch(
    () => list.picked,
    () => {
      hunkAt.value = 0;
      linesOf.value = undefined;
    },
  );
  watch(
    () => [log.isBlame, list.current?.path, list.revs.to, tab.chip, tab.repo?.sha] as const,
    ([isOn, path]) => {
      if (!isOn || !path) {
        log.blameLines = [];
        return;
      }
      const rev = tab.chip === "work" ? undefined : (list.revs.to ?? tab.repo?.sha);
      void log.loadBlame({ path, rev });
    },
  );
  watch(() => sidecar.sessionKey, clear);

  return { canPickHunks, enter, file, hunkAt, linesOf, moveHunk, pick, toggleLines, view };
});
