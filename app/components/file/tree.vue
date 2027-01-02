<script lang="ts" setup>
import { FileIcon, ListRow, Tooltip } from "@cela/design";
import type { TreeSource } from "~/composables/file/tree";
import type { TreeEntry } from "~~/shared/types/file";

type Row =
  { kind: "entry"; entry: TreeEntry; depth: number; isOpen: boolean } | { kind: "loading"; key: string; depth: number };

const {
  source,
  selected,
  pinned,
  isOpenByDefault = false,
  hasGuides = false,
  reveals = false,
  toneOf,
} = defineProps<{
  source: TreeSource;
  selected?: string;
  pinned?: string;
  hasGuides?: boolean;
  isOpenByDefault?: boolean;
  reveals?: boolean;
  toneOf?: (entry: TreeEntry) => string | undefined;
}>();

defineEmits<{ keep: [path: string]; select: [path: string] }>();
defineSlots<{
  leading?: (props: { entry: TreeEntry }) => unknown;
  trailing?: (props: { entry: TreeEntry }) => unknown;
  actions?: (props: { entry: TreeEntry }) => unknown;
}>();

const tree = useTemplateRef<HTMLElement>("tree");
const flipped = ref(new Set<string>());

const isOpen = (dir: string): boolean => {
  return isOpenByDefault !== flipped.value.has(dir);
};

const flip = (dirs: string[]): void => {
  const next = new Set(flipped.value);
  for (const dir of dirs) if (!next.delete(dir)) next.add(dir);
  flipped.value = next;
  for (const dir of dirs) if (isOpen(dir)) source.open(dir);
};

const rows = computed<Row[]>(() => {
  const root = source.root.value;
  if (!root) return [];
  const out: Row[] = [];
  const walk = (dir: string, depth: number): void => {
    const children = source.childrenOf(dir);
    if (!children) {
      out.push({ kind: "loading", key: `${dir}:loading`, depth });
      return;
    }
    for (const entry of children) {
      const open = entry.kind === "dir" && isOpen(entry.path);
      out.push({ kind: "entry", entry, depth, isOpen: open });
      if (open) walk(entry.path, depth + 1);
    }
  };
  walk(root, 0);
  return out;
});

const reveal = (): void => {
  const root = source.root.value;
  if (!reveals || !root || !selected?.startsWith(`${root}/`)) return;
  const parts = selected.slice(root.length + 1).split("/");
  const parents = parts.slice(0, -1).map((_, at) => [root, ...parts.slice(0, at + 1)].join("/"));
  flip(parents.filter((dir) => !isOpen(dir)));
};

watch(() => [selected, source.root.value], reveal, { immediate: true });
watch(
  () => [selected, rows.value.some((row) => row.kind === "entry" && row.entry.path === selected)],
  ([, isDrawn]) => {
    if (!reveals || !isDrawn) return;
    void nextTick(() => tree.value?.querySelector('[data-selected="true"]')?.scrollIntoView({ block: "nearest" }));
  },
  { immediate: true },
);

watchEffect(() => {
  const root = source.root.value;
  if (!root) return;
  source.open(root);
  for (const row of rows.value) if (row.kind === "entry" && row.isOpen) source.open(row.entry.path);
});
</script>

<template>
  <ul
    ref="tree"
    class="tree"
    role="tree"
    data-region="file-tree"
    :data-guides="hasGuides"
    :data-actions="!!$slots.actions"
  >
    <li
      v-for="row in rows"
      :key="row.kind === 'entry' ? row.entry.path : row.key"
      class="item"
      role="treeitem"
      :aria-expanded="row.kind === 'entry' && row.entry.kind === 'dir' ? row.isOpen : undefined"
      :data-selected="row.kind === 'entry' && row.entry.path === selected"
    >
      <span v-if="row.kind === 'loading'" class="row loading ink-text-caption" :style="{ '--depth': row.depth }">
        <span class="reading">Reading…</span>
      </span>
      <Tooltip v-else class="row-tip" :delay="700" :label="homePath(row.entry.path)">
        <ListRow
          v-if="row.entry.kind === 'dir'"
          class="row focusable"
          :style="{ '--depth': row.depth }"
          :data-ignored="!!row.entry.ignored"
          @click="flip([row.entry.path])"
        >
          <slot name="leading" :entry="row.entry" />
          <FileIcon folder :open="row.isOpen" />
          <span class="name">{{ row.entry.name }}</span>
          <slot name="trailing" :entry="row.entry" />
        </ListRow>
        <ListRow
          v-else
          class="row focusable"
          :current="row.entry.path === selected"
          :style="{ '--depth': row.depth }"
          :data-ignored="!!row.entry.ignored"
          :data-selected="row.entry.path === selected"
          :data-tone="toneOf?.(row.entry) ?? 'plain'"
          @click="$emit('select', row.entry.path)"
          @dblclick="$emit('keep', row.entry.path)"
        >
          <slot name="leading" :entry="row.entry" />
          <FileIcon :name="row.entry.name" />
          <span class="name">{{ row.entry.name }}</span>
          <slot name="trailing" :entry="row.entry" />
        </ListRow>
      </Tooltip>
      <span v-if="$slots.actions && row.kind === 'entry'" class="actions" :data-pinned="row.entry.path === pinned">
        <slot name="actions" :entry="row.entry" />
      </span>
    </li>
  </ul>
</template>

<style scoped>
.row-tip {
  @apply w-full;
}

.tree {
  @apply m-0 list-none p-0;
}

.tree[data-guides="true"] .row::before {
  @apply pointer-events-none absolute top-0 bottom-0 left-4 w-[calc((var(--depth)_-_1)_*_16px_+_1px)] content-[''];
  background: repeating-linear-gradient(to right, var(--line) 0 1px, transparent 1px 16px);
}

.row {
  @apply relative min-h-7 gap-1.75 rounded-md py-0 pr-2 pl-[calc(8px_+_var(--depth)_*_16px)] ink-text-body text-ink;
}

.item {
  @apply relative;
  --row-bg: var(--surface);
}

.item:hover {
  --row-bg: var(--surface-raised);
}

.item[data-selected="true"] {
  --row-bg: var(--surface-raised);
}

.item:hover > .row:not([aria-current="true"]) {
  @apply bg-surface-raised;
}

.actions {
  @apply row-actions rounded-r-sm pr-1;
}

.item:hover > .actions,
.item:focus-within > .actions,
.actions[data-pinned="true"] {
  @apply opacity-100;
}

.item:hover > .actions > :slotted(*),
.item:focus-within > .actions > :slotted(*),
.actions[data-pinned="true"] > :slotted(*) {
  @apply pointer-events-auto;
}

@media (hover: none) {
  .actions {
    @apply opacity-100;
  }

  .actions > :slotted(*) {
    @apply pointer-events-auto;
  }
}

.tree[data-actions="true"] .name {
  @apply text-clip;
}

.row[data-ignored="true"] {
  @apply opacity-55;
}

/* The sweep sits on the text, so the row's hover background can't erase it and the band spans only the words. */

.loading {
  @apply cursor-default pl-[calc(31px_+_var(--depth)_*_16px)] text-ink-tertiary settle-late;
}

.name {
  @apply min-w-0 flex-1 truncate;
}

.row[data-tone="added"] .name {
  @apply text-success;
}

.row[data-tone="modified"] .name {
  @apply text-ink-secondary;
}

.row[data-tone="deleted"] .name {
  @apply text-ink-tertiary line-through;
}

.row[data-tone="untracked"] .name {
  @apply text-ink-secondary;
}
</style>
