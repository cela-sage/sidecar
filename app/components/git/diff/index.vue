<script lang="ts" setup>
import type { GitChange } from "~~/shared/types/git/change";
import type { ReviewFile } from "~~/shared/types/review";
import type { PickMarks } from "~/utils/editor/code/picks";
import type { GitPick } from "~/stores/git/list";

const { current, file } = defineProps<{ current: GitChange & GitPick; file: ReviewFile }>();

const review = $review();
const git = $git();
const log = $gitLog();
const branches = $gitBranches();
const diff = $gitDiff();
const stage = $gitStage();
const viewer = useTemplateRef<{ reveal: (change: number) => void }>("viewer");

const heads = computed<[string, string]>(() => {
  if (git.chip === "log") {
    if (file.isNew) return ["Did not exist", log.card?.short ?? ""];
    return [shortSha(log.card?.parent ?? ""), log.card?.short ?? ""];
  }
  if (git.chip === "compare") return branches.compare?.heads ?? ["", ""];
  if (current.scope === "against") return git.repo?.against?.heads ?? ["", ""];
  if (current.kind === "U") return ["Did not exist", "Now on disk"];
  return [`HEAD · ${git.repo?.shortHead ?? ""}`, "Now on disk"];
});

const marks = computed(() => {
  if (!diff.pick || !diff.canPickHunks) return undefined;
  const { staged } = diff.pick;
  const out: { new: PickMarks; old: PickMarks } = { new: { boxes: [], faint: [] }, old: { boxes: [], faint: [] } };
  for (const [change, hunk] of file.changes.entries()) {
    for (const row of GitPicks.rowsOf(hunk)) {
      const isOn = GitPicks.isRowOn(row, staged);
      if (!isOn && row.old >= 0) out.old.faint.push(row.old + 1);
      if (!isOn && row.new >= 0) out.new.faint.push(row.new + 1);
      if (diff.linesOf !== change) continue;
      if (row.new >= 0) out.new.boxes.push({ isOn, line: row.new + 1 });
      else out.old.boxes.push({ isOn, line: row.old + 1 });
    }
  }
  return out;
});

const blame = computed(() => (log.isBlame ? log.blameShown.map(({ text, tip }) => ({ text, tip })) : []));

const onBox = (side: "old" | "new", line: number): void => {
  const change = diff.linesOf ?? -1;
  const hunk = file.changes[change];
  if (!hunk) return;
  const index = GitPicks.rowsOf(hunk).findIndex((row) => row[side] === line - 1);
  if (index >= 0) void stage.toggleRow(change, index);
};

const openBlamed = (line: number): void => {
  const mark = log.blameShown[line - 1];
  if (!mark || mark.isUncommitted) return;
  git.chip = "log";
  void log.open(mark.sha);
};

watch(
  () => diff.hunkAt,
  (at) => viewer.value?.reveal(at),
);
</script>

<template>
  <GitDiffHead :current="current" :file="file" />
  <div class="heads mono-meta">
    <span>{{ heads[0] }}</span>
    <span>{{ heads[1] }}</span>
  </div>
  <div class="diff">
    <DiffSideBySide
      ref="viewer"
      :key="`${current.scope}:${current.path}`"
      :file="file"
      is-fill
      is-readonly
      :is-compact="review.isCompact"
      :is-wrapped="review.isWrapped"
      :marks="marks"
      :blame="blame"
      @blame="openBlamed"
      @box="onBox"
    >
      <template v-if="diff.canPickHunks" #hunk="{ change }">
        <GitHunk :change="change" />
      </template>
    </DiffSideBySide>
  </div>
</template>

<style scoped>
.heads {
  @apply grid flex-none grid-cols-2 border-b border-b-line bg-surface-raised py-1.25 pr-0 pl-13.5 text-ink-tertiary normal-case;
}

.diff {
  @apply min-h-0 flex-1;
}
</style>
