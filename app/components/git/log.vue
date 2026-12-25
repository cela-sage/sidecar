<script lang="ts" setup>
import { Chip, CutText, Icon, MenuItem, MenuList, Tooltip } from "@cela/design";
import { useInfiniteScroll } from "@vueuse/core";
import { uniq } from "es-toolkit";
import type { GitMaker } from "~~/shared/types/git/person";

const { isShort } = defineProps<{ isShort: boolean }>();

const { branches, log, tab } = $git();
const sidecar = $sidecar();
const searchField = useTemplateRef<HTMLInputElement>("searchField");
const table = useTemplateRef<HTMLElement>("table");
const pathDraft = ref("");

const graph = computed(() => GitGraph.of(log.rows, log.isFiltering));
const hasRemote = computed(() => !!tab.repo?.hasRemote);
const authors = computed(() => uniq(log.rows.map((one) => one.author)).toSorted());

const scope = computed(() => {
  if (!log.isFiltering) return tab.repo?.logScope ?? "";
  const count = log.rows.length;
  return `${count}${log.hasMore ? "+" : ""} ${count === 1 ? "commit matches" : "commits match"}`;
});

const branchLabel = computed(() => {
  if (log.branch) return `Branch: ${log.branch}`;
  const here = tab.repo?.label ?? "HEAD";
  const main = tab.repo?.mainName;
  return main && main !== here ? `Branch: ${here}, ${main}` : `Branch: ${here}`;
});

const emptyText = computed(() => {
  const typed = log.text.trim();
  if (typed) return `No commit matches ${typed}`;
  if (log.branch) return `No commit on ${log.branch}`;
  const main = tab.repo?.mainName;
  return `No commit on ${tab.repo?.label ?? "HEAD"}${main ? ` or ${main}` : ""}`;
});

const whenOf = (at: number): string => When.age(at);

const makerTip = (maker: GitMaker): string =>
  `${maker.name ?? "A conversation"} made this · opens that turn in History`;

const applyPath = (close: () => void): void => {
  log.path = pathDraft.value.trim() || undefined;
  close();
};

useInfiniteScroll(table, () => log.more(), { canLoadMore: () => log.hasMore, distance: 120 });

watch(
  () => log.selected,
  () => void nextTick(() => table.value?.querySelector('[data-on="true"]')?.scrollIntoView({ block: "nearest" })),
);

defineExpose({ focus: () => searchField.value?.focus() });
</script>

