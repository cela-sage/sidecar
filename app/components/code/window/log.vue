<script lang="ts" setup>
import { useInfiniteScroll } from "@vueuse/core";

const { branches, filter, log, picked } = $code();
const box = useTemplateRef<HTMLElement>("box");

const workOf = (all: typeof branches.all): CodeLine[] =>
  filter.isOn
    ? []
    : all
        .filter((one) => one.tree?.changes.length)
        .map((branch) => ({ branch, id: `work:${branch.tree?.path}`, kind: "work" }));

const byTip = computed(
  () => new Map([...branches.all, branches.picked].flatMap((one) => (one ? [[one.sha, one]] : []))),
);

const lines = computed((): CodeLine[] => {
  const { all, isAll, picked: one } = branches;
  const isWhole = isAll || !one?.commits || one.isMain;
  const commits = log.rows.map((row): CodeLine => ({
    id: row.sha,
    isDim: !isWhole && row.of !== one.sha,
    kind: "commit",
    row,
    ...filled({ branch: row.of ? byTip.value.get(row.of) : undefined }),
  }));
  return [...workOf(isAll ? all : [one].flatMap((given) => given ?? [])), ...commits];
});

const graph = computed(() => {
  if (filter.isOn) return CodeGraph.apart(lines.value);
  const { isAll, main } = branches;
  const work = lines.value.find((line) => line.kind === "work" && line.branch.isMain);
  const first = lines.value.find((line) => line.kind === "commit" && !line.row.of);
  const trunk = work?.id ?? (isAll ? main?.sha : first?.id);
  return CodeGraph.drawn(lines.value, { isTrunkOnly: !isAll, ...filled({ trunk }) });
});

// A branch is named once, at its newest row, which is what isn't committed yet where there is some.
const isNamedAbove = ({ name }: CodeLabel): boolean =>
  lines.value.some((line) => line.kind === "work" && !line.branch.isMain && line.branch.name === name);

const labelsOf = (line: CodeLine): CodeLabel[] => {
  if (line.kind === "work") return line.branch.isMain ? [] : [CodeLabels.ofBranch(line.branch)];
  const labels = CodeLabels.ofRow(line.row, { branches: branches.all, refs: branches.refs });
  return labels.filter((label) => !isNamedAbove(label));
};

const isPicked = (line: CodeLine): boolean => {
  const { pick } = picked;
  if (line.kind === "work") return pick?.kind === "work" && pick.tree === line.branch.tree?.path;
  return pick?.kind === "commit" && pick.sha === line.id;
};

const press = (line: CodeLine): void => {
  if (isPicked(line) && !branches.isAll) return picked.take({ kind: "branch" });
  if (line.kind === "work" && line.branch.tree) picked.take({ kind: "work", tree: line.branch.tree.path });
  if (line.kind === "commit") picked.take({ kind: "commit", sha: line.id });
};

useInfiniteScroll(box, () => log.more(), { canLoadMore: () => log.hasMore, distance: 240 });

watch(
  () => picked.commit?.sha,
  () => void nextTick(() => box.value?.querySelector('[data-picked="true"]')?.scrollIntoView({ block: "nearest" })),
);

watch(
  () => [branches.isAll, branches.picked?.name],
  () => box.value?.scrollTo({ top: 0 }),
);
</script>

<template>
  <div class="log">
    <CodeWindowFilters />
    <div ref="box" class="commits" role="list" aria-label="Commits">
      <CodeWindowLine
        v-for="(line, at) in lines"
        :key="line.id"
        :graph="graph[at]"
        :is-picked="isPicked(line)"
        :labels="labelsOf(line)"
        :line="line"
        @press="press(line)"
      />
      <p v-if="filter.isOn && !lines.length && !log.hasMore" class="none">No commit matches</p>
    </div>
  </div>
</template>

<style scoped>
.log {
  @apply flex min-h-0 flex-col;
}

.commits {
  @apply flex min-h-0 flex-1 scrollbar-none flex-col overflow-y-auto px-2 pb-2;
}

.none {
  @apply state-list;
}
</style>
