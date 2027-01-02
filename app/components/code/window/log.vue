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

const everyone = (): CodeLine[] => {
  const byTip = new Map(branches.all.map((one) => [one.sha, one]));
  const commits = log.rows.map((row): CodeLine => ({
    id: row.sha,
    kind: "commit",
    row,
    ...filled({ branch: row.of ? byTip.get(row.of) : undefined }),
  }));
  return [...workOf(branches.all), ...commits];
};

const one = (): CodeLine[] => {
  const branch = branches.picked;
  if (!branch) return [];
  const isMain = !!branch.isMain;
  const commits = log.rows.map((row): CodeLine => {
    const isOwn = isMain || !!row.of;
    return { id: row.sha, isDim: !isOwn, kind: "commit", row, ...(isOwn ? { branch } : {}) };
  });
  const at = log.rows.findIndex((row) => (isMain ? !row.isLocal : !row.of));
  if (at < 0 || (isMain && !at)) return [...workOf([branch]), ...commits];
  const label: CodeLine = { id: "label", kind: "label", text: isMain ? "Pushed" : (branches.main?.name ?? "main") };
  return [...workOf([branch]), ...commits.slice(0, at), label, ...commits.slice(at)];
};

const lines = computed(() => (branches.isAll ? everyone() : one()));
const graph = computed(() => {
  if (filter.isOn) return CodeGraph.apart(lines.value);
  if (!branches.isAll) return CodeGraph.oneLine(lines.value, log.hasMore);
  const { main } = branches;
  return CodeGraph.everyBranch(lines.value, main?.tree?.changes.length ? `work:${main.tree.path}` : main?.sha);
});

const isPicked = (line: CodeLine): boolean => {
  const { pick } = picked;
  if (line.kind === "work") return pick?.kind === "work" && pick.tree === line.branch.tree?.path;
  if (line.kind === "label" || !pick || pick.kind === "work") return false;
  if (pick.kind === "commit") return pick.sha === line.id;
  return branches.picked?.isMain ? line.row.isLocal && !line.isDim : !line.isDim;
};

const press = (line: CodeLine): void => {
  const isAgain = isPicked(line) && picked.pick?.kind !== "branch";
  if (isAgain && !branches.isAll) return picked.take({ kind: "branch" });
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
        :is-first="!isPicked(line) || at === 0 || !isPicked(lines[at - 1] ?? line)"
        :is-last="!isPicked(line) || at === lines.length - 1 || !isPicked(lines[at + 1] ?? line)"
        :is-picked="isPicked(line)"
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