<template>
  <div class="log" :data-short="isShort" data-region="review-git-log">
    <div class="filters">
      <label class="search">
        <Icon class="glass" name="search" :size="12" />
        <Tooltip class="fill" label="Filter by text or hash · /">
          <input
            ref="searchField"
            v-model="log.text"
            class="search-field"
            placeholder="Text or hash"
            aria-label="Filter by text or hash"
            @keydown.esc.stop="searchField?.blur()"
          />
        </Tooltip>
      </label>

      <Popover placement="bottom" width="w-56" @update:open="(open) => open && branches.load()">
        <template #trigger>
          <Tooltip label="Filter by branch">
            <Chip :pressed="!!log.branch">
              {{ branchLabel }}
              <Icon name="chevronDown" :size="12" />
            </Chip>
          </Tooltip>
        </template>
        <template #default="{ close }">
          <MenuList class="menu" label="Branch">
            <MenuItem :checked="!log.branch" radio @click="((log.branch = undefined), close())">
              This branch and its base
            </MenuItem>
            <MenuItem
              v-for="one in branches.list.local"
              :key="one.name"
              :checked="log.branch === one.name"
              radio
              @click="((log.branch = one.name), close())"
            >
              {{ one.name }}
            </MenuItem>
          </MenuList>
        </template>
      </Popover>

      <Popover placement="bottom" width="w-56">
        <template #trigger>
          <Tooltip label="Filter by author">
            <Chip :pressed="!!log.author">
              {{ log.author ? `Author: ${log.author}` : "Author" }}
              <Icon name="chevronDown" :size="12" />
            </Chip>
          </Tooltip>
        </template>
        <template #default="{ close }">
          <MenuList class="menu" label="Author">
            <MenuItem :checked="!log.author" radio @click="((log.author = undefined), close())">Anyone</MenuItem>
            <MenuItem
              v-for="one in authors"
              :key="one"
              :checked="log.author === one"
              radio
              @click="((log.author = one), close())"
            >
              {{ one }}
            </MenuItem>
          </MenuList>
        </template>
      </Popover>

      <Popover placement="bottom" width="w-72">
        <template #trigger>
          <Tooltip label="Filter by path">
            <Chip :pressed="!!log.path">
              {{ log.path ? `Path: ${log.path}` : "Path" }}
              <Icon name="chevronDown" :size="12" />
            </Chip>
          </Tooltip>
        </template>
        <template #default="{ close }">
          <input
            v-model="pathDraft"
            class="path-field"
            placeholder="A file or a folder, then ↵"
            aria-label="Filter by path"
            @keydown.enter="applyPath(close)"
          />
        </template>
      </Popover>

      <span class="spacer" />
      <span v-if="hasRemote" class="legend mono-meta">
        <span class="key">
          <span class="dot" data-hollow="true" />
          only here
        </span>
        <span class="key">
          <span class="dot" />
          on origin
        </span>
      </span>
    </div>

    <p v-if="scope" class="scope mono-meta">{{ scope }}</p>

    <div ref="table" class="rows" role="list" aria-label="Commits">
      <p v-if="!log.rows.length && log.isFiltering" class="state-list">{{ emptyText }}</p>
      <div
        v-for="(row, index) in log.rows"
        :key="row.sha"
        class="row"
        role="listitem"
        :data-on="row.sha === log.selected"
        @click="log.pick(row.sha)"
      >
        <svg class="graph" :width="graph[index]?.width" height="26" aria-hidden="true">
          <line
            v-for="(one, at) in graph[index]?.lines"
            :key="at"
            :data-tone="one.tone"
            :x1="one.x1"
            :x2="one.x2"
            :y1="one.y1"
            :y2="one.y2"
          />
          <circle
            :cx="graph[index]?.x"
            cy="13"
            r="4"
            :data-hollow="!!graph[index]?.isHollow && hasRemote"
            :data-tone="graph[index]?.tone"
          />
        </svg>
        <span class="what">
          <CutText class="subject" :text="row.subject" />
          <span v-for="ref_ in row.refs" :key="ref_.name" class="ref" :data-head="!!ref_.isHead">{{ ref_.name }}</span>
        </span>
        <Tooltip v-if="row.maker" :label="makerTip(row.maker)">
          <button class="maker plain-button focusable" type="button" @click.stop="log.openMaker(row.maker)">
            <OrgAgentIcon
              v-if="row.maker.isAgent"
              :face="row.maker.face"
              :name="row.maker.name"
              :presence="sidecar.sessionOf(row.maker.key)?.presence"
              :role="row.maker.role"
              :size="16"
            />
            <span class="maker-name">{{ row.maker.name ?? row.author }}</span>
          </button>
        </Tooltip>
        <span v-else class="who">{{ row.author }}</span>
        <span class="when mono-meta">{{ whenOf(row.at) }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.fill {
  @apply flex min-w-0 flex-1;
}

.log {
  @apply flex min-h-0 flex-1 flex-col;
}

.log[data-short="true"] {
  @apply h-2/5 flex-none;
}

.filters {
  @apply flex h-10 flex-none items-center gap-1.5 border-b border-b-line px-3.5;
}

.search {
  @apply flex h-6.5 w-50 flex-none items-center gap-1.5 rounded-full border border-line bg-surface px-2.25;
}

.search:focus-within {
  @apply border-line-strong outline-2 outline-offset-2 outline-focus-ring;
}

.glass {
  @apply flex-none text-ink-secondary;
}

.search-field {
  @apply min-w-0 flex-1 border-0 bg-transparent p-0 ink-text-caption text-ink outline-none;
}

.menu {
  @apply max-h-60 overflow-auto;
}

.path-field {
  @apply w-full rounded-md border border-line bg-surface px-2 py-1 ink-text-caption font-mono text-ink outline-none;
}

.spacer {
  @apply flex-1;
}

.legend {
  @apply inline-flex flex-none items-center gap-2.5 text-ink-secondary normal-case;
}

.key {
  @apply inline-flex items-center gap-1;
}

.dot {
  @apply block size-2.25 rounded-full bg-ink-secondary;
}

.dot[data-hollow="true"] {
  @apply border border-ink bg-transparent;
}

.scope {
  @apply m-0 flex-none truncate px-3.5 pt-1.5 pb-1 text-ink-secondary normal-case;
}

.rows {
  @apply min-h-0 flex-1 overflow-auto px-2 pb-1;
}

.row {
  @apply flex h-6.5 cursor-pointer items-center gap-2 rounded-md px-1.5;
}

@media (hover: hover) and (pointer: fine) {
  .row:hover {
    @apply bg-surface-raised;
  }
}

.row[data-on="true"] {
  @apply bg-surface-raised;
}

.graph {
  @apply flex-none overflow-hidden;
}

.graph line {
  stroke-width: 1.5;
}

.graph [data-tone="ink"] {
  @apply fill-ink stroke-ink;
}

.graph [data-tone="main"] {
  @apply fill-ink-secondary stroke-ink-secondary;
}

.graph [data-tone="side"] {
  @apply fill-ink-tertiary stroke-ink-tertiary;
}

.graph circle {
  stroke-width: 1.5;
}

.graph circle[data-hollow="true"] {
  @apply fill-surface;
}

.what {
  @apply flex min-w-0 flex-1 items-center gap-1.5;
}

.subject {
  @apply min-w-0 truncate ink-text-body;
}

.row[data-on="true"] .subject {
  @apply font-medium;
}

.ref {
  @apply flex-none rounded-full bg-surface-raised px-1.5 py-px ink-text-meta-strong whitespace-nowrap text-ink-secondary;
}

.ref[data-head="true"] {
  @apply bg-invert text-canvas;
}

.who {
  @apply w-24 flex-none truncate ink-text-caption text-ink-secondary;
}

.maker {
  @apply inline-flex w-24 flex-none cursor-pointer items-center gap-1.5;
}

.maker-name {
  @apply min-w-0 truncate ink-text-caption text-ink;
}

.when {
  @apply w-11 flex-none text-right text-ink-tertiary normal-case;
}
</style>
